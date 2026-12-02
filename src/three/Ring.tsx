import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useTex, useTextures } from './textures';
import * as THREE from 'three';
import { heroPanels } from '../content';
import { navigate } from '../router';
import { scene, setRingFocus, setRingHover } from '../store';

export const PANEL_W = 3.3;
export const PANEL_H = 2.15;
const GAP = 0.55;
const COUNT = heroPanels.length;
const STEP = (Math.PI * 2) / COUNT;
export const RING_RADIUS = (COUNT * (PANEL_W + GAP)) / (Math.PI * 2);
export const RING_TILT = 0.12;
const FLOOR = -PANEL_H / 2 - 0.16;
const DWELL = 3.4;
const BG = new THREE.Color('#0a0a0c');
const ACCENT = new THREE.Color('#5b7cff');

/** A plane bent onto the ring's cylinder (so raycasts match what you see). */
function bentPlane(w: number, h: number, radius: number) {
  const geo = new THREE.PlaneGeometry(w, h, 40, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const theta = pos.getX(i) / radius;
    pos.setX(i, Math.sin(theta) * radius);
    pos.setZ(i, Math.cos(theta) * radius - radius);
  }
  geo.computeVertexNormals();
  return geo;
}

const vertex = /* glsl */ `
  uniform float uVelocity;
  uniform float uHover;
  uniform float uIntro;
  uniform float uTime;
  uniform float uIndex;
  varying vec2 vUv;
  varying float vDepth;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec3 p = position;
    float arch = sin(uv.x * 3.14159) * sin(uv.y * 3.14159);
    p.z += sin(uv.y * 3.14159) * uVelocity * 0.22;
    p.z += uHover * 0.1 * arch;
    p.y += sin(uTime * 0.8 + uIndex * 0.8 + uv.x * 2.0) * 0.03;
    p.y *= mix(0.02, 1.0, uIntro);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHover;
  uniform float uFocus;
  uniform float uFacing;
  uniform float uImageAspect;
  uniform float uIntro;
  uniform float uTime;
  uniform float uReflect;
  uniform vec3 uBg;
  uniform vec3 uAccent;
  varying vec2 vUv;
  varying float vDepth;
  varying vec3 vNormal;
  varying vec3 vView;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 size = vec2(${PANEL_W.toFixed(2)}, ${PANEL_H.toFixed(2)});
    vec2 p = (vUv - 0.5) * size;
    float d = roundBox(p, size * 0.5, 0.1);
    float aa = fwidth(d);
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    if (alpha < 0.01) discard;

    // Dark browser bar with three dots and an address pill.
    float barH = 0.15;
    float top = size.y * 0.5 - p.y;
    vec3 col;
    if (top < barH) {
      col = vec3(0.105, 0.105, 0.12);
      vec3 dots[3];
      dots[0] = vec3(0.93, 0.36, 0.33); dots[1] = vec3(0.96, 0.74, 0.27); dots[2] = vec3(0.35, 0.78, 0.38);
      for (int i = 0; i < 3; i++) {
        vec2 c = vec2(-size.x * 0.5 + 0.17 + float(i) * 0.11, size.y * 0.5 - barH * 0.5);
        col = mix(col, dots[i] * 0.85, 1.0 - smoothstep(0.024, 0.03, length(p - c)));
      }
      float pill = roundBox(p - vec2(0.0, size.y * 0.5 - barH * 0.5), vec2(0.62, 0.034), 0.034);
      col = mix(col, vec3(0.2, 0.2, 0.225), 1.0 - smoothstep(-0.006, 0.0, pill));
    } else {
      vec2 area = vec2(size.x, size.y - barH);
      vec2 uv = vec2(vUv.x, (p.y + size.y * 0.5) / area.y) - 0.5;
      float planeAspect = area.x / area.y;
      uv *= 1.0 - 0.04 * max(uHover, uFocus);
      // Cover-fit; tall full-page captures show their top (what a visitor lands on).
      if (uImageAspect > planeAspect) uv.x *= planeAspect / uImageAspect;
      else { float f = uImageAspect / planeAspect; uv.y = uv.y * f + 0.5 - 0.5 * f; }
      // Slight negative LOD bias: picks the sharper mip level, so text on the screens stays crisp.
      col = texture2D(uMap, uv + 0.5, -0.6).rgb;
    }

    // Fit bright sites into the dark theme: ease the brightest whites, more so on screens off to the side.
    float lit = max(uHover, uFocus);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col *= 1.0 - smoothstep(0.72, 1.0, luma) * 0.16 * (1.0 - lit); // the front screen shows exactly as captured

    // Side screens recede into the dark background.
    float side = 1.0 - smoothstep(-0.3, 1.0, uFacing);
    col = mix(col, uBg, side * 0.38 * (1.0 - lit));

    // Glass: a soft studio reflection that slides across as the ring turns.
    vec3 r = reflect(-normalize(vView), normalize(vNormal));
    float strip = smoothstep(0.22, 0.0, abs(r.x - 0.25)) * smoothstep(-0.5, 0.5, r.y);
    float fres = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 2.0);
    col += strip * 0.06 * (0.5 + fres) * (0.4 + lit);
    float band = fract((vUv.x * 0.8 + vUv.y * 0.35) - uTime * 0.12);
    col += smoothstep(0.0, 0.07, band) * smoothstep(0.18, 0.07, band) * 0.035 * uFocus;

    // Edge: thin white glass rim, accent on hover.
    float edge = smoothstep(-0.026, -0.006, d);
    col = mix(col, mix(vec3(1.0), uAccent, uHover), edge * mix(0.16, 0.9, max(uHover, uFocus * 0.35)));

    bool front = uReflect > 0.5 ? !gl_FrontFacing : gl_FrontFacing;
    if (!front) col = mix(uBg, vec3(0.5, 0.55, 0.7), 0.35);
    col = mix(col, uBg, smoothstep(0.1, -0.8, uFacing) * 0.75);

    float a = alpha * smoothstep(0.0, 0.25, uIntro);
    if (!front) a *= 0.07; // far side: only a faint hint of glass
    if (uReflect > 0.5) a *= smoothstep(0.45, 0.0, vUv.y) * 0.14;
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`;

