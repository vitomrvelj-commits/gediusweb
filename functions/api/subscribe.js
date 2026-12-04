import { subscribe } from "../../src/lib.js";
export const onRequestPost = ({ request, env }) =>
  subscribe(request, env).catch((e) => {
    console.error(e);
    return new Response(JSON.stringify({ ok: false, error: "server_error" }), { status: 500, headers: { "content-type": "application/json" } });
  });
