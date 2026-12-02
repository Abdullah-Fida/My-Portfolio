import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTextures } from './textures';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { tex } from '../content';
import { scene } from '../store';

/* ————————————————————————————————————————————————
   Dimensions: a modern 14" notebook (MacBook Pro-like proportions) and a 6.1" phone
   ———————————————————————————————————————————————— */
const LAPTOP_W = 3.3;
const LAPTOP_D = 2.32;
const BASE_T = 0.092;
const LID_T = 0.034;
const SCREEN_W = 3.15;
const SCREEN_H = SCREEN_W / 1.6; // captures are 1280 px wide, 16:10 viewport
const BEZEL_BOTTOM = 0.095;
const BEZEL_TOP = 0.07;
const LID_H = SCREEN_H + BEZEL_BOTTOM + BEZEL_TOP;
const HINGE_Z = -LAPTOP_D / 2 + 0.035;
const PHONE_W = 0.98;
const PHONE_H = 2.04;
const PHONE_T = 0.085;
const PHONE_SCREEN_W = 0.9;
const PHONE_SCREEN_H = PHONE_SCREEN_W * (844 / 390);

/* Keyboard layout in key units (1 = a letter key); the top row is half-height function keys. */
const KEY_ROWS: { h: number; keys: number[] }[] = [
  { h: 0.55, keys: Array(14).fill(1.036) },
  { h: 1, keys: [1, ...Array(12).fill(1), 1.5] },
  { h: 1, keys: [1.5, ...Array(12).fill(1), 1] },
  { h: 1, keys: [1.8, ...Array(11).fill(1), 1.7] },
  { h: 1, keys: [2.3, ...Array(10).fill(1), 2.2] },
  { h: 1, keys: [1, 1, 1.2, 1.25, 5.05, 1.25, 1.2, 1, 1] },
];
const KB_W = 2.56;
const KEY_U = KB_W / 14.5;
const KEY_GAP = 0.022;
const KEY_CAP = KEY_U - KEY_GAP; // a letter key's cap; wider keys scale from it
const KB_Z = -0.42;
const PAD_W = 1.62;
const PAD_D = 0.98;
const PAD_Z = 0.56;

/** Soft radial gradient drawn once to a canvas (contact shadows, screen glow). */
function radial(stops: [number, string][], size = 128) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Fine noise used as a roughness map: anodised aluminium has a faint grain, never a flat sheen. */
function grainTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = 150 + Math.random() * 60; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}

