# Gedius — official website

Jednostranični web (statički) + Cloudflare Worker za mailing listu i YouTube popis epizoda.

```
public/        statički web (index.html, assets/, 404.html, _headers)
src/worker.js  /api/subscribe, /api/subscribers (CSV export), /api/episodes
wrangler.jsonc Cloudflare config (assets + KV binding SUBSCRIBERS)
```

## Lokalno
```
npm install
npm run dev        # http://localhost:8787
```

## Deploy
Cloudflare → Workers & Pages → Create → Import a repository → odaberi ovaj repo.
Build command: *(prazno)* · Deploy command: `npx wrangler deploy`. Svaki push na `main` objavljuje novu verziju.

## Secrets (Cloudflare → Worker → Settings → Variables and Secrets)
- `ADMIN_TOKEN` — bilo koji dugi nasumični string; za izvoz liste:
  `curl -H "Authorization: Bearer <ADMIN_TOKEN>" https://<domena>/api/subscribers > subscribers.csv`
- `YOUTUBE_API_KEY` — *opcionalno*; bez njega ostaje ručni popis epizoda u HTML-u.

## Sadržaj
Datumi koncerata: vidi komentar u `public/index.html` iznad `.live-empty`.
