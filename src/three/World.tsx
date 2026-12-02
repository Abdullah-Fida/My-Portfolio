import { Suspense, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { useTextures } from './textures';
import * as THREE from 'three';
import { heroPanels, projectById, projects, tex } from '../content';
import type { Project } from '../content';
import { scene } from '../store';
import { fxFor } from '../iconFx';
import { DEVICE_SET_HEIGHT, DEVICE_SET_WIDTH, DeviceSet } from './Devices';
import { Icon } from './Icons';
import type { IconKind } from './Icons';
import { PANEL_H, PANEL_W, RING_RADIUS, RING_TILT, Ring } from './Ring';

/**
 * One 3D world behind every page. The camera follows the page scroll 1:1, so objects at z = 0
 * stay glued to the DOM element they are anchored to.
 */
const FOV = 30;
const D = 16;
const H = 2 * D * Math.tan(THREE.MathUtils.degToRad(FOV / 2)); // world units per viewport height

/* ———————————————— DOM anchoring ———————————————— */

type Box = { x: number; y: number; w: number; h: number; ok: boolean };
const measurers = new Set<() => void>();
let queued = false;
export function remeasureAll() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; measurers.forEach(fn => fn()); });
}
if (typeof window !== 'undefined') {
  window.addEventListener('resize', remeasureAll);
  new ResizeObserver(remeasureAll).observe(document.documentElement);
}

function useAnchor(selector: string) {
  const box = useRef<Box>({ x: 0, y: 0, w: 0, h: 0, ok: false });
  useEffect(() => {
    const measure = () => {
      const el = document.querySelector(selector);
      if (!el) { box.current.ok = false; return; }
      const r = el.getBoundingClientRect();
      const k = H / innerHeight;
      box.current = { x: (r.left + r.width / 2 - innerWidth / 2) * k, y: -(r.top + scrollY + r.height / 2 - innerHeight / 2) * k, w: r.width * k, h: r.height * k, ok: true };
    };
    measure();
    measurers.add(measure);
    const timers = [60, 300, 1000].map(t => setTimeout(measure, t));
    return () => { measurers.delete(measure); timers.forEach(clearTimeout); };
  }, [selector]);
  return box;
}

/* ———————————————— Camera ———————————————— */

function Rig() {
  useFrame((state, delta) => {
    scene.smoothVelocity = THREE.MathUtils.damp(scene.smoothVelocity, THREE.MathUtils.clamp(scene.velocity / 50, -1, 1), 4, delta);
    state.camera.position.set(0, -scrollY * (H / innerHeight), D);
  });
  return null;
}

/* ———————————————— A device set placed on a DOM "stage" ———————————————— */

function Stage({ selector, project, index = 0, fill = 0.72, hero = false, children }: {
  selector: string; project: Project; index?: number; fill?: number; hero?: boolean; children?: ReactNode;
}) {
  const box = useAnchor(selector);
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const open = useRef(0);
  const power = useRef(0);
  const scroll = useRef(0);
  const start = useRef<number | null>(null);
  const hover = useRef(0);
  const phase = useRef(Math.random() * 6);
  const desktop = project.screens.map(s => s.desktop);
  const mobile = project.screens.map(s => s.mobile);

  useFrame((state, delta) => {
    const g = outer.current; const i = inner.current;
    const b = box.current;
    if (!g || !i) return;
    // Skip everything (draw calls included) while the stage is more than a screen away.
    g.visible = b.ok && Math.abs(b.y - state.camera.position.y) - b.h / 2 < H * 0.9;
    if (!g.visible) return;
    const t = state.clock.elapsedTime;
    const scale = Math.min((b.w * fill) / DEVICE_SET_WIDTH, (b.h * fill * 0.86) / DEVICE_SET_HEIGHT);
    // Where the stage sits relative to the middle of the screen: -1 below, 0 centre, +1 above.
    const rel = THREE.MathUtils.clamp((b.y - state.camera.position.y) / (H * 0.6), -1.2, 1.2);

    // Lid opens as the stage scrolls into view (hero: once, at reveal).
    let targetOpen: number;
    if (hero) {
      if (scene.revealed && start.current === null) start.current = t;
      targetOpen = start.current === null ? 0 : THREE.MathUtils.smoothstep(t - start.current, 0.2, 1.6);
    } else {
      targetOpen = THREE.MathUtils.smoothstep(-rel, -1.05, -0.35) * (scene.revealed ? 1 : 0);
    }
    open.current = THREE.MathUtils.damp(open.current, targetOpen, hero ? 3 : 5, delta);
    power.current = THREE.MathUtils.smoothstep(open.current, 0.55, 0.95);
    // The page on the screens scrolls with the site: top of the capture as the stage enters, further down as it rises.
    const scrollTarget = THREE.MathUtils.smoothstep(rel, hero ? -0.25 : -0.6, hero ? 1.1 : 0.8) * power.current;
    scroll.current = THREE.MathUtils.damp(scroll.current, scrollTarget, 3.2, delta);

    hover.current = THREE.MathUtils.damp(hover.current, scene.hovered === project.id ? 1 : 0, 5, delta);
    // Visual centre of the tilted set sits ~1.15 units above its base.
    g.position.set(b.x + 0.1 * scale, b.y - 1.15 * scale + Math.sin(t * 0.8 + phase.current) * 0.03 * scale + hover.current * 0.08 * scale, 0);
    g.scale.setScalar(scale);

    // Gentle 3D turn with scroll position and pointer; a little more when hovered.
    const pointer = hero ? scene.pointerX : scene.pointerX * 0.4;
    i.rotation.y = THREE.MathUtils.damp(i.rotation.y, -0.18 + rel * -0.28 + pointer * 0.16 - hover.current * 0.12, 4, delta);
    i.rotation.x = THREE.MathUtils.damp(i.rotation.x, 0.34 + rel * 0.1 + scene.pointerY * 0.04, 4, delta);
  });

  return <group ref={outer} visible={false}>
    <group ref={inner}>
      <DeviceSet desktop={desktop} mobile={mobile} index={index} open={open} power={power} scroll={scroll} />
      {children}
    </group>
  </group>;
}

