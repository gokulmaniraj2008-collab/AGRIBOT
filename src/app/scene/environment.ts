import * as THREE from "three";
import { BuildContext, fbm, mergeAll, paint, rng, std, tiled } from "./utils";
import { grassTextures } from "./textures";

const HORIZON = new THREE.Color("#dbe8ee");
const MID = new THREE.Color("#92bde8");
const ZENITH = new THREE.Color("#3f82d2");
const GROUND_HAZE = new THREE.Color("#b9c7a4");

export const SUN_DIRECTION = new THREE.Vector3(-14, 29, 18).normalize();

function paintSky(geometry: THREE.SphereGeometry, radius: number, boost = 1) {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / radius;
    if (y >= 0) {
      const t = Math.pow(y, 0.55);
      if (t < 0.5) c.copy(HORIZON).lerp(MID, t * 2);
      else c.copy(MID).lerp(ZENITH, (t - 0.5) * 2);
    } else {
      c.copy(HORIZON).lerp(GROUND_HAZE, Math.min(1, -y * 5));
    }
    c.multiplyScalar(boost);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

/** Sky dome and haze. */
export function buildSky(scene: THREE.Scene) {
  scene.background = HORIZON.clone();
  scene.fog = new THREE.Fog(HORIZON.clone(), 55, 190);

  const skyGeometry = new THREE.SphereGeometry(420, 40, 28);
  paintSky(skyGeometry, 420);
  const sky = new THREE.Mesh(skyGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
}

/**
 * Image-based-lighting environment generated from the same sky (plus a sun disc), so metal,
 * paint and plastic pick up believable outdoor reflections. Each WebGL renderer needs its own
 * copy because render-target textures cannot be shared between contexts.
 */
export function createReflectionEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  const envGeometry = new THREE.SphereGeometry(50, 32, 24);
  paintSky(envGeometry, 50, 1.25);
  envScene.add(new THREE.Mesh(envGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 12.5, 10) }));
  sunDisc.position.copy(SUN_DIRECTION).multiplyScalar(40);
  envScene.add(sunDisc);
  const meadowFloor = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color("#6f8a4c").multiplyScalar(0.7) }));
  meadowFloor.rotation.x = -Math.PI / 2;
  meadowFloor.position.y = -2;
  envScene.add(meadowFloor);

  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(envScene, 0.02).texture;
  generator.dispose();
  envScene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    }
  });
  return texture;
}

export function buildLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight("#d4e6ff", "#7a6a4a", 0.45));
  const sun = new THREE.DirectionalLight("#fff1d9", 3.4);
  sun.position.copy(SUN_DIRECTION).multiplyScalar(36);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -25;
  sun.shadow.camera.right = 25;
  sun.shadow.camera.top = 25;
  sun.shadow.camera.bottom = -25;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 90;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const fill = new THREE.DirectionalLight("#d9eaff", 0.45);
  fill.position.set(10, 7, -8);
  scene.add(fill);
}

/** Wide meadow with soft colour patches that fades into the haze. */
export function buildMeadow(ctx: BuildContext) {
  const textures = grassTextures(ctx);
  const size = 640;
  const geometry = new THREE.PlaneGeometry(size, size, 64, 64);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const n = fbm(x * 0.02 + 40, z * 0.02 + 40, 5, 3);
    const m = fbm(x * 0.07, z * 0.07, 9, 3);
    tint.setRGB(0.78 + n * 0.5, 0.82 + n * 0.35 + m * 0.1, 0.62 + n * 0.25);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const meadow = new THREE.Mesh(
    geometry,
    std("#ffffff", 1, 0, {
      map: tiled(ctx, textures.map, 190, 190),
      bumpMap: tiled(ctx, textures.bump, 190, 190),
      bumpScale: 1.4,
      vertexColors: true
    })
  );
  meadow.position.y = -0.06;
  meadow.receiveShadow = true;
  ctx.scene.add(meadow);
}

/** A tree line around the horizon so the field reads as sitting in a landscape. */
export function buildTrees(ctx: BuildContext) {
  const random = rng(77);
  const makeBlob = (cx: number, cy: number, cz: number, radius: number, seed: number) => {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const bump = 0.82 + fbm(x * 2.2 + seed, z * 2.2 + y * 1.6, seed, 3) * 0.5;
      p.setXYZ(i, cx + x * radius * bump, cy + y * radius * 0.82 * bump, cz + z * radius * bump);
    }
    g.computeVertexNormals();
    return paint(g, "#4f7a34", (y) => 0.55 + Math.min(1, Math.max(0, (y - (cy - radius * 0.8)) / (radius * 1.6))) * 0.7);
  };
  const variants: THREE.BufferGeometry[] = [0, 1, 2].map((v) => {
    const parts: THREE.BufferGeometry[] = [];
    const trunk = new THREE.CylinderGeometry(0.16, 0.26, 2.6 + v * 0.4, 7).toNonIndexed(); // blobs are non-indexed, merge needs a match
    trunk.translate(0, 1.3 + v * 0.2, 0);
    parts.push(paint(trunk, "#5a4332"));
    if (v === 0) {
      parts.push(makeBlob(0, 3.6, 0, 1.9, 3), makeBlob(0.9, 3.0, 0.5, 1.3, 8), makeBlob(-0.8, 3.1, -0.4, 1.4, 12));
    } else if (v === 1) {
      parts.push(makeBlob(0, 4.0, 0, 1.6, 5), makeBlob(0, 5.4, 0.1, 1.2, 14), makeBlob(0.5, 3.0, -0.6, 1.3, 20));
    } else {
      parts.push(makeBlob(0, 3.4, 0, 1.5, 9), makeBlob(0.6, 4.4, 0.3, 1.1, 17), makeBlob(-0.7, 2.8, 0.4, 1.0, 23));
    }
    return mergeAll(parts);
  });
  const material = std("#ffffff", 0.9, 0, { vertexColors: true });
  const counts = [34, 30, 30];
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  variants.forEach((geometry, v) => {
    const trees = new THREE.InstancedMesh(geometry, material, counts[v]);
    for (let i = 0; i < counts[v]; i++) {
      const angle = random() * Math.PI * 2;
      const radius = 48 + random() * 90;
      const scale = 2.4 + random() * 3.4;
      dummy.position.set(Math.cos(angle) * radius, -0.06, Math.sin(angle) * radius);
      dummy.rotation.set(0, random() * Math.PI * 2, 0);
      dummy.scale.set(scale * (0.9 + random() * 0.3), scale * (0.85 + random() * 0.4), scale * (0.9 + random() * 0.3));
      dummy.updateMatrix();
      trees.setMatrixAt(i, dummy.matrix);
      tint.setRGB(0.8 + random() * 0.35, 0.85 + random() * 0.3, 0.7 + random() * 0.3);
      trees.setColorAt(i, tint);
    }
    trees.castShadow = false;
    trees.receiveShadow = false;
    ctx.scene.add(trees);
  });
}
