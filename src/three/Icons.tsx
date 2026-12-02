import { useMemo } from 'react';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';

export type IconKind = 'bag' | 'browser' | 'spark' | 'search' | 'blocks' | 'plane' | 'loop';

/* Two finishes: blue glass with a hint of iridescence, and glossy pearl white. */
const mats = (() => {
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#3557ff', metalness: 0.05, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04,
    iridescence: 0.55, iridescenceIOR: 1.35, transparent: true, opacity: 0.94, envMapIntensity: 1.7,
  });
  const pearl = new THREE.MeshPhysicalMaterial({
    color: '#fbf8f2', metalness: 0, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08,
    sheen: 1, sheenColor: new THREE.Color('#ffffff'), envMapIntensity: 1.3,
  });
  const lens = new THREE.MeshPhysicalMaterial({
    color: '#9fb2ff', metalness: 0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55, iridescence: 0.8, envMapIntensity: 1.8,
  });
  return { glass, pearl, lens };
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

export function Icon({ kind }: { kind: IconKind }) {
  const g = useMemo(() => ({
    bagBody: new RoundedBoxGeometry(1.45, 1.3, 0.5, 5, 0.16),
    browser: new RoundedBoxGeometry(1.9, 1.36, 0.24, 5, 0.15),
    cube: new RoundedBoxGeometry(0.66, 0.66, 0.66, 5, 0.14),
    star: extrude(starShape(), 0.2, 0.07),
    smallStar: extrude(starShape(0.45, 0.24), 0.1, 0.04),
    plane: extrude(planeShape(), 0.06, 0.035),
  }), []);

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
    case 'loop': return <group>
      <mesh material={mats.glass} rotation={[0, 0, 0.4]}><torusGeometry args={[0.56, 0.14, 24, 80, Math.PI * 1.55]} /></mesh>
      <mesh material={mats.pearl} position={[0.28, -0.52, 0]} rotation={[0, 0, -2.2]}><coneGeometry args={[0.24, 0.4, 32]} /></mesh>
    </group>;
  }
}
