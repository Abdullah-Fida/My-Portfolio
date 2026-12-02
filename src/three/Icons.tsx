import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';

export type IconKind = 'bag' | 'browser' | 'spark' | 'search' | 'blocks' | 'plane' | 'loop' | 'bolt' | 'chat' | 'globe' | 'gear' | 'code' | 'chart' | 'cart';

/* Three finishes: glossy blue glass, pearl white and satin chrome (no iridescence/sheen: costly on laptop GPUs). */
const mats = (() => {
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#3557ff', metalness: 0.05, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04,
    transparent: true, opacity: 0.94, envMapIntensity: 1.8,
  });
  const pearl = new THREE.MeshPhysicalMaterial({
    color: '#fbf8f2', metalness: 0, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08,
    envMapIntensity: 1.3,
  });
  const lens = new THREE.MeshPhysicalMaterial({
    color: '#9fb2ff', metalness: 0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55, envMapIntensity: 1.8,
  });
  // Satin chrome: mirror chrome would only reflect the dark room, so this one keeps a bright body colour.
  const chrome = new THREE.MeshPhysicalMaterial({ color: '#f2f4f9', metalness: 0.55, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 2.4 });
  return { glass, pearl, lens, chrome };
})();

function starShape(outer = 1, inner = 0.26) {
  const s = new THREE.Shape();
  const pts = [[0, outer], [outer, 0], [0, -outer], [-outer, 0]];
  s.moveTo(0, outer);
  pts.forEach((_, i) => {
    const [nx, ny] = pts[(i + 1) % 4];
    // Curve through a point pulled toward the centre for soft, concave sides.
    const mid = [(pts[i][0] + nx) * inner, (pts[i][1] + ny) * inner];
    s.quadraticCurveTo(mid[0], mid[1], nx, ny);
  });
  return s;
}

function boltShape() {
  const s = new THREE.Shape();
  s.moveTo(0.18, 1); s.lineTo(-0.52, -0.08); s.lineTo(-0.04, -0.08); s.lineTo(-0.2, -1); s.lineTo(0.54, 0.12); s.lineTo(0.06, 0.12); s.closePath();
  return s;
}

function gearShape(teeth = 9, outer = 0.78, inner = 0.6, hole = 0.26) {
  const s = new THREE.Shape();
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = (i % 4 < 2) ? outer : inner;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  const h = new THREE.Path();
  h.absarc(0, 0, hole, 0, Math.PI * 2, true);
  s.holes.push(h);
  return s;
}

function chatShape() {
  const s = new THREE.Shape();
  const w = 0.95, h = 0.68, r = 0.3;
  s.moveTo(-w + r, h); s.lineTo(w - r, h); s.quadraticCurveTo(w, h, w, h - r); s.lineTo(w, -h + r); s.quadraticCurveTo(w, -h, w - r, -h);
  s.lineTo(-0.2, -h); s.lineTo(-0.62, -1.05); s.lineTo(-0.5, -h); s.lineTo(-w + r, -h); s.quadraticCurveTo(-w, -h, -w, -h + r);
  s.lineTo(-w, h - r); s.quadraticCurveTo(-w, h, -w + r, h);
  return s;
}

function planeShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 1); s.lineTo(-0.78, -0.62); s.lineTo(0, -0.28); s.lineTo(0.78, -0.62); s.closePath();
  return s;
}

const extrude = (shape: THREE.Shape, depth: number, bevel = 0.06) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 24 });
  g.center();
  return g;
};

/** Capsule bar used to draw "<", "/" and ">". */
function Bar({ x, y, rot, len = 0.34 }: { x: number; y: number; rot: number; len?: number }) {
  return <mesh material={mats.glass} position={[x, y, 0.16]} rotation={[0, 0, rot]}>
    <capsuleGeometry args={[0.055, len, 8, 16]} />
  </mesh>;
}

