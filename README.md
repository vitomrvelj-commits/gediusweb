# Gedius — official website

Jednostranični web (statički) + Cloudflare Pages Functions za mailing listu i YouTube popis epizoda.

```
public/        statički web (index.html, assets/, 404.html, _headers)
functions/api  /api/subscribe, /api/subscribers (CSV export), /api/episodes
src/lib.js     logika API-ja
wrangler.jsonc Cloudflare Pages config (output dir + KV binding SUBSCRIBERS)
```

## Lokalno
```
npm install
npm run dev        # http://localhost:8787
```

## Deploy
Cloudflare Pages povezan s ovim repoom. Build command: *(prazno)* · Build output directory: `public`. Svaki push na `main` objavljuje novu verziju.

## Secrets (Cloudflare → Pages projekt → Settings → Variables and Secrets)
- `ADMIN_TOKEN` — bilo koji dugi nasumični string; za izvoz liste:
  `curl -H "Authorization: Bearer <ADMIN_TOKEN>" https://<domena>/api/subscribers > subscribers.csv`
- `YOUTUBE_API_KEY` — *opcionalno*; bez njega ostaje ručni popis epizoda u HTML-u.

## Sadržaj
Datumi koncerata: vidi komentar u `public/index.html` iznad `.live-empty`.
