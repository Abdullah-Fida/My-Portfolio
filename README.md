# My-Portfolio

Portfolio of **Abdullah Fida**: Shopify stores, websites and AI automation.

React 19 · TypeScript · Vite · Three.js / React Three Fiber · GSAP (ScrollTrigger + SplitText) · Lenis.

## What's inside

- **One 3D world behind every page.** A single fixed WebGL canvas whose camera follows the page scroll 1:1, so 3D objects stay pinned to the DOM "stages" they belong to.
- **Projects as 3D devices.** Every project is shown on a laptop (instanced 3D keycaps, speaker grilles, glass trackpad) and a phone built in Three.js, with unlit, colour-exact screens showing real full-page captures of the live sites. Lids open as cards scroll into view, and the page on each screen scrolls down as you scroll the portfolio; screens dissolve between captures; devices turn gently with scroll and pointer.
- **Hero ring** of project screens above the headline (dedicated 2048×1280 first-screen captures, dark versions where a site has one), with a soft glow in the focused site's colour: drag to spin, click a screen to open its case study.
- **Floating 3D icons** (chrome, glass and pearl) beside section headings, swaying and trailing the scroll.
- **Dedicated case-study pages** at `/work/:id`: 3D hero, role/market/platform, the business and the challenge, what was built, outcome, desktop + mobile screens, live preview or interactive walkthrough, and the next project.
- **Organised work index** with category filters.
- **Fast first screen.** The boot screen waits only for fonts, the hero ring's images and its shaders; every other device screen streams in behind its own Suspense boundary. Images are decoded off the main thread (`ImageBitmapLoader`, with a fallback for Safari/old Firefox), GPU uploads are queued one at a time after the reveal, and every shader is compiled in parallel in the background (hidden objects included), so nothing stalls mid-scroll. Off-screen devices and icons are skipped entirely.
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

## Screen captures

`public/assets/previews/` holds full-page captures of each live site: desktop 2048×4096 (1280 px viewport at 1.6×) and mobile 1024×4096 (390 px viewport at ~2.6×). These are used at full size in case-study pages. `public/assets/previews/tex/` holds GPU-sized copies (1280 px and 512 px wide) for the 3D screens, which keeps video memory reasonable.

## Design

- Theme: Dark studio. Background `#0a0a0c`, text `#ecebe7`, accent `#5b7cff`
- Type: Satoshi (400 / 500 / 700)

## Credits

3D implementation guided by [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) (MIT): unlit colour-exact screen materials, contact-shadow blobs, single-pass transparency, adaptive DPR via `PerformanceMonitor`.