/** The hero ring of project screens, fitted to the .hero-stage element. */
function HeroRing({ motion }: { motion: boolean }) {
  const box = useAnchor('.hero-stage');
  const g = useRef<THREE.Group>(null);
  useFrame(state => {
    const b = box.current;
    if (!g.current) return;
    g.current.visible = b.ok;
    if (!b.ok) return;
    // Size by the front screen, accounting for perspective: it sits RING_RADIUS·s nearer the camera,
    // so it looks D / (D - R·s) times larger than at the anchor plane.
    const narrow = innerWidth < 760;
    const fit = (target: number, size: number) => (D * target) / (size * D + RING_RADIUS * target);
    const s = Math.min(fit(b.w * (narrow ? 0.8 : 0.46), PANEL_W), fit(b.h * (narrow ? 0.5 : 0.6), PANEL_H));
    // Place the group so the (tilted, nearer) front screen projects onto the stage, a little high.
    const zf = Math.cos(RING_TILT) * RING_RADIUS * s;
    const camY = state.camera.position.y;
    const targetY = b.y + b.h * (narrow ? 0.02 : 0.04);
    g.current.position.set(b.x, camY + (targetY - camY) * (D - zf) / D + Math.sin(RING_TILT) * RING_RADIUS * s, 0);
    g.current.scale.setScalar(s);
  });
  return <group ref={g} visible={false}><Ring motion={motion} /></group>;
}

/**
 * Pointer reactions layered on an icon's idle motion: hover lifts it and turns it toward the cursor,
 * a click plays a springy full spin with a hop, and a drag turns it freely before it springs back.
 */