/** Key legends, matching KEY_ROWS: letters centred, modifiers small and bottom-left, shifted symbols above digits. */
const KEY_LABELS: string[][] = [
  ['esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', ''],
  ['~\n`', '!\n1', '@\n2', '#\n3', '$\n4', '%\n5', '^\n6', '&\n7', '*\n8', '(\n9', ')\n0', '_\n-', '+\n=', 'delete'],
  ['tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '{\n[', '}\n]', '|\n\\'],
  ['caps lock', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':\n;', '"\n\'', 'return'],
  ['shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '<\n,', '>\n.', '?\n/', 'shift'],
  ['fn', 'control', 'option', 'command', '', 'command', 'option', '◀', '▶'],
];

function legendTexture(rowsDepth: number) {
  const W = 2048;
  const H = Math.round(W * rowsDepth / KB_W);
  const px = W / KB_W;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  const font = (size: number, weight = 500) => `${weight} ${Math.round(size)}px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif`;
  let y = 0;
  KEY_ROWS.forEach((row, r) => {
    const d = row.h * KEY_U * px;
    const total = row.keys.reduce((a, w) => a + w, 0) * KEY_U * px;
    let x = (W - total) / 2;
    row.keys.forEach((w, k) => {
      const kw = w * KEY_U * px;
      const label = KEY_LABELS[r][k] ?? '';
      const cx = x + kw / 2, cy = y + d / 2, unit = KEY_U * px;
      if (label.includes('\n')) {
        const [top, bottom] = label.split('\n');
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = font(unit * 0.2); g.fillText(top, cx, cy - unit * 0.16);
        g.font = font(unit * 0.22); g.fillText(bottom, cx, cy + unit * 0.14);
      } else if (label.length === 1 && /[A-Z]/.test(label)) {
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = font(unit * 0.3); g.fillText(label, cx, cy + unit * 0.01);
      } else if (r === 0 || label.length === 1) {
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = font(unit * (r === 0 ? 0.17 : 0.22)); g.fillText(label, cx, cy + (r === 0 ? unit * 0.06 : 0));
      } else if (label) {
        const right = k === row.keys.length - 1 || (r === 5 && k > 4);
        g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'alphabetic';
        g.font = font(unit * 0.15); g.fillText(label, right ? x + kw - unit * 0.17 : x + unit * 0.17, y + d - unit * 0.2);
      }
      x += kw;
    });
    y += d;
  });
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

/* ————————————————————————————————————————————————
   Shared materials and geometry, built once
   ———————————————————————————————————————————————— */
const shared = (() => {
  const grain = grainTexture();
  // Space-black anodised aluminium, with a polished diamond-cut chamfer catching the light.
  const shell = new THREE.MeshPhysicalMaterial({ color: '#232428', metalness: 0.7, roughness: 0.48, roughnessMap: grain, clearcoat: 0.2, clearcoatRoughness: 0.45, envMapIntensity: 1.05 });
  const chamfer = new THREE.MeshStandardMaterial({ color: '#c4c6cc', metalness: 1, roughness: 0.1, envMapIntensity: 2.4 });
  const well = new THREE.MeshStandardMaterial({ color: '#08080a', metalness: 0.3, roughness: 0.8 });
  const keycap = new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', metalness: 0.1, roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.55, envMapIntensity: 0.7 });
  const glassBlack = new THREE.MeshPhysicalMaterial({ color: '#030304', metalness: 0.2, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8 });
  const trackpad = new THREE.MeshPhysicalMaterial({ color: '#1f2024', metalness: 0.4, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.8 });
  const padEdge = new THREE.MeshStandardMaterial({ color: '#141417', metalness: 0.6, roughness: 0.5 });
  const titanium = new THREE.MeshPhysicalMaterial({ color: '#45464b', metalness: 1, roughness: 0.3, roughnessMap: grain, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.7 });
  const hinge = new THREE.MeshStandardMaterial({ color: '#0e0e10', metalness: 0.7, roughness: 0.45 });
  const port = new THREE.MeshStandardMaterial({ color: '#030304', metalness: 0.2, roughness: 0.9 });
  const logoDot = new THREE.MeshStandardMaterial({ color: '#5b7cff', emissive: '#3d5cff', emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.3 });

  // Speaker grilles: a fine grid of holes, drawn once.
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 512;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#26272b'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#050506';
  for (let y = 6; y < cv.height; y += 8) for (let x = 6 + ((y / 8) % 2) * 4; x < cv.width - 3; x += 8) { g.beginPath(); g.arc(x, y, 1.9, 0, Math.PI * 2); g.fill(); }
  const grilleTex = new THREE.CanvasTexture(cv);
  grilleTex.colorSpace = THREE.SRGBColorSpace;
  grilleTex.anisotropy = 8;
  const grille = new THREE.MeshStandardMaterial({ map: grilleTex, metalness: 0.8, roughness: 0.4, envMapIntensity: 1.3 });

  const shadow = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0.85)'], [0.5, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, toneMapped: false });
  // Light from the display falling on the deck.
  const glow = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,0.5)'], [0.6, 'rgba(255,255,255,0.12)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });


  // Thumb scoop at the front edge.
  const scoop = new THREE.Shape();
  scoop.absellipse(0, 0, 0.26, 0.045, 0, Math.PI, true);

  // Every keycap as one instanced mesh: real 3D keys, a single draw call per laptop.
  const keyMatrices: THREE.Matrix4[] = [];
  const rowsDepth = KEY_ROWS.reduce((a, r) => a + r.h * KEY_U, 0);

  // Backlit legends: each key's top samples a keyboard-wide legend texture by its keyboard position.
  const legend = legendTexture(rowsDepth);
  keycap.onBeforeCompile = shader => {
    shader.uniforms.uLegend = { value: legend };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vKb;\nvarying float vTop;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 kbPos = instanceMatrix * vec4(position, 1.0);
        vKb = vec2(kbPos.x / ${KB_W.toFixed(4)} + 0.5, 0.5 - kbPos.z / ${rowsDepth.toFixed(4)});
        vTop = smoothstep(0.85, 0.98, normal.y);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uLegend;\nvarying vec2 vKb;\nvarying float vTop;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float legendMask = texture2D(uLegend, vKb).r * vTop;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78), legendMask * 0.8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.86, 0.9, 1.0) * legendMask * 0.32;`);
  };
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
    shell, chamfer, well, keycap, glassBlack, trackpad, padEdge, titanium, hinge, grille, shadow, glow, keyMatrices, rowsDepth, port, logoDot,
    portC: new RoundedBoxGeometry(0.004, 0.022, 0.06, 2, 0.0015),
    portMag: new RoundedBoxGeometry(0.004, 0.018, 0.1, 2, 0.0015),
    portHdmi: new RoundedBoxGeometry(0.004, 0.026, 0.1, 2, 0.002),
    portSd: new RoundedBoxGeometry(0.004, 0.01, 0.15, 2, 0.001),
    logoRing: new THREE.RingGeometry(0.125, 0.155, 64),
    logoCore: new THREE.CircleGeometry(0.055, 48),
    base: new RoundedBoxGeometry(LAPTOP_W, BASE_T, LAPTOP_D, 10, 0.045),
    // A slightly smaller deck plate over a polished plate leaves a thin bright chamfer all round.
    chamferPlate: new RoundedBoxGeometry(LAPTOP_W - 0.006, 0.004, LAPTOP_D - 0.006, 6, 0.0018),
    deck: new RoundedBoxGeometry(LAPTOP_W - 0.034, 0.004, LAPTOP_D - 0.034, 6, 0.0018),
    wellGeo: new RoundedBoxGeometry(KB_W + 0.05, 0.004, rowsDepth + 0.05, 4, 0.0018),
    key: new RoundedBoxGeometry(KEY_CAP, 0.018, KEY_CAP, 3, 0.012),
    pad: new RoundedBoxGeometry(PAD_W, 0.003, PAD_D, 8, 0.0014),
    padRim: new RoundedBoxGeometry(PAD_W + 0.012, 0.0028, PAD_D + 0.012, 8, 0.0013),
    lid: new RoundedBoxGeometry(LAPTOP_W, LID_H, LID_T, 10, 0.016),
    lidChamfer: new RoundedBoxGeometry(LAPTOP_W - 0.004, LID_H - 0.004, 0.003, 6, 0.0014),
    glassFront: new RoundedBoxGeometry(LAPTOP_W - 0.03, LID_H - 0.03, 0.003, 6, 0.0014),
    hingeBar: new THREE.CylinderGeometry(0.03, 0.03, LAPTOP_W - 0.72, 32),
    phone: new RoundedBoxGeometry(PHONE_W, PHONE_H, PHONE_T, 10, 0.042),
    phoneGlass: new RoundedBoxGeometry(PHONE_W - 0.025, PHONE_H - 0.025, 0.006, 8, 0.003),
    button: new RoundedBoxGeometry(0.02, 0.2, 0.03, 3, 0.008),
    scoop: new THREE.ShapeGeometry(scoop, 24),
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
  uniform float uCutout; // 1 = laptop notch with camera, 2 = phone camera island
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

    // Notch / camera island, drawn in the screen itself so it can never be hidden by depth sorting.
    if (uCutout > 0.5) {
      float top = uSize.y * 0.5;
      float cut; vec2 cam;
      if (uCutout < 1.5) { cut = roundBox(p - vec2(0.0, top), vec2(0.17, 0.062), 0.03); cam = vec2(0.0, top - 0.03); }
      else { cut = roundBox(p - vec2(0.0, top - 0.075), vec2(0.095, 0.031), 0.031); cam = vec2(0.05, top - 0.075); }
      float inCut = 1.0 - smoothstep(-0.0015, 0.0015, cut);
      col = mix(col, vec3(0.008), inCut);
      float lensR = uCutout < 1.5 ? 0.011 : 0.016;
      float lens = 1.0 - smoothstep(lensR - 0.002, lensR, length(p - cam));
      col = mix(col, vec3(0.05, 0.07, 0.14) + 0.25 * (1.0 - smoothstep(0.0, lensR * 0.5, length(p - cam - vec2(-0.003, 0.003)))), lens * inCut);
    }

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

/**
 * GPU uploads, one texture at a time once the page has been revealed. Uploading every screen at once
 * blocked the boot; uploading on first sight caused a hitch mid-scroll. Spread out, neither happens.
 */
const uploads: { gl: THREE.WebGLRenderer; t: THREE.Texture }[] = [];
let pumping = false;
function queueUpload(gl: THREE.WebGLRenderer, t: THREE.Texture) {
  uploads.push({ gl, t });
  if (pumping) return;
  pumping = true;
  const step = () => {
    if (!scene.revealed) { setTimeout(step, 150); return; }
    const job = uploads.shift();
    if (!job) { pumping = false; return; }
    job.gl.initTexture(job.t);
    setTimeout(step, 60);
  };
  setTimeout(step, 0);
}

function useScreen(urls: string[], index: number, size: [number, number], radius: number, scroll: { current: number }, cutout: 0 | 1 | 2) {
  const textures = useTextures(urls.map(tex));
  // Upload to the GPU in the background, before the device first scrolls into view.
  const gl = useThree(s => s.gl);
  useEffect(() => { textures.forEach(t => queueUpload(gl, t)); }, [gl, textures]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: screenFragment,
    uniforms: {
      uA: { value: textures[0] }, uB: { value: textures[0] }, uMix: { value: 1 }, uOn: { value: 0 }, uScroll: { value: 0 },
      uFracA: { value: visibleFraction(textures[0], size) }, uFracB: { value: visibleFraction(textures[0], size) },
      uSize: { value: new THREE.Vector2(...size) }, uRadius: { value: radius }, uCutout: { value: cutout },
    },
    // Opaque: rounded corners are discarded in the shader, and a polygon offset keeps the screen
    // in front of the black glass under it, so it can never z-fight (flicker).
    transparent: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  }), [textures, size, radius, cutout]);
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

export function Laptop({ screens, index = 0, open, power, scroll }: { screens: string[]; index?: number; open: { current: number }; power: { current: number }; scroll: { current: number } }) {
  const lid = useRef<THREE.Group>(null);
  const glow = useMemo(() => shared.glow.clone(), []);
  const mat = useScreen(screens, index, [SCREEN_W, SCREEN_H], 0.045, scroll, 1);
  useFrame(() => {
    if (lid.current) lid.current.rotation.x = THREE.MathUtils.lerp(Math.PI / 2 - 0.02, -0.28, open.current);
    mat.uniforms.uOn.value = power.current;
    glow.opacity = power.current * 0.16;
  });
  const top = BASE_T;
  const screenY = BEZEL_BOTTOM + SCREEN_H / 2;
  return <group>
    {/* base: anodised shell, polished chamfer, deck */}
    <mesh geometry={shared.base} material={shared.shell} position={[0, BASE_T / 2, 0]} />
    <mesh geometry={shared.chamferPlate} material={shared.chamfer} position={[0, top - 0.0015, 0]} />
    <mesh geometry={shared.deck} material={shared.shell} position={[0, top, 0]} />
    <mesh geometry={shared.scoop} material={shared.well} rotation={[-Math.PI / 2, 0, 0]} position={[0, top + 0.0025, LAPTOP_D / 2 - 0.017]} />
    {/* keyboard: black surround with 3D keycaps */}
    <mesh geometry={shared.wellGeo} material={shared.well} position={[0, top + 0.0012, KB_Z]} />
    <group position={[0, top + 0.009, KB_Z]}><Keys /></group>
    {/* speaker grilles either side of the keyboard */}
    {[-1, 1].map(s => <mesh key={s} geometry={shared.plane} material={shared.grille} rotation={[-Math.PI / 2, 0, 0]} position={[s * (KB_W / 2 + 0.2), top + 0.0026, KB_Z]} scale={[0.15, shared.rowsDepth + 0.02, 1]} />)}
    {/* flush glass trackpad */}
    <mesh geometry={shared.padRim} material={shared.padEdge} position={[0, top + 0.0012, PAD_Z]} />
    <mesh geometry={shared.pad} material={shared.trackpad} position={[0, top + 0.0016, PAD_Z]} />
    {/* screen light on the deck */}
    <mesh geometry={shared.plane} material={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, top + 0.004, HINGE_Z + 0.55]} scale={[3.6, 1.3, 1]} />
    {/* ports: MagSafe, two USB-C and a headphone jack on the left; HDMI, USB-C and SD on the right */}
    <mesh geometry={shared.portMag} material={shared.port} position={[-LAPTOP_W / 2, BASE_T * 0.5, -0.62]} />
    <mesh geometry={shared.portC} material={shared.port} position={[-LAPTOP_W / 2, BASE_T * 0.5, -0.42]} />
    <mesh geometry={shared.portC} material={shared.port} position={[-LAPTOP_W / 2, BASE_T * 0.5, -0.3]} />
    <mesh geometry={shared.portC} material={shared.port} position={[-LAPTOP_W / 2, BASE_T * 0.5, 0.62]} scale={[1, 0.8, 0.35]} />
    <mesh geometry={shared.portHdmi} material={shared.port} position={[LAPTOP_W / 2, BASE_T * 0.5, -0.5]} />
    <mesh geometry={shared.portC} material={shared.port} position={[LAPTOP_W / 2, BASE_T * 0.5, -0.32]} />
    <mesh geometry={shared.portSd} material={shared.port} position={[LAPTOP_W / 2, BASE_T * 0.5, 0.45]} />
    {/* hinge */}
    <mesh geometry={shared.hingeBar} material={shared.hinge} rotation={[0, 0, Math.PI / 2]} position={[0, top - 0.008, HINGE_Z - 0.005]} />
    {/* lid: shell, chamfer, edge-to-edge black glass, display, notch */}
    <group ref={lid} position={[0, top, HINGE_Z]}>
      <mesh geometry={shared.lid} material={shared.shell} position={[0, LID_H / 2, -LID_T / 2]} />
      <mesh geometry={shared.lidChamfer} material={shared.chamfer} position={[0, LID_H / 2, 0.0008]} />
      <mesh geometry={shared.glassFront} material={shared.glassBlack} position={[0, LID_H / 2, 0.0024]} />
      <mesh geometry={shared.plane} material={mat} position={[0, screenY, 0.006]} scale={[SCREEN_W, SCREEN_H, 1]} />
      {/* polished logo on the back of the lid */}
      <group position={[0, LID_H / 2, -LID_T - 0.0012]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={shared.logoRing} material={shared.chamfer} />
        <mesh geometry={shared.logoCore} material={shared.logoDot} />
      </group>
    </group>
    <mesh geometry={shared.plane} material={shared.shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.05]} scale={[5.2, 3.6, 1]} />
  </group>;
}

export function Phone({ screens, index = 0, power, scroll }: { screens: string[]; index?: number; power: { current: number }; scroll: { current: number } }) {
  const mat = useScreen(screens, index, [PHONE_SCREEN_W, PHONE_SCREEN_H], 0.12, scroll, 2);
  useFrame(() => { mat.uniforms.uOn.value = power.current; });
  return <group>
    <group position={[0, PHONE_H / 2, 0]}>
      <mesh geometry={shared.phone} material={shared.titanium} />
      <mesh geometry={shared.phoneGlass} material={shared.glassBlack} position={[0, 0, PHONE_T / 2]} />
      <mesh geometry={shared.plane} material={mat} position={[0, 0, PHONE_T / 2 + 0.005]} scale={[PHONE_SCREEN_W, PHONE_SCREEN_H, 1]} />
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
