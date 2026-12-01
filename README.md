# My-Portfolio

Portfolio of **Abdullah Fida**: Shopify stores, websites and AI automation.

React 19 · TypeScript · Vite · Three.js / React Three Fiber · GSAP (ScrollTrigger + SplitText) · Lenis.

## What's inside

- **One 3D world behind every page.** A single fixed WebGL canvas whose camera follows the page scroll 1:1, so 3D objects stay pinned to the DOM "stages" they belong to.
- **Projects as 3D devices.** Every project is shown on a laptop and phone built in Three.js, with unlit, colour-exact screens showing real desktop and mobile captures of the live sites. Lids open as cards scroll into view; screens dissolve between captures; devices turn gently with scroll and pointer.
- **Dedicated case-study pages** at `/work/:id`: 3D hero, role/market/platform, the business and the challenge, what was built, outcome, desktop + mobile screens, live preview or interactive walkthrough, and the next project.
- **Organised work index** with category filters.
- **Loads in one go.** A boot screen waits for fonts, every device screen, uploaded textures and compiled shaders, then the page and 3D reveal together (8 s safety timeout).
- The three private systems (gym access, social agent, stream clipping) use clearly labelled **interface illustrations** in `public/assets/illustrations/`, not screenshots of the real systems.

## Run locally

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview
```

`vercel.json` rewrites all routes to `index.html` so `/work/:id` URLs work when deployed.

## Editing content

All project copy lives in `src/content.ts` (`projects`, `services`, `process`). Each project lists its `screens` (desktop + mobile images) and a `tint` for its stage background.

## Design

- Theme: Gallery white. Background `#f6f5f2`, ink `#111113`, accent `#1f4bff`
- Type: Satoshi (400 / 500 / 700)

## Credits

3D implementation guided by [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) (MIT): unlit colour-exact screen materials, contact-shadow blobs, single-pass transparency, adaptive DPR via `PerformanceMonitor`.
