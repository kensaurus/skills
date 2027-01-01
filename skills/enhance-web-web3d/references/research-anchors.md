# Research & Foundation Skills

**Foundation / deeper mechanics (in this repo):**
- `design-motion` — Motion / GSAP / CSS animation patterns and physics micro-interactions.
- `audit-performance` — Core Web Vitals (LCP/INP/CLS), bundle analysis.
- `audit-accessibility` — reduced-motion, keyboard, screen-reader compliance.

**Current external anchors:**
- **GSAP is free for all use, plugins included.** Use `useGSAP()` (`@gsap/react`) for React cleanup/Strict-Mode safety. <https://gsap.com/resources/React/>
- R3F performance docs: WebGL is expensive on weak devices; design for graceful degradation; mutate refs not state in `useFrame`. <https://r3f.docs.pmnd.rs/advanced/scaling-performance>
- three.js WebGPURenderer: production-ready since r171, automatic WebGL2 fallback, `forceWebGL` to test. <https://threejs.org/docs/pages/WebGPURenderer.html>
- "100 Three.js Tips That Actually Improve Performance" (2026): <100 draw calls, Draco/KTX2, lazy-load below the fold, dispose everything, profile with stats-gl/renderer.info/Spector.js. <https://www.utsubo.com/blog/threejs-best-practices-100-tips>
- Cinematic 3D scroll with GSAP + Next.js + R3F: DPR cap, refs for camera values, mobile simplification, reduced-motion, `useGSAP` cleanup, hydration safety. <https://mirax.cc/articles/cinematic-3d-scroll-gsap-nextjs-react-three-fiber>
- R3F mobile performance (2026): Draco + LOD + `OffscreenCanvas`/Web Worker + instancing for stable 60 FPS. <https://www.krapton.com/blog/boosting-react-three-fiber-mobile-performance-in-2026-a-deep-dive-d6105c>
- Optimizing 3D website performance: device-tier detection, IntersectionObserver pause, static fallback for no-WebGL. <https://svilenkovic.com/3d/how-to-optimize-3d-website>
