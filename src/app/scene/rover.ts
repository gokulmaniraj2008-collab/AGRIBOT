import * as THREE from "three";
import { BuildContext, alongX, alongZ, box, canvasTexture, mergeAll, mk, phys, placed, std } from "./utils";
import { PROBE_REST_Y } from "./coordinates";
import { roverLogoTexture } from "./textures";

type BG = THREE.BufferGeometry;

export const WHEEL_RADIUS = 0.255;
export const PROBE_X = 1.0;
export const PROBE_Z = -0.85;
/** Camera lens centre in rover space; the rover-POV camera sits just in front of it. */
export const CAMERA_LENS = new THREE.Vector3(0, 1.55, -0.14);

export interface Rover {
  group: THREE.Group;
  wheels: THREE.Object3D[]; // spin about local X
  probes: THREE.Object3D[]; // slide along local Y
}

function solarTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 256, 384, (g, w, h) => {
    g.fillStyle = "#10213d";
    g.fillRect(0, 0, w, h);
    const cols = 4, rows = 6, gap = 5;
    const cw = (w - gap * (cols + 1)) / cols, ch = (h - gap * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = gap + c * (cw + gap), y = gap + r * (ch + gap);
      const grad = g.createLinearGradient(x, y, x + cw, y + ch);
      grad.addColorStop(0, "#27508f");
      grad.addColorStop(1, "#173a70");
      g.fillStyle = grad;
      g.fillRect(x, y, cw, ch);
      g.strokeStyle = "rgba(190,210,240,0.5)";
      g.lineWidth = 1.2;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.moveTo(x + (cw * k) / 4, y);
        g.lineTo(x + (cw * k) / 4, y + ch);
        g.stroke();
      }
    }
  });
}

function buildWheel(side: 1 | -1, materials: { rubber: THREE.Material; rim: THREE.Material; steel: THREE.Material }) {
  const wheel = new THREE.Group();
  const profile = [
    [0.135, -0.085], [0.2, -0.09], [0.238, -0.075], [0.25, -0.045], [0.25, 0.045], [0.238, 0.075], [0.2, 0.09], [0.135, 0.085]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const tire = new THREE.LatheGeometry(profile, 44);
  tire.rotateZ(Math.PI / 2);
  wheel.add(mk(tire, materials.rubber));

  // herringbone lugs
  const lugs: BG[] = [];
  const lugCount = 15;
  for (let n = 0; n < lugCount; n++) {
    const a = (n / lugCount) * Math.PI * 2;
    const R = 0.254;
    for (const s of [-1, 1]) {
      lugs.push(placed(new THREE.BoxGeometry(0.075, 0.032, 0.05), [s * 0.04, Math.sin(a) * R, Math.cos(a) * R], [Math.PI / 2 - a, -s * 0.6, 0]));
    }
  }
  wheel.add(mk(mergeAll(lugs), materials.rubber));

  // rim: barrel, outer face, spokes, hub cap, nuts
  const rim: BG[] = [];
  rim.push(alongX(new THREE.CylinderGeometry(0.15, 0.15, 0.13, 32)));
  const face = alongX(new THREE.CylinderGeometry(0.14, 0.14, 0.012, 32));
  face.translate(side * 0.07, 0, 0);
  rim.push(face);
  for (let k = 0; k < 5; k++) {
    const spoke = new THREE.BoxGeometry(0.014, 0.115, 0.03);
    spoke.translate(side * 0.082, 0.075, 0);
    spoke.rotateX((k / 5) * Math.PI * 2);
    rim.push(spoke);
  }
  const hubCap = alongX(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 20));
  hubCap.translate(side * 0.092, 0, 0);
  rim.push(hubCap);
  wheel.add(mk(mergeAll(rim), materials.rim));
  const nuts: BG[] = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const nut = alongX(new THREE.CylinderGeometry(0.0125, 0.0125, 0.02, 6));
    nut.translate(side * 0.1, Math.sin(a) * 0.085, Math.cos(a) * 0.085);
    nuts.push(nut);
  }
  wheel.add(mk(mergeAll(nuts), materials.steel));
  return wheel;
}

