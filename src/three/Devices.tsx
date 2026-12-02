import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { tex } from '../content';

/* ————————————————————————————————————————————————
   Dimensions (laptop ≈ a 14" notebook, phone ≈ a modern 6.1" phone)
   ———————————————————————————————————————————————— */
const LAPTOP_W = 3.3;
const LAPTOP_D = 2.25;
const BASE_T = 0.1;
const SCREEN_W = 3.08;
const SCREEN_H = SCREEN_W / 1.6; // captures are 1280 px wide, 16:10 viewport
const LID_H = SCREEN_H + 0.2;
const PHONE_W = 0.98;
const PHONE_H = 2.04;
const PHONE_T = 0.085;
const PHONE_SCREEN_W = 0.9;
const PHONE_SCREEN_H = PHONE_SCREEN_W * (844 / 390);

/* Keyboard layout in key units (1 = a letter key). */
const KEY_ROWS: { h: number; keys: number[] }[] = [
  { h: 0.55, keys: Array(14).fill(1.036) },
  { h: 1, keys: [1, ...Array(12).fill(1), 1.5] },
  { h: 1, keys: [1.5, ...Array(12).fill(1), 1] },
  { h: 1, keys: [1.8, ...Array(11).fill(1), 1.7] },
  { h: 1, keys: [2.3, ...Array(10).fill(1), 2.2] },
  { h: 1, keys: [1, 1, 1.2, 1.25, 5.05, 1.25, 1.2, 1, 1] },
];
const KB_W = 2.62;
const KEY_U = KB_W / 14.5;
const KEY_GAP = 0.024;
const KEY_CAP = KEY_U - KEY_GAP; // a letter key's cap; wider keys scale from it

/* ————————————————————————————————————————————————
   Shared materials and geometry, built once
   ———————————————————————————————————————————————— */
