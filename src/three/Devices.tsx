import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';

/* ————————————————————————————————————————————————
   Shared resources (built once, reused by every device)
   ———————————————————————————————————————————————— */

const LAPTOP_W = 3.3;
const SCREEN_W = 3.02;
const SCREEN_H = SCREEN_W / 1.6; // captures are 1280×800
const PHONE_W = 1.0;
const PHONE_H = 2.06;
const PHONE_SCREEN_W = 0.92;
const PHONE_SCREEN_H = PHONE_SCREEN_W * (844 / 390);

const shared = (() => {
  const aluminium = new THREE.MeshPhysicalMaterial({ color: '#3d3e43', metalness: 0.65, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  const deck = new THREE.MeshStandardMaterial({ color: '#2a2b2f', metalness: 0.3, roughness: 0.55 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#0d0d0f', metalness: 0.2, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  const phoneFrame = new THREE.MeshPhysicalMaterial({ color: '#2b2c31', metalness: 0.85, roughness: 0.28, clearcoat: 0.6 });

  // Keyboard texture: a grid of soft rounded keys, drawn once.
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 400;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1e1f22'; g.fillRect(0, 0, c.width, c.height);
  const rows = [14, 14, 13, 12, 10];
  rows.forEach((n, r) => {
    const keyW = (c.width - 40) / 14.6;
    const offset = 20 + (14 - n) * keyW * 0.5;
    for (let k = 0; k < n; k++) {
      const w = r === 4 && k === 4 ? keyW * 5.2 : keyW - 8;
      const x = offset + k * keyW + (r === 4 && k > 4 ? keyW * 4.2 : 0);
      g.fillStyle = '#0f1012';
      g.beginPath(); g.roundRect(x, 20 + r * 74, w, 62, 9); g.fill();
    }
  });
  const keys = new THREE.CanvasTexture(c);
  keys.colorSpace = THREE.SRGBColorSpace;
  keys.anisotropy = 4;
  const keyMat = new THREE.MeshStandardMaterial({ map: keys, roughness: 0.7, metalness: 0.1 });

  // Soft contact shadow, one textured quad per device.
  const s = document.createElement('canvas');
  s.width = s.height = 128;
  const sg = s.getContext('2d')!;
  const grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(20,20,24,0.42)');
  grad.addColorStop(0.45, 'rgba(20,20,24,0.16)');
  grad.addColorStop(1, 'rgba(20,20,24,0)');
  sg.fillStyle = grad; sg.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(s);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false });

  return {
    aluminium, deck, black, phoneFrame, keyMat, shadow,
    base: new RoundedBoxGeometry(LAPTOP_W, 0.1, 2.2, 4, 0.05),
    lid: new RoundedBoxGeometry(LAPTOP_W, 2.16, 0.06, 4, 0.03),
    phone: new RoundedBoxGeometry(PHONE_W, PHONE_H, 0.1, 6, 0.045),
    plane: new THREE.PlaneGeometry(1, 1),
  };
})();

/* ————————————————————————————————————————————————
   Screen material: unlit, colour-exact, rounded, with a dissolve between two images
   ———————————————————————————————————————————————— */

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const screenFragment = /* glsl */ `
  uniform sampler2D uA;
  uniform sampler2D uB;
  uniform float uMix;
  uniform float uOn;
  uniform vec2 uSize;
  uniform float uRadius;
  varying vec2 vUv;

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
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    float d = roundBox(p, uSize * 0.5, uRadius);
    float aa = fwidth(d);
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    if (alpha < 0.01) discard;

    // Soft, slightly grainy dissolve from image A to image B, sweeping top to bottom.
    float n = noise(vUv * vec2(9.0, 14.0)) * 0.35 + (1.0 - vUv.y) * 0.65;
    float t = smoothstep(n - 0.08, n + 0.08, uMix * 1.16 - 0.08);
    vec3 col = mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, t);

    // Screen powers on during the intro.
    col = mix(vec3(0.02), col, uOn);
    // Faint diagonal glare so it reads as glass.
    float glare = smoothstep(0.55, 0.0, abs(vUv.x * 0.9 - vUv.y + 0.25)) * 0.05;
    col += glare;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

function prepare(tex: THREE.Texture) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function useScreen(urls: string[], index: number, size: [number, number], radius: number) {
  const textures = useTexture(urls) as THREE.Texture[];
  textures.forEach(prepare);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: screenFragment,
    uniforms: {
      uA: { value: textures[0] }, uB: { value: textures[0] }, uMix: { value: 1 }, uOn: { value: 0 },
      uSize: { value: new THREE.Vector2(...size) }, uRadius: { value: radius },
    },
    transparent: true,
  }), [textures, size, radius]);
  // Crossfade whenever the requested index changes.
  const state = useRef({ current: 0, mix: 1 });
  useFrame((_, delta) => {
    const st = state.current;
    const target = ((index % textures.length) + textures.length) % textures.length;
    if (target !== st.current && st.mix >= 1) {
      mat.uniforms.uA.value = textures[st.current];
      mat.uniforms.uB.value = textures[target];
      st.current = target;
      st.mix = 0;
    }
    st.mix = Math.min(1, st.mix + delta / 1.1);
    mat.uniforms.uMix.value = st.mix;
  });
  return mat;
}

/* ————————————————————————————————————————————————
   Devices
   ———————————————————————————————————————————————— */

export function Laptop({ screens, index = 0, open, power }: { screens: string[]; index?: number; open: { current: number }; power: { current: number } }) {
  const lid = useRef<THREE.Group>(null);
  const mat = useScreen(screens, index, [SCREEN_W, SCREEN_H], 0.02);
  useFrame(() => {
    // open: 0 = closed, 1 = open (leaning back slightly).
    if (lid.current) lid.current.rotation.x = THREE.MathUtils.lerp(Math.PI / 2 - 0.02, -0.3, open.current);
    mat.uniforms.uOn.value = power.current;
  });
  return <group>
    <mesh geometry={shared.base} material={shared.aluminium} position={[0, 0.05, 0]} />
    {/* keyboard + trackpad */}
    <mesh geometry={shared.plane} material={shared.keyMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.101, -0.42]} scale={[2.9, 1.13, 1]} />
    <mesh geometry={shared.plane} material={shared.deck} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.101, 0.62]} scale={[1.25, 0.68, 1]} />
    {/* lid, hinged at the back edge */}
    <group ref={lid} position={[0, 0.1, -1.07]}>
      <mesh geometry={shared.lid} material={shared.aluminium} position={[0, 1.08, -0.03]} />
      <mesh geometry={shared.plane} material={shared.black} position={[0, 1.08, 0.002]} scale={[LAPTOP_W - 0.06, 2.1, 1]} />
      <mesh geometry={shared.plane} material={mat} position={[0, 1.1, 0.004]} scale={[SCREEN_W, SCREEN_H, 1]} />
    </group>
    <mesh geometry={shared.plane} material={shared.shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.1]} scale={[5.2, 3.6, 1]} />
  </group>;
}

export function Phone({ screens, index = 0, power }: { screens: string[]; index?: number; power: { current: number } }) {
  const mat = useScreen(screens, index, [PHONE_SCREEN_W, PHONE_SCREEN_H], 0.11);
  useFrame(() => { mat.uniforms.uOn.value = power.current; });
  return <group>
    <group position={[0, PHONE_H / 2, 0]}>
      <mesh geometry={shared.phone} material={shared.phoneFrame} />
      <mesh geometry={shared.plane} material={shared.black} position={[0, 0, 0.051]} scale={[PHONE_W - 0.03, PHONE_H - 0.03, 1]} />
      <mesh geometry={shared.plane} material={mat} position={[0, 0, 0.053]} scale={[PHONE_SCREEN_W, PHONE_SCREEN_H, 1]} />
      {/* camera pill */}
      <mesh geometry={shared.plane} material={shared.black} position={[0, PHONE_SCREEN_H / 2 - 0.07, 0.055]} scale={[0.24, 0.06, 1]} />
    </group>
    <mesh geometry={shared.plane} material={shared.shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.05]} scale={[1.8, 0.9, 1]} />
  </group>;
}

/**
 * A laptop with a phone standing beside it, showing one project's screens.
 * `index` picks which screen set is shown (crossfades on change).
 */
export function DeviceSet({ desktop, mobile, index = 0, open, power }: {
  desktop: string[]; mobile: string[]; index?: number; open: { current: number }; power: { current: number };
}) {
  return <group>
    <group position={[-0.55, 0, 0]}>
      <Laptop screens={desktop} index={index} open={open} power={power} />
    </group>
    <group position={[1.75, 0, 0.75]} rotation={[0, -0.32, 0]}>
      <Phone screens={mobile} index={index} power={power} />
    </group>
  </group>;
}

export const DEVICE_SET_WIDTH = 5.6;
export const DEVICE_SET_HEIGHT = 2.6;
