# Stack choice, integration patterns and pitfalls

## Phase 3: Decision Matrix — Pick the Minimal Stack

| Use case | Recommended stack | Rationale |
|----------|-------------------|-----------|
| Marketing page, scroll-driven 3D | Three.js (or R3F) + **GSAP ScrollTrigger** + HTML/Motion overlays | GSAP owns scroll orchestration; clean layer separation |
| React app, interactive 3D viewer | **R3F** + drei + Motion | Declarative, state-driven, component-based |
| Timeline-choreographed sequences | **R3F + GSAP** (timeline in `useGSAP`) | GSAP timeline control over R3F objects |
| Physics-y drag / momentum / gestures | **R3F + React Spring** (`@react-spring/three`) | Spring physics feel natural |
| High-count particles / instances | Three.js + GSAP, `InstancedMesh`/`BatchedMesh` | Imperative control, minimal overhead |
| Smooth-scroll feel under GSAP | add **Lenis** (`lenis` / `react-lenis`) | Inertia scroll that ScrollTrigger can drive |
| Pure UI delight (no real 3D) | **Motion** or **React Spring** only | Don't pull in WebGL for a hover effect |
| Non-React repo | **vanilla three.js + GSAP** | R3F requires React; don't add React for one scene |

## Phase 4: Integration Patterns  [HIGH freedom]

Pick the pattern that matches the stack from Phase 3. Full, current code lives
in the foundation references (see *Research & Foundation Skills*); below are the
load-bearing shapes and the integration glue.

### Pattern A — Layered Separation (vanilla three.js + GSAP + HTML)

Best for non-React repos and marketing sites. Three layers: a 3D layer
(scene/camera/render loop), an animation layer (GSAP ScrollTrigger), and an
HTML/UI overlay. The scene exposes refs (camera, key meshes); GSAP animates
those refs on scroll; HTML sits on top.

```js
// scroll.js — GSAP drives the scene's exposed refs
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);

export function initScrollAnimations({ camera, model }) {
 const tl = gsap.timeline({
 scrollTrigger: { trigger: "#stage", start: "top top", end: "+=3000", scrub: 1, pin: true },
 });
 tl.to(camera.position, { x: 5, z: 10, onUpdate: () => camera.lookAt(0, 0, 0) })
 .to(model.rotation, { y: Math.PI * 2 }, 0);
 return () => tl.scrollTrigger?.kill(); // always return teardown
}
```

### Pattern B — Unified React (R3F + Motion)

Best for React apps with interactive, state-driven 3D. `<Canvas>` holds the
scene; `motion.div` overlays carry HTML. Keep per-frame work in `useFrame`
mutating **refs**, never React state.

```tsx
// Lazy-load the canvas so WebGL never blocks first paint / SSR
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <Poster /> });

<Canvas camera={{ position: [0, 2, 5], fov: 45 }} dpr={[1, 1.5]} frameloop="demand">
 <Suspense fallback={null}><Scene /></Suspense>
</Canvas>
```

### Pattern C — Hybrid (R3F + GSAP timelines)

R3F renders; GSAP choreographs. Create the timeline inside `useGSAP` (scoped,
auto-cleaned) and target the R3F object's `.current`.

```tsx
import { useGSAP } from "@gsap/react";
useGSAP(() => {
 const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, scrub: 1 } });
 tl.to(groupRef.current.position, { y: 2, ease: "power2.inOut" });
}, { scope: ref }); // useGSAP reverts on unmount — handles Strict Mode double-invoke
```

### Pattern D — Physics (R3F + React Spring)

`@react-spring/three` for drag/momentum/gesture feedback that should feel
weighty. Spring owns scale/position; nothing else touches those props.

## Common Pitfalls

| Pitfall | Fix |
|---------|-----|
| Two libraries animate the same property | One system per property; split or sequence |
| React state mutated in `useFrame` | Mutate refs; lift state out of the loop |
| Scene renders every frame while idle/off-screen | `frameloop="demand"` + `IntersectionObserver` pause |
| GSAP tween created in render body | Wrap in `useGSAP` / `contextSafe` |
| Blank canvas on no-WebGL / slow device | Feature-detect + poster/video fallback |
| WebGL initialized on server | `ssr: false` dynamic import; window guards |
| Multi-MB model on the hero | Draco/KTX2 + lazy-load + poster + device-tier scene |
| Scroll jank under ScrollTrigger | `scrub` numeric (smoothing), Lenis, refs not state |
| Memory grows on route change | Dispose geometries/materials/textures + kill tweens |
| Parallax/tilt fights native scroll | Reduced-motion gate + clamp; don't hijack the wheel |