const shared = (() => {
  // Bead-blasted aluminium: bright, slightly soft reflections.
  const aluminium = new THREE.MeshPhysicalMaterial({ color: '#dfe1e6', metalness: 0.9, roughness: 0.26, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 1.6 });
  const aluminiumEdge = new THREE.MeshPhysicalMaterial({ color: '#eef0f3', metalness: 1, roughness: 0.16, envMapIntensity: 1.6 });
  const well = new THREE.MeshStandardMaterial({ color: '#141417', metalness: 0.4, roughness: 0.7 });
  const keycap = new THREE.MeshPhysicalMaterial({ color: '#0c0c0e', metalness: 0.15, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.5, envMapIntensity: 0.9 });
  const glassBlack = new THREE.MeshPhysicalMaterial({ color: '#050507', metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 });
  const trackpad = new THREE.MeshPhysicalMaterial({ color: '#c9cbd1', metalness: 0.55, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 });
  const titanium = new THREE.MeshPhysicalMaterial({ color: '#8d8a86', metalness: 1, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 1.4 });
  const hinge = new THREE.MeshStandardMaterial({ color: '#1d1d20', metalness: 0.8, roughness: 0.35 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#1a2140', metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 2 });

  // Speaker grilles: a fine grid of holes, drawn once.
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c8cacf'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#16161a';
  for (let y = 6; y < c.height; y += 9) for (let x = 6 + ((y / 9) % 2) * 4.5; x < c.width - 3; x += 9) { g.beginPath(); g.arc(x, y, 2.1, 0, Math.PI * 2); g.fill(); }
  const grilleTex = new THREE.CanvasTexture(c);
  grilleTex.colorSpace = THREE.SRGBColorSpace;
  grilleTex.anisotropy = 8;
  const grille = new THREE.MeshStandardMaterial({ map: grilleTex, metalness: 0.85, roughness: 0.35, envMapIntensity: 1.2 });

  // Soft contact shadow for the dark stage.
  const s = document.createElement('canvas');
  s.width = s.height = 128;
  const sg = s.getContext('2d')!;
  const grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = grad; sg.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(s);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false });

  const pill = new THREE.Shape();
  pill.absarc(-0.07, 0, 0.032, Math.PI / 2, Math.PI * 1.5, false);
  pill.absarc(0.07, 0, 0.032, -Math.PI / 2, Math.PI / 2, false);

  // Every keycap as one instanced mesh: real 3D keys, a single draw call per laptop.
  const keyMatrices: THREE.Matrix4[] = [];
  const rowsDepth = KEY_ROWS.reduce((a, r) => a + r.h * KEY_U, 0);
  let z = -rowsDepth / 2;
  const m = new THREE.Matrix4();
  for (const row of KEY_ROWS) {
    const d = row.h * KEY_U;
    const total = row.keys.reduce((a, w) => a + w, 0) * KEY_U;
    let x = -total / 2;
    for (const w of row.keys) {
      const kw = w * KEY_U;
      m.compose(new THREE.Vector3(x + kw / 2, 0, z + d / 2), new THREE.Quaternion(), new THREE.Vector3((kw - KEY_GAP) / KEY_CAP, 1, (d - KEY_GAP) / KEY_CAP));
      keyMatrices.push(m.clone());
      x += kw;
    }
    z += d;
  }

  return {
    aluminium, aluminiumEdge, well, keycap, glassBlack, trackpad, titanium, hinge, lens, grille, shadow, keyMatrices, rowsDepth,
    base: new RoundedBoxGeometry(LAPTOP_W, BASE_T, LAPTOP_D, 8, 0.05),
    baseLip: new RoundedBoxGeometry(LAPTOP_W - 0.02, 0.012, LAPTOP_D - 0.02, 6, 0.006),
    wellGeo: new RoundedBoxGeometry(KB_W + 0.08, 0.01, rowsDepth + 0.08, 4, 0.004),
    key: new RoundedBoxGeometry(KEY_CAP, 0.026, KEY_CAP, 3, 0.011),
    pad: new RoundedBoxGeometry(1.36, 0.006, 0.84, 6, 0.003),
    lid: new RoundedBoxGeometry(LAPTOP_W, LID_H, 0.05, 8, 0.024),
    bezel: new RoundedBoxGeometry(LAPTOP_W - 0.04, LID_H - 0.04, 0.008, 6, 0.004),
    hingeBar: new THREE.CylinderGeometry(0.042, 0.042, LAPTOP_W - 0.6, 32),
    phone: new RoundedBoxGeometry(PHONE_W, PHONE_H, PHONE_T, 10, 0.042),
    phoneGlass: new RoundedBoxGeometry(PHONE_W - 0.025, PHONE_H - 0.025, 0.006, 8, 0.003),
    button: new RoundedBoxGeometry(0.02, 0.2, 0.03, 3, 0.008),
    island: new THREE.ShapeGeometry(pill, 16),
    dot: new THREE.CircleGeometry(0.016, 24),
    plane: new THREE.PlaneGeometry(1, 1),
  };
})();

/* ————————————————————————————————————————————————
   Screen: unlit and colour-exact, rounded, dissolves between images,
   scrolls through the full captured page, with a glass reflection.
   ———————————————————————————————————————————————— */
const screenVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const screenFragment = /* glsl */ `
  uniform sampler2D uA;
  uniform sampler2D uB;
  uniform float uFracA;
  uniform float uFracB;
  uniform float uMix;
  uniform float uOn;
  uniform float uScroll;
  uniform vec2 uSize;
  uniform float uRadius;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  // The capture is taller than the screen: show a window of it, moved down by uScroll.
  vec2 pageUv(float frac) { return vec2(vUv.x, 1.0 - frac + vUv.y * frac - uScroll * (1.0 - frac)); }

  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    float d = roundBox(p, uSize * 0.5, uRadius);
    float aa = fwidth(d);
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    if (alpha < 0.01) discard;

    float n = noise(vUv * vec2(9.0, 14.0)) * 0.35 + (1.0 - vUv.y) * 0.65;
    float t = smoothstep(n - 0.08, n + 0.08, uMix * 1.16 - 0.08);
    vec3 col = mix(texture2D(uA, pageUv(uFracA)).rgb, texture2D(uB, pageUv(uFracB)).rgb, t);

    // Thin scroll thumb on the right edge, only when there is more page to show.
    float frac = mix(uFracA, uFracB, t);
    if (frac < 0.999) {
      float thumbH = frac * uSize.y * 0.9;
      float travel = uSize.y * 0.9 - thumbH;
      float cy = uSize.y * 0.45 - thumbH * 0.5 - uScroll * travel;
      float bar = roundBox(p - vec2(uSize.x * 0.5 - 0.022, cy), vec2(0.007, thumbH * 0.5), 0.007);
      col = mix(col, vec3(0.55), (1.0 - smoothstep(-0.002, 0.002, bar)) * 0.55);
    }
    col = mix(vec3(0.01), col, uOn);

    // Glass: reflect a studio (soft top light + one vertical softbox) by the view direction.
    vec3 r = reflect(-normalize(vView), normalize(vNormal));
    float top = smoothstep(0.35, 0.95, r.y);
    float strip = smoothstep(0.16, 0.0, abs(r.x - 0.32)) * smoothstep(-0.6, 0.4, r.y);
    float fres = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 2.5);
    col += (top * 0.08 + strip * 0.07) * (0.45 + fres * 1.6);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/** Fraction of a capture's height that fits the screen at full width. */
function visibleFraction(t: THREE.Texture, size: [number, number]) {
  const img = t.image as { width: number; height: number };
  return Math.min(1, (size[1] / size[0]) / (img.height / img.width));
}

function useScreen(urls: string[], index: number, size: [number, number], radius: number, scroll: { current: number }) {
  const textures = useTexture(urls.map(tex)) as THREE.Texture[];
  textures.forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; });
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: screenFragment,
    uniforms: {
      uA: { value: textures[0] }, uB: { value: textures[0] }, uMix: { value: 1 }, uOn: { value: 0 }, uScroll: { value: 0 },
      uFracA: { value: visibleFraction(textures[0], size) }, uFracB: { value: visibleFraction(textures[0], size) },
      uSize: { value: new THREE.Vector2(...size) }, uRadius: { value: radius },
    },
    transparent: true,
  }), [textures, size, radius]);
  const state = useRef({ current: 0, mix: 1 });
  useFrame((_, delta) => {
    const st = state.current;
    const target = ((index % textures.length) + textures.length) % textures.length;
    if (target !== st.current && st.mix >= 1) {
      mat.uniforms.uA.value = textures[st.current];
      mat.uniforms.uFracA.value = visibleFraction(textures[st.current], size);
      mat.uniforms.uB.value = textures[target];
      mat.uniforms.uFracB.value = visibleFraction(textures[target], size);
      st.current = target;
      st.mix = 0;
    }
    st.mix = Math.min(1, st.mix + delta / 1.1);
    mat.uniforms.uMix.value = st.mix;
    mat.uniforms.uScroll.value = scroll.current;
  });
  return mat;
}

/* ————————————————————————————————————————————————
   Devices
   ———————————————————————————————————————————————— */
function Keys() {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    shared.keyMatrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, []);
  return <instancedMesh ref={ref} args={[shared.key, shared.keycap, shared.keyMatrices.length]} />;
}

const KB_Z = -0.36;

export function Laptop({ screens, index = 0, open, power, scroll }: { screens: string[]; index?: number; open: { current: number }; power: { current: number }; scroll: { current: number } }) {
  const lid = useRef<THREE.Group>(null);
  const mat = useScreen(screens, index, [SCREEN_W, SCREEN_H], 0.035, scroll);
  useFrame(() => {
    if (lid.current) lid.current.rotation.x = THREE.MathUtils.lerp(Math.PI / 2 - 0.03, -0.26, open.current);
    mat.uniforms.uOn.value = power.current;
  });
  const top = BASE_T;
  return <group>
    {/* base */}
    <mesh geometry={shared.base} material={shared.aluminium} position={[0, BASE_T / 2, 0]} />
    <mesh geometry={shared.baseLip} material={shared.aluminiumEdge} position={[0, top - 0.004, 0]} />
    {/* keyboard well and keys */}
    <mesh geometry={shared.wellGeo} material={shared.well} position={[0, top + 0.001, KB_Z]} />
    <group position={[0, top + 0.012, KB_Z]}><Keys /></group>
    {/* speaker grilles either side of the keyboard */}
    {[-1, 1].map(s => <mesh key={s} geometry={shared.plane} material={shared.grille} rotation={[-Math.PI / 2, 0, 0]} position={[s * (KB_W / 2 + 0.17), top + 0.0035, KB_Z]} scale={[0.17, shared.rowsDepth + 0.06, 1]} />)}
    {/* trackpad */}
    <mesh geometry={shared.pad} material={shared.trackpad} position={[0, top + 0.002, 0.6]} />
    {/* hinge */}
    <mesh geometry={shared.hingeBar} material={shared.hinge} rotation={[0, 0, Math.PI / 2]} position={[0, top, -LAPTOP_D / 2 + 0.03]} />
    {/* lid */}
    <group ref={lid} position={[0, top, -LAPTOP_D / 2 + 0.03]}>
      <mesh geometry={shared.lid} material={shared.aluminium} position={[0, LID_H / 2, -0.026]} />
      <mesh geometry={shared.bezel} material={shared.glassBlack} position={[0, LID_H / 2, 0.002]} />
      <mesh geometry={shared.plane} material={mat} position={[0, LID_H / 2 - 0.02, 0.0075]} scale={[SCREEN_W, SCREEN_H, 1]} />
      {/* camera */}
      <mesh geometry={shared.dot} material={shared.lens} position={[0, LID_H / 2 + SCREEN_H / 2 + 0.035, 0.0075]} />
    </group>
    <mesh geometry={shared.plane} material={shared.shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.08]} scale={[5.4, 3.8, 1]} />
  </group>;
}

export function Phone({ screens, index = 0, power, scroll }: { screens: string[]; index?: number; power: { current: number }; scroll: { current: number } }) {
  const mat = useScreen(screens, index, [PHONE_SCREEN_W, PHONE_SCREEN_H], 0.12, scroll);
  useFrame(() => { mat.uniforms.uOn.value = power.current; });
  return <group>
    <group position={[0, PHONE_H / 2, 0]}>
      <mesh geometry={shared.phone} material={shared.titanium} />
      <mesh geometry={shared.phoneGlass} material={shared.glassBlack} position={[0, 0, PHONE_T / 2]} />
      <mesh geometry={shared.plane} material={mat} position={[0, 0, PHONE_T / 2 + 0.005]} scale={[PHONE_SCREEN_W, PHONE_SCREEN_H, 1]} />
      <mesh geometry={shared.island} material={shared.glassBlack} position={[0, PHONE_SCREEN_H / 2 - 0.075, PHONE_T / 2 + 0.007]} scale={[1.2, 1.2, 1]} />
      {/* side buttons */}
      <mesh geometry={shared.button} material={shared.titanium} position={[PHONE_W / 2 + 0.008, 0.38, 0]} />
      <mesh geometry={shared.button} material={shared.titanium} position={[-PHONE_W / 2 - 0.008, 0.48, 0]} scale={[1, 0.6, 1]} />
      <mesh geometry={shared.button} material={shared.titanium} position={[-PHONE_W / 2 - 0.008, 0.22, 0]} />
    </group>
    <mesh geometry={shared.plane} material={shared.shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.04]} scale={[1.7, 0.85, 1]} />
  </group>;
}

/** A laptop with a phone standing in front of it to the right, both showing one project. */
export function DeviceSet({ desktop, mobile, index = 0, open, power, scroll }: {
  desktop: string[]; mobile: string[]; index?: number; open: { current: number }; power: { current: number }; scroll: { current: number };
}) {
  return <group>
    <group position={[-0.55, 0, 0]}>
      <Laptop screens={desktop} index={index} open={open} power={power} scroll={scroll} />
    </group>
    <group position={[1.78, 0, 0.8]} rotation={[0, -0.34, 0]}>
      <Phone screens={mobile} index={index} power={power} scroll={scroll} />
    </group>
  </group>;
}

export const DEVICE_SET_WIDTH = 5.6;
export const DEVICE_SET_HEIGHT = 2.6;
