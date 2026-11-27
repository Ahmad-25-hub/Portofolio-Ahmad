# Portofolio-Ahmad

Personal portfolio for Ahmad, a Software Engineer and Web Developer. Built with Next.js 16, React Three Fiber, custom GLSL shaders, GSAP and Lenis.

## Running it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm start        # serve the production build
```

## Editing content

All text lives in **`src/lib/data.ts`**: profile, stats, projects, capabilities, experience and skills.
Each project's `image` is the real screenshot shown in the work gallery and on its case-study page (projects without one fall back to a generative cover), and its `colors` (primary, secondary, deep) tint its card and drive the WebGL backdrop.
Each capability's `art` picks the animated diagram drawn on its card.
LinkedIn and GitHub links live in `profile.socials`.

## How it fits together

| Feature | Where |
| --- | --- |
| 3D hero: a gas giant lit by the cursor, a 3D text ring and a ticked dial ring that orbit in front of and behind the portrait, a dotted orbit with a satellite, dust. The portrait "compiles" from pixel blocks on load and "decompiles" on scroll; clicking sends a shockwave through the rings | `src/components/three/HeroCanvas.tsx` (scene), `src/components/sections/Hero.tsx` (choreography, build log, award seal) |
| Work gallery: pinned horizontal scroll on desktop, coverflow browser frames with the real screenshots | `src/components/sections/Work.tsx`, `ui/BrowserFrame.tsx` |
| Capability diagrams (isometric stack, LLM router, four sites, test runner) | `src/components/ui/CapabilityArt.tsx` |
| "Yes, you." pointing portrait in the contact footer | `src/components/ui/PointingFigure.tsx` |
| Generative shader covers / hover preview | `src/components/three/ShaderCanvas.tsx` |
| Smooth scrolling (Lenis ↔ GSAP ScrollTrigger) | `src/components/providers/SmoothScroll.tsx` |
| Page transitions (curtain + route listener) | `src/components/providers/TransitionProvider.tsx`, `ui/TransitionLink.tsx` |
| Custom cursor: `data-cursor="Label"` gives a rotating label disc, `data-cursor-stick` makes the cursor wrap and pull the element | `src/components/ui/Cursor.tsx` |
| Portraits: hero + About ID card use `public/images/ahmad.png`, the footer uses `foto_Ahmad_2.png`, Experience uses `foto_Ahmad_3.jpeg`. Cut-outs must be transparent PNGs | `three/HeroCanvas.tsx`, `ui/PortraitCard.tsx`, `ui/PointingFigure.tsx`, `sections/Experience.tsx` |
| Preloader, masked text reveals, magnetic button | `src/components/ui/` |
| Sections (Hero, About, Work, Capabilities, Experience, Stack) | `src/components/sections/` |
| Project case-study pages | `src/app/work/[slug]/page.tsx`, `src/components/work/ProjectView.tsx` |

Accessibility and performance:

- The custom cursor only turns on for fine pointers that can hover. On touch devices the cursor is off and the hover preview is replaced by colour swatches.
- `prefers-reduced-motion` turns off smooth wheel scrolling, the grain animation, the marquee drift and CSS transitions.
- WebGL canvases and the capability diagrams pause when they are off-screen. On mobile the hero uses lower geometry detail and fewer particles. If WebGL fails, the hero shows a CSS fallback instead.
- With reduced motion the hero skips its intro and the capability diagrams freeze on a finished frame.