/** Every icon geometry, built once on first use and shared by all icons. */
let cache: ReturnType<typeof build> | null = null;
function build() {
  return {
    bagBody: new RoundedBoxGeometry(1.45, 1.3, 0.5, 5, 0.16),
    browser: new RoundedBoxGeometry(1.9, 1.36, 0.24, 5, 0.15),
    cube: new RoundedBoxGeometry(0.66, 0.66, 0.66, 5, 0.14),
    star: extrude(starShape(), 0.2, 0.07),
    smallStar: extrude(starShape(0.45, 0.24), 0.1, 0.04),
    plane: extrude(planeShape(), 0.06, 0.035),
    bolt: extrude(boltShape(), 0.22, 0.06),
    gear: extrude(gearShape(), 0.26, 0.05),
    chat: extrude(chatShape(), 0.26, 0.08),
    bar: new RoundedBoxGeometry(0.32, 1, 0.32, 4, 0.08),
    cartBody: new RoundedBoxGeometry(1.3, 0.78, 0.7, 4, 0.12),
  };
}
const geometries = () => (cache ??= build());

export function Icon({ kind }: { kind: IconKind }) {
  const g = geometries();

  switch (kind) {
    case 'bag': return <group>
      <mesh geometry={g.bagBody} material={mats.glass} position={[0, -0.1, 0]} />
      <mesh material={mats.pearl} position={[0, 0.52, 0]}><torusGeometry args={[0.36, 0.075, 20, 48, Math.PI]} /></mesh>
      <mesh material={mats.pearl} position={[0, -0.02, 0.26]} scale={[1, 1, 0.5]}><sphereGeometry args={[0.11, 24, 24]} /></mesh>
    </group>;
    case 'browser': return <group>
      <mesh geometry={g.browser} material={mats.pearl} />
      {[0, 1, 2].map(i => <mesh key={i} material={i === 0 ? mats.glass : mats.pearl} position={[-0.72 + i * 0.16, 0.48, 0.13]}><sphereGeometry args={[0.055, 16, 16]} /></mesh>)}
      <Bar x={-0.42} y={0.08} rot={-0.8} /><Bar x={-0.42} y={-0.2} rot={0.8} />
      <Bar x={0} y={-0.06} rot={-0.38} len={0.62} />
      <Bar x={0.42} y={0.08} rot={0.8} /><Bar x={0.42} y={-0.2} rot={-0.8} />
    </group>;
    case 'spark': return <group>
      <mesh geometry={g.star} material={mats.glass} />
      <mesh geometry={g.smallStar} material={mats.pearl} position={[0.78, 0.72, 0.15]} />
      <mesh geometry={g.smallStar} material={mats.pearl} position={[-0.8, -0.65, 0.1]} scale={0.6} />
    </group>;
    case 'search': return <group rotation={[0, 0, 0.15]}>
      <mesh material={mats.pearl} position={[-0.12, 0.14, 0]}><torusGeometry args={[0.5, 0.13, 24, 64]} /></mesh>
      <mesh material={mats.lens} position={[-0.12, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.42, 0.42, 0.06, 48]} /></mesh>
      <mesh material={mats.glass} position={[0.42, -0.42, 0]} rotation={[0, 0, Math.PI / 4]}><capsuleGeometry args={[0.11, 0.5, 8, 20]} /></mesh>
    </group>;
    case 'blocks': return <group>
      <mesh geometry={g.cube} material={mats.glass} position={[-0.36, -0.34, 0]} />
      <mesh geometry={g.cube} material={mats.pearl} position={[0.36, -0.34, 0]} />
      <mesh geometry={g.cube} material={mats.glass} position={[0, 0.36, 0]} rotation={[0, 0.5, 0]} />
    </group>;
    case 'plane': return <group rotation={[-0.55, 0.3, -0.35]}>
      <mesh geometry={g.plane} material={mats.glass} />
      <mesh geometry={g.plane} material={mats.pearl} position={[0, -0.05, -0.1]} scale={[0.55, 0.92, 1]} />
    </group>;
    case 'bolt': return <group>
      <mesh geometry={g.bolt} material={mats.chrome} />
      <mesh geometry={g.smallStar} material={mats.glass} position={[0.7, 0.62, 0.1]} scale={0.7} />
    </group>;
    case 'chat': return <group>
      <mesh geometry={g.chat} material={mats.glass} />
      {[-0.4, 0, 0.4].map(x => <mesh key={x} material={mats.pearl} position={[x, 0.02, 0.24]}><sphereGeometry args={[0.11, 24, 24]} /></mesh>)}
    </group>;
    case 'globe': return <group rotation={[0.35, 0, 0.25]}>
      <mesh material={mats.glass}><sphereGeometry args={[0.62, 48, 48]} /></mesh>
      <mesh material={mats.chrome} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.9, 0.045, 16, 96]} /></mesh>
      <mesh material={mats.pearl} rotation={[0, 0, 0]}><torusGeometry args={[0.64, 0.025, 12, 80]} /></mesh>
      <mesh material={mats.pearl} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.64, 0.025, 12, 80]} /></mesh>
      <mesh material={mats.pearl} position={[0.9, 0, 0]}><sphereGeometry args={[0.09, 20, 20]} /></mesh>
    </group>;
    case 'gear': return <group>
      <mesh geometry={g.gear} material={mats.chrome} />
      <mesh geometry={g.gear} material={mats.glass} position={[0.78, -0.62, -0.12]} scale={0.55} />
    </group>;
    case 'code': return <group>
      <Bar x={-0.5} y={0.17} rot={-0.8} len={0.5} /><Bar x={-0.5} y={-0.17} rot={0.8} len={0.5} />
      <mesh material={mats.chrome} position={[0, 0, 0.16]} rotation={[0, 0, -0.38]}><capsuleGeometry args={[0.075, 0.95, 8, 20]} /></mesh>
      <Bar x={0.5} y={0.17} rot={0.8} len={0.5} /><Bar x={0.5} y={-0.17} rot={-0.8} len={0.5} />
    </group>;
    case 'chart': return <group>
      {[0.45, 0.8, 1.2].map((h, i) => <mesh key={i} geometry={g.bar} material={i === 2 ? mats.glass : mats.pearl} position={[-0.42 + i * 0.42, -0.6 + h / 2, 0]} scale={[1, h, 1]} />)}
      <mesh material={mats.chrome} position={[0.02, 0.38, 0.3]} rotation={[0, 0, 0.62]}><capsuleGeometry args={[0.05, 1.05, 8, 16]} /></mesh>
      <mesh material={mats.chrome} position={[0.5, 0.72, 0.3]} rotation={[0, 0, -0.95]}><coneGeometry args={[0.12, 0.22, 24]} /></mesh>
    </group>;
    case 'cart': return <group>
      <mesh geometry={g.cartBody} material={mats.glass} position={[0.05, 0.05, 0]} />
      <mesh material={mats.chrome} position={[-0.75, 0.45, 0]} rotation={[0, 0, -0.5]}><capsuleGeometry args={[0.05, 0.5, 8, 16]} /></mesh>
      {[-0.38, 0.45].map(x => <mesh key={x} material={mats.chrome} position={[x, -0.55, 0.22]}><sphereGeometry args={[0.13, 24, 24]} /></mesh>)}
      <mesh material={mats.pearl} position={[0.05, 0.47, 0]} scale={[1, 0.25, 1]}><boxGeometry args={[1.1, 0.1, 0.55]} /></mesh>
    </group>;
    case 'loop': return <group>
      <mesh material={mats.glass} rotation={[0, 0, 0.4]}><torusGeometry args={[0.56, 0.14, 24, 80, Math.PI * 1.55]} /></mesh>
      <mesh material={mats.pearl} position={[0.28, -0.52, 0]} rotation={[0, 0, -2.2]}><coneGeometry args={[0.24, 0.4, 32]} /></mesh>
    </group>;
  }
}
