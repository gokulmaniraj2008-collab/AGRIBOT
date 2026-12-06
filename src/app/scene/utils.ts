import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export { RoundedBoxGeometry };

export interface BuildContext {
  scene: THREE.Scene;
  textures: THREE.Texture[]; // everything here is disposed with the scene
  anisotropy: number;
}

/** Small deterministic random generator so the scene looks the same on every load. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash2 = (x: number, y: number, seed: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

/** Smooth value noise in [0,1]. `period` > 0 makes it tile (for repeating textures). */
export function valueNoise(x: number, y: number, seed = 1, period = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const wrap = (n: number) => (period > 0 ? ((n % period) + period) % period : n);
  const x0 = wrap(xi), x1 = wrap(xi + 1), y0 = wrap(yi), y1 = wrap(yi + 1);
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed), c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, seed = 1, octaves = 4, basePeriod = 0): number {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 31, basePeriod > 0 ? basePeriod * freq : 0);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function canvasTexture(
  ctx: BuildContext,
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  options: { srgb?: boolean; repeat?: boolean } = {}
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (g) draw(g, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (options.repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = ctx.anisotropy;
  ctx.textures.push(texture);
  return texture;
}

/** Clone a texture with its own tiling so one image can serve several surfaces. */
export function tiled(ctx: BuildContext, source: THREE.Texture, repeatX: number, repeatY: number): THREE.Texture {
  const copy = source.clone();
  copy.repeat.set(repeatX, repeatY);
  copy.wrapS = copy.wrapT = THREE.RepeatWrapping;
  copy.needsUpdate = true;
  ctx.textures.push(copy);
  return copy;
}

export const std = (
  color: THREE.ColorRepresentation,
  roughness = 0.6,
  metalness = 0,
  extra: THREE.MeshStandardMaterialParameters = {}
) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const phys = (
  color: THREE.ColorRepresentation,
  roughness = 0.5,
  metalness = 0,
  extra: THREE.MeshPhysicalMaterialParameters = {}
) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra });

export function mk(
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  position: [number, number, number] = [0, 0, 0],
  options: { cast?: boolean; receive?: boolean; parent?: THREE.Object3D } = {}
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = options.cast ?? true;
  mesh.receiveShadow = options.receive ?? true;
  options.parent?.add(mesh);
  return mesh;
}

/** Turn a Y-axis primitive (cylinder, lathe, torus axis stays Z) so its axis runs along X. */
export const alongX = <T extends THREE.BufferGeometry>(g: T): T => {
  g.rotateZ(Math.PI / 2);
  return g;
};
/** ...or along Z. */
export const alongZ = <T extends THREE.BufferGeometry>(g: T): T => {
  g.rotateX(Math.PI / 2);
  return g;
};

export const box = (w: number, h: number, d: number, radius = 0.01, segments = 2) =>
  new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, w / 2.01, h / 2.01, d / 2.01));

export const hex = (radius: number, height: number) => new THREE.CylinderGeometry(radius, radius, height, 6);

/** A cylinder whose two ends sit exactly on points a and b. */
export function cylinderBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  segments = 14,
  parent?: THREE.Object3D
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent?.add(mesh);
  return mesh;
}

/** Clone a geometry and move/rotate/scale it, ready for merging. */
export function placed(
  geometry: THREE.BufferGeometry,
  position: [number, number, number] = [0, 0, 0],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.BufferGeometry {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale)
  );
  return geometry.clone().applyMatrix4(matrix);
}

/** Merge many small parts that share a material into one draw call. */
export function mergeAll(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(geometries, false);
  geometries.forEach((g) => g.dispose());
  return merged ?? new THREE.BufferGeometry();
}

/** Give every vertex of a geometry a colour (for merged multi-colour props). */
export function paint(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, shade?: (y: number) => number): THREE.BufferGeometry {
  const base = new THREE.Color(color);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const k = shade ? shade(position.getY(i)) : 1;
    colors[i * 3] = base.r * k;
    colors[i * 3 + 1] = base.g * k;
    colors[i * 3 + 2] = base.b * k;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}
