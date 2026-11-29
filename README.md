# Caldovetro – coming soon

A one-screen "coming soon" page for caldovetro.de: the home hero of the full site with its
startup light animation (preloader, light coming on) and the watery cursor effects (ripples
and lens, WebGL via OGL), the wordmark and "Coming soon" (it wipes in as the light comes up,
then catches a slow glint). The full website lives in
`../caldovetro-web`; this folder started as a copy of it and was reduced to the hero.

- `npm run dev` – local server
- `npm run build` – production build in `dist/` (relative paths, so it works at any base)
- Deploy: every push to `main` builds and publishes on GitHub Pages
  (`.github/workflows/deploy.yml`). GitHub Pages can't send response headers, so the build
  puts the security policy into the HTML as a meta tag; `public/_headers` keeps the full
  header set for hosts that support it (Netlify, Cloudflare Pages)
- `npm test` – copy checks (Sie-form, no exclamation marks)

All copy is German and lives in `src/content/de.ts`. Without WebGL, or with reduced motion,
the lit photo shows instead of the shader.