function Interactive({ id, children }: { id: string; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const st = useRef({ seen: 0, k: 1, rotY: 0, rotX: 0, hover: 0, wasDragging: false });
  useFrame((_, delta) => {
    const o = g.current;
    if (!o) return;
    const fx = fxFor(id);
    const s = st.current;
    s.hover = THREE.MathUtils.damp(s.hover, fx.over || fx.dragging ? 1 : 0, 8, delta);
    if (fx.kick !== s.seen) { s.seen = fx.kick; s.k = 0; }
    s.k = Math.min(1, s.k + delta / 0.95);
    const ease = 1 - Math.pow(1 - s.k, 3);
    if (fx.dragging) {
      s.rotY += fx.dragX * 0.012; s.rotX = THREE.MathUtils.clamp(s.rotX + fx.dragY * 0.012, -1.2, 1.2);
      fx.dragX = fx.dragY = 0;
    } else {
      if (s.wasDragging) s.rotY = Math.atan2(Math.sin(s.rotY), Math.cos(s.rotY)); // unwind whole turns
      s.rotY = THREE.MathUtils.damp(s.rotY, 0, 3, delta);
      s.rotX = THREE.MathUtils.damp(s.rotX, 0, 3, delta);
    }
    s.wasDragging = fx.dragging;
    const bump = Math.sin(Math.PI * s.k);
    o.rotation.y = s.rotY + ease * Math.PI * 2 + fx.px * 0.55 * s.hover;
    o.rotation.x = s.rotX + fx.py * 0.4 * s.hover;
    o.position.y = bump * 0.35;
    o.scale.setScalar(1 + s.hover * 0.14 + bump * 0.1);
  });
  return <group ref={g}>{children}</group>;
}

/** A 3D icon sitting in a DOM slot, turning slowly; spins up while its card is hovered. */
function IconSlot({ id, kind }: { id: string; kind: IconKind }) {
  const box = useAnchor(`[data-icon="${id}"]`);
  const g = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const hover = useRef(0);
  const phase = useRef(Math.random() * 6);
  useFrame((state, delta) => {
    const b = box.current;
    if (!g.current || !spin.current) return;
    g.current.visible = b.ok && Math.abs(b.y - state.camera.position.y) < H * 0.9;
    if (!g.current.visible) return;
    const t = state.clock.elapsedTime;
    hover.current = THREE.MathUtils.damp(hover.current, scene.hovered === id ? 1 : 0, 6, delta);
    const scale = (Math.min(b.w, b.h) / 2.2) * (1 + hover.current * 0.08);
    g.current.position.set(b.x, b.y + Math.sin(t * 1.1 + phase.current) * 0.05 * scale, 0);
    g.current.scale.setScalar(scale);
    const sway = Math.sin(t * 0.6 + phase.current) * 0.55 + scene.pointerX * 0.25;
    spin.current.rotation.y = hover.current > 0.02 ? spin.current.rotation.y + delta * 3.2 * hover.current : THREE.MathUtils.damp(spin.current.rotation.y % (Math.PI * 2), sway, 2.5, delta);
    spin.current.rotation.x = THREE.MathUtils.damp(spin.current.rotation.x, Math.sin(t * 0.7 + phase.current) * 0.18 + scene.pointerY * 0.15, 3, delta);
  });
  return <group ref={g} visible={false}><group ref={spin}><Interactive id={id}><Icon kind={kind} /></Interactive></group></group>;
}

/**
 * Floating decor icons. Each one is anchored to a [data-decor] slot but drifts with parallax: it trails the page
 * as you scroll (so it travels down with you for a while), turns with the scroll, and settles into place.
 */
function DecorIcon({ id, kind, drift = 0.2 }: { id: string; kind: IconKind; drift?: number }) {
  const box = useAnchor(`[data-decor="${id}"]`);
  const g = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const appear = useRef(0);
  const phase = useRef(Math.random() * 6);
  useFrame((state, delta) => {
    const b = box.current;
    if (!g.current || !spin.current) return;
    const camY = state.camera.position.y;
    const dy = b.y - camY; // < 0 below the viewport centre, > 0 above
    g.current.visible = b.ok && Math.abs(dy) < H * 1.1;
    if (!g.current.visible) { appear.current = 0; return; }
    const t = state.clock.elapsedTime;
    appear.current = THREE.MathUtils.damp(appear.current, scene.revealed ? 1 : 0, 2.2, delta);
    // Parallax: once the slot passes the centre it lags behind, i.e. it keeps moving down with the scroll.
    // Once its slot passes the middle of the screen, the icon trails downward with the scroll (capped,
    // so it never wanders onto neighbouring text); below the middle it sits in its slot.
    const lag = -Math.min(Math.max(dy, 0), H * 0.3) * drift;
    const scale = (Math.min(b.w, b.h) / 2.2) * (0.6 + 0.4 * appear.current);
    g.current.position.set(b.x, b.y + lag + Math.sin(t * 0.9 + phase.current) * 0.06 * scale, 0.4);
    g.current.scale.setScalar(scale);
    // Sway with the scroll rather than spin, so flat icons never turn edge-on.
    spin.current.rotation.y = THREE.MathUtils.damp(spin.current.rotation.y, Math.sin(scrollY * 0.0016 + phase.current) * 0.5 + scene.pointerX * 0.2, 4, delta);
    spin.current.rotation.x = THREE.MathUtils.damp(spin.current.rotation.x, Math.sin(t * 0.5 + phase.current) * 0.15 + THREE.MathUtils.clamp(dy * 0.03, -0.2, 0.2) + scene.pointerY * 0.1, 3, delta);
    spin.current.rotation.z = Math.sin(t * 0.4 + phase.current) * 0.08 + scene.smoothVelocity * 0.25;
  });
  return <group ref={g} visible={false}><group ref={spin}><Interactive id={id}><Icon kind={kind} /></Interactive></group></group>;
}

export const decorSlots: { id: string; kind: IconKind; drift?: number }[] = [
  { id: 'work', kind: 'cart', drift: 0.25 },
  { id: 'services', kind: 'bolt' },
  { id: 'services-2', kind: 'globe', drift: 0.12 },
  { id: 'process', kind: 'gear' },
  { id: 'about', kind: 'chat' },
  { id: 'about-2', kind: 'chart', drift: 0.12 },
  { id: 'github', kind: 'code' },
  { id: 'case', kind: 'spark', drift: 0.3 },
];

export const iconSlots: { id: string; kind: IconKind }[] = [
  { id: 'svc-0', kind: 'bag' }, { id: 'svc-1', kind: 'browser' }, { id: 'svc-2', kind: 'spark' },
  { id: 'step-0', kind: 'search' }, { id: 'step-1', kind: 'blocks' }, { id: 'step-2', kind: 'plane' }, { id: 'step-3', kind: 'loop' },
];

function CaseStage({ id }: { id: string }) {
  const p = projectById(id);
  const [i, setI] = useState(0);
  useEffect(() => {
    const tick = setInterval(() => setI(scene.caseScreen), 120);
    return () => clearInterval(tick);
  }, []);
  if (!p) return null;
  return <Stage selector=".case-stage" project={p} index={i} fill={0.7} hero />;
}

/* ———————————————— Renderer ———————————————— */

/** A dark studio: one big soft key from above, two strip lights for crisp metal edges, a cool fill. */
function Studio() {
  return <Environment resolution={256} frames={1}>
    <Lightformer form="rect" intensity={3.4} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 6, 1]} />
    <Lightformer form="rect" intensity={0.5} color="#ffe9d2" position={[0, -4, 4]} rotation-x={-Math.PI / 2} scale={[12, 4, 1]} />
    <Lightformer form="rect" intensity={4} position={[-6, 1.5, 1]} rotation-y={Math.PI / 2} scale={[1.2, 8, 1]} />
    <Lightformer form="rect" intensity={3} color="#dfe6ff" position={[6, 1.5, -1]} rotation-y={-Math.PI / 2} scale={[1.2, 8, 1]} />
    <Lightformer form="rect" intensity={0.9} color="#9fb0ff" position={[0, 1, 9]} scale={[10, 3, 1]} />
    <Lightformer form="rect" intensity={0.9} position={[0, 5, -7]} scale={[16, 5, 1]} />
    <Lightformer form="ring" intensity={1.2} color="#ffffff" position={[3, 4, -6]} scale={3} />
  </Environment>;
}