export function buildRover(ctx: BuildContext): Rover {
  const group = new THREE.Group();

  const hullPaint = phys("#e6a23c", 0.38, 0.1, { clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const plastic = std("#2b3235", 0.6, 0.25);
  const steel = std("#b8c1c3", 0.32, 0.9);
  const aluminium = std("#8e999c", 0.42, 0.8);
  const rubber = std("#1b1f21", 0.95);
  const rim = std("#7d878a", 0.4, 0.8);

  // Wheels
  const wheels: THREE.Object3D[] = [];
  const axleGeoms: BG[] = [];
  for (const z of [-0.38, 0.38]) {
    const axle = alongX(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 12));
    axle.translate(0, WHEEL_RADIUS, z);
    axleGeoms.push(axle);
    for (const x of [-0.5, 0.5]) {
      const wheel = buildWheel(x > 0 ? 1 : -1, { rubber, rim, steel });
      wheel.position.set(x, WHEEL_RADIUS, z);
      group.add(wheel);
      wheels.push(wheel);
    }
  }
  group.add(mk(mergeAll(axleGeoms), plastic));

  // Mud guards
  const fenderMaterial = new THREE.MeshStandardMaterial({ color: "#e6a23c", roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
  for (const x of [-0.5, 0.5]) for (const z of [-0.38, 0.38]) {
    const fender = new THREE.Mesh(alongX(new THREE.CylinderGeometry(0.29, 0.29, 0.2, 28, 1, true, 0, Math.PI)), fenderMaterial);
    fender.position.set(x, WHEEL_RADIUS, z);
    fender.castShadow = true;
    group.add(fender);
  }

  // Chassis and hull
  group.add(mk(box(0.7, 0.09, 1.1, 0.02), plastic, [0, 0.31, 0]));
  group.add(mk(box(0.74, 0.3, 0.98, 0.07, 4), hullPaint, [0, 0.51, 0]));
  group.add(mk(box(0.78, 0.04, 1.02, 0.015), plastic, [0, 0.37, 0]));
  group.add(mk(box(0.66, 0.025, 0.86, 0.01), plastic, [0, 0.67, 0]));
  const panel = new THREE.Mesh(box(0.58, 0.018, 0.74, 0.004), [
    std("#aab3b6", 0.4, 0.7), std("#aab3b6", 0.4, 0.7), phys("#ffffff", 0.22, 0.2, { map: solarTexture(ctx), clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    std("#aab3b6", 0.4, 0.7), std("#aab3b6", 0.4, 0.7), std("#aab3b6", 0.4, 0.7)
  ]);
  panel.position.set(0, 0.7, 0.04);
  panel.castShadow = true;
  group.add(panel);

  // Side decals
  const logoMaterial = new THREE.MeshStandardMaterial({ map: roverLogoTexture(ctx), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const s of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.175), logoMaterial);
    decal.position.set(s * 0.3715, 0.52, 0);
    decal.rotation.y = s * (Math.PI / 2);
    group.add(decal);
  }

  // Front face: sensor pods, headlamps, bumper, charging port
  const frontZ = -0.49;
  for (const x of [-0.11, 0.11]) {
    group.add(mk(alongZ(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20)), plastic, [x, 0.46, frontZ - 0.012]));
    group.add(mk(alongZ(new THREE.TorusGeometry(0.03, 0.006, 8, 20).rotateY(0)), steel, [x, 0.46, frontZ - 0.026], { cast: false }));
  }
  const lampHousing = std("#262e32", 0.5, 0.4);
  const headlamp = new THREE.MeshStandardMaterial({ color: "#fff1bd", emissive: "#ffd66a", emissiveIntensity: 0.9, roughness: 0.2 });
  const tailLamp = new THREE.MeshStandardMaterial({ color: "#e45c43", emissive: "#8e241b", emissiveIntensity: 0.6, roughness: 0.3 });
  for (const x of [-0.27, 0.27]) {
    group.add(mk(box(0.15, 0.09, 0.06, 0.02), lampHousing, [x, 0.56, frontZ - 0.01]));
    const lens = mk(new THREE.SphereGeometry(0.042, 16, 10), headlamp, [x, 0.56, frontZ - 0.04], { cast: false });
    lens.scale.set(1.35, 0.85, 0.45);
    group.add(lens);
    group.add(mk(box(0.12, 0.05, 0.03, 0.01), tailLamp, [x, 0.52, 0.5], { cast: false }));
  }
  group.add(mk(box(0.88, 0.09, 0.1, 0.03), plastic, [0, 0.34, -0.575]));
  group.add(mk(box(0.1, 0.07, 0.02, 0.006), steel, [0, 0.34, -0.63], { cast: false }));
  for (const x of [-0.02, 0.02]) group.add(mk(alongZ(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8)), steel, [x, 0.34, -0.645], { cast: false }));

  // Rear deck: GPS puck, beacon, whip antenna with safety flag
  group.add(mk(new THREE.CylinderGeometry(0.055, 0.06, 0.03, 24), plastic, [0.2, 0.735, 0.3]));
  group.add(mk(new THREE.SphereGeometry(0.045, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std("#e8ebe6", 0.4), [0.2, 0.75, 0.3]));
  group.add(mk(new THREE.CylinderGeometry(0.03, 0.035, 0.03, 16), plastic, [-0.2, 0.735, 0.3]));
  group.add(mk(new THREE.SphereGeometry(0.034, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#f0a020", emissive: "#d27a08", emissiveIntensity: 0.9, roughness: 0.25 }), [-0.2, 0.75, 0.3], { cast: false }));
  group.add(mk(new THREE.CylinderGeometry(0.004, 0.006, 0.95, 6), rubber, [0.31, 1.18, 0.42]));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12, 6, 1), new THREE.MeshStandardMaterial({ color: "#ff6a1a", side: THREE.DoubleSide, roughness: 0.7 }));
  const flagPosition = flag.geometry.attributes.position;
  for (let i = 0; i < flagPosition.count; i++) flagPosition.setZ(i, Math.sin(flagPosition.getX(i) * 22) * 0.012);
  flag.geometry.computeVertexNormals();
  flag.position.set(0.41, 1.57, 0.42);
  flag.castShadow = true;
  group.add(flag);

  // Camera mast + weatherproof camera
  group.add(mk(new THREE.CylinderGeometry(0.022, 0.026, 0.84, 14), aluminium, [0, 1.09, 0.18]));
  group.add(mk(box(0.12, 0.04, 0.12, 0.01), plastic, [0, 0.68, 0.18]));
  group.add(mk(box(0.045, 0.05, 0.22, 0.01), plastic, [0, 1.5, 0.1]));
  group.add(mk(box(0.26, 0.17, 0.2, 0.03, 3), plastic, [0, 1.55, 0.02]));
  group.add(mk(box(0.29, 0.012, 0.25, 0.004), std("#e6a23c", 0.5, 0.1), [0, 1.645, 0.0]));
  group.add(mk(alongZ(new THREE.CylinderGeometry(0.052, 0.058, 0.07, 24)), std("#12161a", 0.35, 0.6), [0, 1.55, -0.115]));
  group.add(mk(alongZ(new THREE.CylinderGeometry(0.044, 0.044, 0.01, 24)), phys("#0a1a28", 0.05, 0.3, { clearcoat: 1, clearcoatRoughness: 0.05 }), [0, 1.55, -0.155], { cast: false }));
  group.add(mk(alongZ(new THREE.TorusGeometry(0.052, 0.005, 8, 24)), steel, [0, 1.55, -0.15], { cast: false }));
  const irLeds = new THREE.MeshStandardMaterial({ color: "#7a1010", emissive: "#d03020", emissiveIntensity: 0.8 });
  for (const a of [0, 1, 2, 3, 4, 5]) {
    const ang = (a / 6) * Math.PI * 2;
    group.add(mk(new THREE.SphereGeometry(0.006, 8, 6), irLeds, [Math.cos(ang) * 0.075, 1.55 + Math.sin(ang) * 0.055, -0.1], { cast: false }));
  }

  // Sensor boom with braces
  group.add(mk(box(2.04, 0.045, 0.045, 0.008), aluminium, [0, 0.45, -0.56]));
  const braces: BG[] = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * 0.3, 0.42, -0.49);
    const b = new THREE.Vector3(s * 0.72, 0.45, -0.56);
    const dir = new THREE.Vector3().subVectors(b, a);
    const g = new THREE.CylinderGeometry(0.011, 0.011, dir.length(), 8);
    g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, 1, 1)));
    braces.push(g);
    braces.push(placed(new THREE.BoxGeometry(0.05, 0.05, 0.34), [s * PROBE_X, 0.45, -0.72]));
    braces.push(placed(new THREE.BoxGeometry(0.045, 0.44, 0.045), [s * PROBE_X, 0.32, PROBE_Z + 0.045]));
    braces.push(placed(new THREE.BoxGeometry(0.075, 0.025, 0.075), [s * PROBE_X, 0.545, PROBE_Z + 0.045]));
  }
  group.add(mk(mergeAll(braces), aluminium));

  // Retractable soil probes (stainless rod, sensing bands, sliding carriage)
  const probes: THREE.Object3D[] = [];
  const probeSteel = std("#c7d0d0", 0.28, 0.9);
  const brass = std("#c99a3a", 0.32, 0.9);
  for (const s of [-1, 1]) {
    const probe = new THREE.Group();
    probe.position.set(s * PROBE_X, PROBE_REST_Y, PROBE_Z);
    probe.add(mk(new THREE.CylinderGeometry(0.014, 0.012, 0.3, 14), probeSteel, [0, 0, 0]));
    probe.add(mk(new THREE.ConeGeometry(0.012, 0.04, 14), probeSteel, [0, -0.17, 0]));
    for (const y of [-0.06, 0.02]) probe.add(mk(new THREE.CylinderGeometry(0.0165, 0.0165, 0.025, 14), brass, [0, y, 0]));
    probe.add(mk(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10), probeSteel, [0, 0.33, 0]));
    probe.add(mk(box(0.07, 0.08, 0.1, 0.01), plastic, [0, 0.2, 0.022]));
    group.add(probe);
    probes.push(probe);
  }

  return { group, wheels, probes };
}