function Panel({ index, image, project, label, geometry, frame, reflect = false }: {
  index: number; image: string; project: string; label: string; geometry: THREE.BufferGeometry; frame: THREE.BufferGeometry; reflect?: boolean;
}) {
  const texture = useTex(image);
  const material = useRef<THREE.ShaderMaterial>(null);
  const mesh = useRef<THREE.Group>(null);
  const hover = useRef(0);
  const target = useRef(0);
  const focus = useRef(0);
  const start = useRef<number | null>(null);
  const angle = index * STEP;

  const uniforms = useMemo(() => {
    const img = texture.image as { width: number; height: number };
    return {
      uMap: { value: texture }, uHover: { value: 0 }, uFocus: { value: 0 }, uFacing: { value: 0 }, uVelocity: { value: 0 },
      uIntro: { value: 0 }, uTime: { value: 0 }, uIndex: { value: index }, uReflect: { value: reflect ? 1 : 0 },
      uImageAspect: { value: img.width / img.height }, uBg: { value: BG }, uAccent: { value: ACCENT },
    };
  }, [texture, index, reflect]);

  const frameMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true,
    opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4,
  }), [reflect]);

  useFrame((state, delta) => {
    const u = material.current?.uniforms;
    if (!u) return;
    const t = state.clock.elapsedTime;
    const facing = Math.cos(scene.ringRotation + angle);
    focus.current = THREE.MathUtils.damp(focus.current, THREE.MathUtils.smoothstep(facing, 0.93, 1), 6, delta);
    hover.current = THREE.MathUtils.damp(hover.current, target.current, 7, delta);
    if (scene.revealed && start.current === null) start.current = t;
    const since = start.current === null ? 0 : t - start.current;
    const intro = THREE.MathUtils.smootherstep(since, 0.15 + index * 0.07, 1.25 + index * 0.07);
    u.uHover.value = hover.current; u.uFocus.value = focus.current; u.uFacing.value = facing;
    u.uVelocity.value = scene.smoothVelocity; u.uTime.value = t; u.uIntro.value = intro;
        frameMat.opacity = 0.06 * intro;
    if (mesh.current) mesh.current.position.z = RING_RADIUS + focus.current * 0.5 + hover.current * 0.12;
  });

  const over = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); target.current = 1; scene.ringHover = true; setRingHover(label); document.body.style.cursor = 'pointer'; };
  const out = () => { target.current = 0; scene.ringHover = false; setRingHover(null); document.body.style.cursor = ''; };

  return <group rotation={[0, angle, 0]}>
    <group ref={mesh} position={[0, 0, RING_RADIUS]}>
      {/* thin glass frame behind the screen */}
      {!reflect && <mesh geometry={frame} material={frameMat} position={[0, 0, -0.03]} raycast={() => null} />}
      <mesh
        geometry={geometry}
        raycast={reflect ? () => null : undefined}
        onPointerOver={reflect ? undefined : over}
        onPointerOut={reflect ? undefined : out}
        onClick={reflect ? undefined : e => {
          e.stopPropagation();
          if (e.delta > 6) return;
          if ((e.nativeEvent.target as HTMLElement | null)?.closest?.('a, button, dialog, input, textarea, select, .site-header')) return;
          out();
          navigate(`/work/${project}`);
        }}
      >
        <shaderMaterial ref={material} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} side={THREE.DoubleSide} forceSinglePass transparent depthWrite={!reflect} />
      </mesh>
    </group>
  </group>;
}