/**
 * Loads what the first screen needs (the hero ring, or the case study's own devices), then compiles shaders
 * before signalling ready. Every other device screen streams in behind its own Suspense boundary.
 */
function Ready({ urls, warm, onReady }: { urls: string[]; warm: Project; onReady: () => void }) {
  useTextures(urls);
  const { gl, scene: root, camera } = useThree();
  const [done, setDone] = useState(false);
  const still = useRef({ open: { current: 1 }, power: { current: 1 }, scroll: { current: 0 } });
  useEffect(() => {
    let cancelled = false;
    // Phase 1 (gates the reveal): after one frame has placed the hero, compile only what is on screen.
    // Phase 2 (background): three.js only compiles visible objects, and every device and icon starts
    // hidden until it scrolls into view, which used to mean a shader-compile freeze mid-scroll. So show
    // everything (a warm-up device set included), start a parallel compile, and put visibility back.
    const raf = requestAnimationFrame(() => {
      gl.compileAsync(root, camera).catch(() => undefined).then(() => {
        if (cancelled) return;
        requestAnimationFrame(() => requestAnimationFrame(() => onReady()));
        const hidden: THREE.Object3D[] = [];
        root.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
        const all = gl.compileAsync(root, camera);
        hidden.forEach(o => { o.visible = false; });
        all.catch(() => undefined).then(() => {
          if (cancelled) return;
          // Phase 3: on Mac (ANGLE/Metal) the GPU pipeline for each shader is only finished on its first real
          // draw, which was the stutter the first time each section scrolled into view. Queue one mesh per
          // shader program; <Warmup> draws them one per frame, so the cost is spread out, not one long freeze.
          const seen = new Set<unknown>();
          root.traverse(o => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              const program = (gl.properties.get(mat) as { currentProgram?: unknown }).currentProgram;
              const key = `${String(program ?? mat.uuid)}|${(m as THREE.InstancedMesh).isInstancedMesh ? 'i' : ''}`;
              if (!program || seen.has(program) && seen.has(key)) continue;
              seen.add(program); seen.add(key);
              warmQueue.push(m);
              break;
            }
          });
          setDone(true);
        });
      });
    });
    return () => { cancelled = true; cancelAnimationFrame(raf); };
  }, [gl, root, camera, onReady]);
  if (done) return null;
  const s = still.current;
  // Hidden: only phase 2 shows it, for the compile.
  return <group position={[0, -1000, 0]} visible={false}>
    <DeviceSet desktop={warm.screens.map(x => x.desktop)} mobile={warm.screens.map(x => x.mobile)} open={s.open} power={s.power} scroll={s.scroll} />
  </group>;
}

