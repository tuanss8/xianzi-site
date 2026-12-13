# XIANZI Cultivation Engine — deploy (Cloudflare)

1. `cd cultivation && npm i -g wrangler && wrangler login`
2. `wrangler d1 create xianzi-cultivation` → put database_id into wrangler.toml
3. `wrangler d1 execute xianzi-cultivation --remote --file=schema.sql`
4. `wrangler secret put ADMIN_KEY`
5. `wrangler deploy`
6. Route the Worker to your domain path `/api/*` (Workers → Routes),
   or set `API` base in cultivation.html / agent.md to the workers.dev URL.
7. Site (Pages/Vercel) serves index.html, cultivation.html, agent.md, rarity_map.json.

Contract address is set in wrangler.toml + config.js. Empty it for demo mode.
