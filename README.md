# Cineframe on Vercel

The app uses React, Vite and Node.js 24 Vercel Functions. The function at /api/state fetches the Cinemeta movie and series charts and combines them with 176 bundled titles. Vercel caches a successful catalog for six hours, with a shorter retry interval on upstream errors. The static fallback is dist/catalog.json.

## Worldwide search

The Movies and TV pages request additional Cinemeta charts on demand using `/api/search?type=movie&genre=Drama&page=1`. Pages are zero-based and use 50-title increments. The regional picks in `src/discovery.js` are small editorial collections of IMDb IDs. They are independent of the search index.

`/api/search?q=Sholay` queries movie and series indexes concurrently, returning up to 20 matches per type. The client merges them with local title and cast matches. `/api/search?id=tt0073707` resolves a title directly, including from shared links, watchlists and reviews. These endpoints send the query or ID to Cinemeta. They require no credentials or database imports. Coverage, alternate titles, ratings, and artwork depend on the provider. Five-minute browser caching, six-hour CDN caching, debounced suggestions, and limited concurrent detail lookups reduce traffic.

Run `npm ci`, `npm run build`, and `node test/catalog.mjs` to verify the frontend and the catalog. Use `vercel dev` to include the serverless functions during local development. The Vercel build command and output directory are defined in vercel.json.

Supabase Auth, profiles, reviews, likes, and private watchlists use the existing Cineframe project. The only API key in the frontend is the publishable key. Do not put service-role credentials in this project. No database migration is needed to deploy the Vercel version.

## Authentication URLs

When the final production domain is assigned, set the Supabase Auth Site URL to that HTTPS origin. Add the exact callback URL including a trailing slash to Redirect URLs. Keep the earlier URL on the allowlist if both sites should work. Avoid wildcard preview domains. Request email links on the final domain and open them in the same browser. Public signup and password recovery require a configured SMTP provider outside the Supabase team.

This archive excludes Vercel authentication, local deployment state, and build artifacts.