/** Meshes waiting for their first real draw (one per shader program), filled by <Ready>. */
const warmQueue: THREE.Mesh[] = [];
const WARM_LAYER = 7;

/**
 * Draws one queued mesh per frame on its own layer (with the lights), before the normal render clears and
 * redraws the canvas, so nothing extra is ever seen. Each frame stays short instead of one long freeze.
 */
function Warmup() {
  const { gl, scene: root, camera } = useThree();
  useEffect(() => { root.traverse(o => { if ((o as THREE.Light).isLight) o.layers.enable(WARM_LAYER); }); }, [root]);
  useFrame(() => {
    const m = warmQueue.shift();
    if (!m || !m.parent) return;
    const hidden: THREE.Object3D[] = [];
    for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible) { hidden.push(o); o.visible = true; }
    const culled = m.frustumCulled;
    m.frustumCulled = false;
    m.layers.enable(WARM_LAYER);
    const mask = camera.layers.mask;
    camera.layers.set(WARM_LAYER);
    gl.render(root, camera);
    camera.layers.mask = mask;
    m.layers.disable(WARM_LAYER);
    m.frustumCulled = culled;
    hidden.forEach(o => { o.visible = false; });
  });
  return null;
}

export type Route = { page: 'home' } | { page: 'project'; id: string; next: string };

export default function World({ route, onReady, paused, motion }: { route: Route; onReady: () => void; paused: boolean; motion: boolean }) {
  const maxDpr = Math.min(2, window.devicePixelRatio || 1);
  const [dpr, setDpr] = useState(maxDpr);
  useEffect(() => { remeasureAll(); }, [route]);
  const first = route.page === 'home'
    ? [...heroPanels.map(p => p.image), ...projects[0].screens.flatMap(s => [tex(s.desktop), tex(s.mobile)])]
    : projectById(route.id)!.screens.flatMap(s => [tex(s.desktop), tex(s.mobile)]);
  return (
    <Canvas
      style={{ pointerEvents: 'none' }}
      eventSource={document.getElementById('root')!}
      eventPrefix="client"
      // In production, skip three's per-shader error check: it forces a GPU sync the first time each shader is used.
      onCreated={({ gl }) => { gl.debug.checkShaderErrors = !import.meta.env.PROD; }}
      frameloop={paused ? 'never' : 'always'}
      dpr={[1, dpr]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      // A tight near/far range keeps depth precision high, so stacked layers (glass, screen) never flicker.
      camera={{ position: [0, 0, D], fov: FOV, near: 4, far: 48 }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1.25)} onIncline={() => setDpr(maxDpr)} />
      <Rig />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 8, 6]} intensity={1.4} />
      <directionalLight position={[-6, 2, -4]} intensity={0.8} color="#b8c4ff" />
      <Studio />

      {route.page === 'home' && <>
        <HeroRing motion={motion} />
        {projects.map(p => <Suspense key={p.id} fallback={null}><Stage selector={`[data-stage="${p.id}"]`} project={p} /></Suspense>)}
        {iconSlots.map(i => <IconSlot key={i.id} {...i} />)}
        {decorSlots.filter(d => d.id !== 'case').map(d => <DecorIcon key={d.id} {...d} />)}
      </>}
      {route.page === 'project' && <>
        <Suspense key={route.id} fallback={null}><CaseStage id={route.id} /></Suspense>
        <Suspense key={`next-${route.next}`} fallback={null}><Stage selector={`[data-stage="${route.next}"]`} project={projectById(route.next)!} /></Suspense>
        <DecorIcon id="case" kind="spark" drift={0.15} />
      </>}

      <IconSlot id="footer" kind="plane" />
      {/* Own boundary: a route's images loading never blanks the rest of the 3D layer. */}
      <Warmup />
      <Suspense fallback={null}><Ready urls={first} warm={route.page === 'project' ? projectById(route.id)! : projects[0]} onReady={onReady} /></Suspense>
    </Canvas>
  );
}
