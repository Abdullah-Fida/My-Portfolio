import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { allScreenImages, heroProjects, projectById, projects } from '../content';
import type { Project } from '../content';
import { scene, setHeroIndex } from '../store';
import { DEVICE_SET_HEIGHT, DEVICE_SET_WIDTH, DeviceSet } from './Devices';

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

function Stage({ selector, project, index = 0, fill = 0.66, hero = false, children }: {
  selector: string; project: Project; index?: number; fill?: number; hero?: boolean; children?: ReactNode;
}) {
  const box = useAnchor(selector);
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const open = useRef(0);
  const power = useRef(0);
  const start = useRef<number | null>(null);
  const hover = useRef(0);
  const phase = useRef(Math.random() * 6);
  const desktop = project.screens.map(s => s.desktop);
  const mobile = project.screens.map(s => s.mobile);

  useFrame((state, delta) => {
    const g = outer.current; const i = inner.current;
    const b = box.current;
    if (!g || !i) return;
    g.visible = b.ok;
    if (!b.ok) return;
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
      <DeviceSet desktop={desktop} mobile={mobile} index={index} open={open} power={power} />
      {children}
    </group>
  </group>;
}

/** The hero devices cycle through the live sites. */
function HeroStage() {
  const [i, setI] = useState(0);
  useEffect(() => {
    setHeroIndex(0);
    const id = setInterval(() => { if (scene.revealed) setI(v => { const n = (v + 1) % heroProjects.length; setHeroIndex(n); return n; }); }, 4200);
    return () => clearInterval(id);
  }, []);
  // A composite project whose screens are the hero list, so one device set cycles through them all.
  const hero: Project = { ...projects[0], id: 'hero', screens: heroProjects.map(id => projectById(id)!.screens[0]) };
  return <Stage selector=".hero-stage" project={hero} index={i} fill={0.95} hero />;
}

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

function Studio() {
  return <Environment resolution={256} frames={1}>
    <Lightformer form="rect" intensity={2.4} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 6, 1]} />
    <Lightformer form="rect" intensity={1.4} position={[-7, 2, 3]} rotation-y={Math.PI / 2} scale={[6, 4, 1]} />
    <Lightformer form="rect" intensity={1.0} position={[7, 1, 3]} rotation-y={-Math.PI / 2} scale={[6, 4, 1]} />
    <Lightformer form="rect" intensity={0.6} color="#c9d4ff" position={[0, 1, 9]} scale={[10, 3, 1]} />
  </Environment>;
}

/** Loads every screen up front (the boot screen waits for it), then compiles shaders before signalling ready. */
function Ready({ onReady }: { onReady: () => void }) {
  useTexture(allScreenImages);
  const { gl, scene: root, camera } = useThree();
  useEffect(() => {
    gl.compile(root, camera);
    let a = 0; let b = 0;
    a = requestAnimationFrame(() => { b = requestAnimationFrame(() => onReady()); });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, [gl, root, camera, onReady]);
  return null;
}

export type Route = { page: 'home' } | { page: 'project'; id: string; next: string };

export default function World({ route, onReady, paused }: { route: Route; onReady: () => void; paused: boolean }) {
  const [dpr, setDpr] = useState(1.6);
  useEffect(() => { remeasureAll(); }, [route]);
  return (
    <Canvas
      style={{ pointerEvents: 'none' }}
      frameloop={paused ? 'never' : 'always'}
      dpr={[1, dpr]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0, D], fov: FOV, near: 0.1, far: 80 }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.6)} />
      <Rig />
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 8, 6]} intensity={1.2} />
      <Studio />

      {route.page === 'home' && <>
        <HeroStage />
        {projects.map(p => <Stage key={p.id} selector={`[data-stage="${p.id}"]`} project={p} />)}
      </>}
      {route.page === 'project' && <>
        <CaseStage key={route.id} id={route.id} />
        <Stage key={`next-${route.next}`} selector={`[data-stage="${route.next}"]`} project={projectById(route.next)!} />
      </>}

      <Ready onReady={onReady} />
    </Canvas>
  );
}