/** The average colour of an image, pushed toward a clear, mid-light tone for a glow. */
function glowColour(image: CanvasImageSource) {
  const c = document.createElement('canvas');
  c.width = c.height = 12;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, 12, 12);
  const d = g.getImageData(0, 0, 12, 12).data;
  let r = 0, gr = 0, b = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) {
    // Weight saturated pixels: they carry the brand colour, greys and whites do not.
    const max = Math.max(d[i], d[i + 1], d[i + 2]), min = Math.min(d[i], d[i + 1], d[i + 2]);
    const k = 0.15 + (max - min) / 255;
    r += d[i] * k; gr += d[i + 1] * k; b += d[i + 2] * k; w += k;
  }
  const col = new THREE.Color(r / w / 255, gr / w / 255, b / w / 255);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  return col.setHSL(hsl.h, Math.max(hsl.s, 0.45), 0.55);
}

/** A soft light behind the front screen, tinted by whichever site is in focus. */
function FocusGlow() {
  const textures = useTextures(heroPanels.map(p => p.image));
  const colours = useMemo(() => textures.map(t => glowColour(t.image as CanvasImageSource)), [textures]);
  const material = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(c);
    return new THREE.MeshBasicMaterial({ map, color: colours[0].clone(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  }, [colours]);
  useFrame((_, delta) => {
    const f = ((Math.round(-scene.ringRotation / STEP) % COUNT) + COUNT) % COUNT;
    material.color.lerp(colours[f], 1 - Math.exp(-3 * delta));
    material.opacity = THREE.MathUtils.damp(material.opacity, scene.revealed ? 0.55 : 0, 1.5, delta);
  });
  return <mesh material={material} position={[0, 0.1, RING_RADIUS - 0.9]} raycast={() => null}>
    <planeGeometry args={[PANEL_W * 2.6, PANEL_H * 2.4]} />
  </mesh>;
}

function FloorGlow() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(91,124,255,0.16)');
    grad.addColorStop(0.55, 'rgba(91,124,255,0.05)');
    grad.addColorStop(1, 'rgba(91,124,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR - 0.01, 0]} raycast={() => null}>
    <planeGeometry args={[RING_RADIUS * 3, RING_RADIUS * 3]} />
    <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
  </mesh>;
}

export function Ring({ motion }: { motion: boolean }) {
  const group = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const mirror = useRef<THREE.Group>(null);
  const geometry = useMemo(() => bentPlane(PANEL_W, PANEL_H, RING_RADIUS), []);
  const frame = useMemo(() => bentPlane(PANEL_W + 0.14, PANEL_H + 0.14, RING_RADIUS), []);
  const timer = useRef(0);
  const wasDragging = useRef(false);
  const lastFocus = useRef(-1);

  useFrame((state, delta) => {
    const s = scene;
    const t = state.clock.elapsedTime;
    // Carousel: dwell on a project, glide to the next; drag and buttons override; hover pauses.
    if (s.dragging) { s.ringTarget += s.dragDelta * 0.005; timer.current = 0; }
    else if (wasDragging.current) s.ringTarget = Math.round(s.ringTarget / STEP) * STEP;
    s.dragDelta = 0;
    wasDragging.current = s.dragging;
    if (s.nudge) { s.ringTarget = Math.round(s.ringTarget / STEP) * STEP - s.nudge * STEP; s.nudge = 0; timer.current = 0; }
    if (!s.dragging && !s.ringHover && s.revealed) {
      timer.current += delta;
      if (timer.current > (motion ? DWELL : DWELL * 2)) { timer.current = 0; s.ringTarget = Math.round(s.ringTarget / STEP) * STEP - STEP; }
    }
    s.ringRotation = THREE.MathUtils.damp(s.ringRotation, s.ringTarget, s.dragging ? 12 : motion ? 2.6 : 8, delta);
    if (spin.current) spin.current.rotation.y = s.ringRotation;
    if (mirror.current) mirror.current.rotation.y = s.ringRotation;
    const f = ((Math.round(-s.ringRotation / STEP) % COUNT) + COUNT) % COUNT;
    if (f !== lastFocus.current) { lastFocus.current = f; setRingFocus(f); }
    if (group.current) {
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, RING_TILT + s.pointerY * 0.02, 2.5, delta);
      group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, s.pointerX * 0.02, 2.5, delta);
      group.current.position.y = Math.sin(t * 0.6) * 0.04;
    }
  });

  const panels = (reflect: boolean) => heroPanels.map((p, i) => <Panel key={i} index={i} {...p} geometry={geometry} frame={frame} reflect={reflect} />);
  return <group ref={group}>
    <group ref={spin}>{panels(false)}</group>
    <group position={[0, FLOOR * 2, 0]} scale={[1, -1, 1]}><group ref={mirror}>{panels(true)}</group></group>
    <FloorGlow />
    <FocusGlow />
  </group>;
}
