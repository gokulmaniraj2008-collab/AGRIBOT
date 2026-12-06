"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export default function Home() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = host.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#dcebd8");
    scene.fog = new THREE.Fog("#dcebd8", 24, 48);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(15, 13, 17);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(1.1, 0.6, 0);
    controls.enableDamping = true;
    controls.minDistance = 8;
    controls.maxDistance = 28;
    controls.maxPolarAngle = Math.PI * 0.48;

    scene.add(new THREE.HemisphereLight("#f5fff0", "#8a7655", 2.1));
    const sun = new THREE.DirectionalLight("#fff4d8", 3);
    sun.position.set(-7, 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(21, 0.45, 19),
      new THREE.MeshStandardMaterial({ color: "#79583a", roughness: 1 })
    );
    ground.position.y = -0.24;
    ground.receiveShadow = true;
    scene.add(ground);

    const topSoil = new THREE.Mesh(
      new THREE.BoxGeometry(20.6, 0.08, 18.6),
      new THREE.MeshStandardMaterial({ color: "#9b7048", roughness: 1 })
    );
    topSoil.position.y = 0.025;
    topSoil.receiveShadow = true;
    scene.add(topSoil);

    const bedMaterial = new THREE.MeshStandardMaterial({ color: "#a77a50", roughness: 1 });
    const plantStem = new THREE.MeshStandardMaterial({ color: "#477c36", roughness: 0.85 });
    const leafMaterials = [
      new THREE.MeshStandardMaterial({ color: "#4f9b42", roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: "#70ad4d", roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: "#367b38", roughness: 0.8 })
    ];

    // Four parallel raised crop beds, with plants spaced evenly along each row.
    for (let row = 0; row < 4; row++) {
      const x = -4.8 + row * 3.2;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 17.6), bedMaterial);
      bed.position.set(x, 0.13, 0);
      bed.castShadow = true;
      bed.receiveShadow = true;
      scene.add(bed);

      for (let i = 0; i < 11; i++) {
        const z = -7.5 + i * 1.5;
        const plant = new THREE.Group();
        plant.position.set(x, 0.23, z);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.82, 7), plantStem);
        stem.position.y = 0.42;
        stem.castShadow = true;
        plant.add(stem);

        for (let leaf = 0; leaf < 6; leaf++) {
          const angle = (leaf / 6) * Math.PI * 2 + (i % 2) * 0.2;
          const length = 0.48 + (leaf % 3) * 0.07;
          const foliage = new THREE.Mesh(
            new THREE.SphereGeometry(1, 10, 7),
            leafMaterials[(leaf + i) % leafMaterials.length]
          );
          foliage.scale.set(0.13, 0.075, length * 0.52);
          foliage.position.set(Math.cos(angle) * 0.2, 0.32 + (leaf % 2) * 0.12, Math.sin(angle) * 0.2);
          foliage.rotation.y = -angle;
          foliage.rotation.x = -0.25;
          foliage.castShadow = true;
          plant.add(foliage);
        }
        scene.add(plant);
      }
    }

    // Separate utility zone for water storage and pumping equipment.
    const utilityPad = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.18, 6.2),
      new THREE.MeshStandardMaterial({ color: "#b9b9ad", roughness: 0.95 })
    );
    utilityPad.position.set(8.15, 0.12, -5.9);
    utilityPad.receiveShadow = true;
    utilityPad.castShadow = true;
    scene.add(utilityPad);

    // Water storage tank.
    const tank = new THREE.Group();
    const tankBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.78, 2.25, 32),
      new THREE.MeshStandardMaterial({ color: "#4b9fc2", roughness: 0.42, metalness: 0.12 })
    );
    tankBody.position.y = 1.25;
    tankBody.castShadow = true;
    tankBody.receiveShadow = true;
    tank.add(tankBody);
    const tankTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.73, 0.73, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: "#347e9e", roughness: 0.48 })
    );
    tankTop.position.y = 2.43;
    tank.add(tankTop);
    const tankLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: "#d7e8e9", roughness: 0.55 })
    );
    tankLid.position.y = 2.55;
    tank.add(tankLid);
    tank.position.set(8.9, 0.22, -7.0);
    scene.add(tank);

    // Motor pump on a small base beside the tank.
    const pump = new THREE.Group();
    const pumpBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.18, 0.9),
      new THREE.MeshStandardMaterial({ color: "#555b60", roughness: 0.8 })
    );
    pumpBase.position.y = 0.18;
    pump.add(pumpBase);
    const motor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.85, 24),
      new THREE.MeshStandardMaterial({ color: "#e27a35", metalness: 0.35, roughness: 0.45 })
    );
    motor.rotation.z = Math.PI / 2;
    motor.position.set(-0.08, 0.65, 0);
    motor.castShadow = true;
    pump.add(motor);
    const pumpHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.55, 0.48),
      new THREE.MeshStandardMaterial({ color: "#347e9e", metalness: 0.25, roughness: 0.5 })
    );
    pumpHead.position.set(0.63, 0.52, 0);
    pumpHead.castShadow = true;
    pump.add(pumpHead);
    pump.position.set(7.15, 0.22, -4.7);
    scene.add(pump);

    // Blue pipeline: tank outlet -> motor pump -> field-side distribution line.
    const pipeMaterial = new THREE.MeshStandardMaterial({ color: "#287fae", metalness: 0.35, roughness: 0.35 });
    const addPipe = (a: THREE.Vector3, b: THREE.Vector3, radius = 0.095) => {
      const direction = new THREE.Vector3().subVectors(b, a);
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, direction.length(), 16),
        pipeMaterial
      );
      pipe.position.copy(a).add(b).multiplyScalar(0.5);
      pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      pipe.castShadow = true;
      scene.add(pipe);
    };
    addPipe(new THREE.Vector3(8.15, 0.55, -5.9), new THREE.Vector3(7.65, 0.55, -4.7), 0.09);
    addPipe(new THREE.Vector3(7.65, 0.55, -4.7), new THREE.Vector3(6.0, 0.55, -4.7), 0.09);
    addPipe(new THREE.Vector3(6.0, 0.55, -4.7), new THREE.Vector3(5.85, 0.55, 8.2), 0.11);
    // Natural field edge.
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: "#668b4e", roughness: 1 });
    for (const z of [-9.15, 9.15]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(15, 0.12, 0.28), edgeMaterial);
      edge.position.set(0, 0.12, z);
      scene.add(edge);
    }

    const resize = () => {
      if (!mount) return;
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <main className="field-page">
      <header className="field-heading">
        <div className="brand"><span className="brand-dot" /> AGRIBOT</div>
        <div className="heading-copy">
          <p>FIELD MODEL · VERSION 01</p>
          <h1>Four-row crop field</h1>
          <span>Interactive 3D view</span>
        </div>
      </header>
      <section className="field-stage" aria-label="Interactive 3D agricultural field">
        <div ref={host} className="three-host" />
        <div className="field-hint">DRAG TO ROTATE <i /> PINCH OR SCROLL TO ZOOM</div>
      </section>
      <footer className="field-footer"><span>4 CROP ROWS</span><span>·</span><span>3D FIELD MODEL</span></footer>
    </main>
  );
}
