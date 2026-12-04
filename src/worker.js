// Gedius — Cloudflare Worker.
// Static site is served from ./public (see wrangler.jsonc "assets").
// This script only handles /api/* routes; everything else falls through to assets.
//
// Bindings / secrets (set in Cloudflare, never in code):
//   SUBSCRIBERS      KV namespace  — mailing list (key: email:<address>)
//   ADMIN_TOKEN      secret        — bearer token for GET /api/subscribers (CSV export)
//   YOUTUBE_API_KEY  secret        — optional, enables the live "Live on the Streets" list

const EMAIL_RE = /^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s]{2,}$/;
const PLAYLIST_ID = "PLB5hWb17uWCY";

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });

async function subscribe(request, env) {
  if (!env.SUBSCRIBERS) return json({ ok: false, error: "not_configured" }, 503);

  // Same-origin only: browsers send Origin on POST fetches.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return json({ ok: false, error: "forbidden" }, 403);
  }

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, error: "bad_request" }, 400);
  }

  // Honeypot: real users never fill the hidden "website" field.
  if (data.website) return json({ ok: true });

  const email = String(data.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: "invalid_email" }, 400);

  // Light per-IP throttle: max 5 attempts / 10 min.
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const rlKey = `rl:${ip}`;
  const hits = parseInt((await env.SUBSCRIBERS.get(rlKey)) || "0", 10);
  if (hits >= 5) return json({ ok: false, error: "rate_limited" }, 429);
  await env.SUBSCRIBERS.put(rlKey, String(hits + 1), { expirationTtl: 600 });

  const key = `email:${email}`;
  if (await env.SUBSCRIBERS.get(key)) return json({ ok: true, already: true });

  await env.SUBSCRIBERS.put(
    key,
    JSON.stringify({ email, at: new Date().toISOString(), country: request.cf?.country || null })
  );
  return json({ ok: true });
}

async function exportSubscribers(request, env) {
  const auth = request.headers.get("authorization") || "";
  if (!env.ADMIN_TOKEN || auth !== `Bearer ${env.ADMIN_TOKEN}`) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }
  const rows = ["email,subscribed_at,country"];
  let cursor;
  do {
    const page = await env.SUBSCRIBERS.list({ prefix: "email:", cursor });
    for (const k of page.keys) {
      const v = JSON.parse((await env.SUBSCRIBERS.get(k.name)) || "{}");
      const esc = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
      rows.push([esc(v.email), esc(v.at), esc(v.country)].join(","));
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return new Response(rows.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="gedius-subscribers.csv"',
      "cache-control": "no-store",
    },
  });
}

async function episodes(env, ctx) {
  if (!env.YOUTUBE_API_KEY) return json({ ok: false, error: "not_configured" }, 503);

  const cache = caches.default;
  const cacheKey = new Request("https://cache.local/api/episodes");
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  const url =
    "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=25" +
    `&playlistId=${encodeURIComponent(PLAYLIST_ID)}&key=${encodeURIComponent(env.YOUTUBE_API_KEY)}`;
  const r = await fetch(url);
  if (!r.ok) return json({ ok: false, error: "upstream" }, 502);
  const data = await r.json();

  const items = (data.items || [])
    .filter(
      (i) =>
        i.contentDetails?.videoId &&
        i.snippet?.title !== "Private video" &&
        i.snippet?.title !== "Deleted video"
    )
    .map((i) => ({
      id: i.contentDetails.videoId,
      title: i.snippet.title,
      published: i.contentDetails.videoPublishedAt || null,
    }))
    .sort((a, b) => new Date(b.published || 0) - new Date(a.published || 0))
    .slice(0, 3);

  const res = json({ ok: true, items }, 200, { "cache-control": "public, max-age=1800" });
  ctx.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/api/subscribe" && request.method === "POST") return await subscribe(request, env);
      if (pathname === "/api/subscribers" && request.method === "GET") return await exportSubscribers(request, env);
      if (pathname === "/api/episodes" && request.method === "GET") return await episodes(env, ctx);
    } catch (err) {
      console.error(err);
      return json({ ok: false, error: "server_error" }, 500);
    }
    if (pathname.startsWith("/api/")) return json({ ok: false, error: "not_found" }, 404);
    return env.ASSETS.fetch(request);
  },
};
