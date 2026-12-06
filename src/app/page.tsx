"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export default function Home() {
  const host = useRef<HTMLDivElement>(null);
  const cameraPreviewHost = useRef<HTMLDivElement>(null);
  const missionStatus = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"AUTO" | "MANUAL">("AUTO");
  const [systemRunning, setSystemRunning] = useState(true);
  const [manualPump, setManualPump] = useState(false);
  const [manualValves, setManualValves] = useState([false, false, false, false]);
  const systemRunningRef = useRef(systemRunning);
  systemRunningRef.current = systemRunning;

  useEffect(() => {
    const mount = host.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#dcebd8");
    scene.fog = new THREE.Fog("#dcebd8", 34, 68);

    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
    camera.position.set(23, 19, 27);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.autoUpdate = true;
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);
    const previewMount = cameraPreviewHost.current;
    const previewRenderer = previewMount ? new THREE.WebGLRenderer({ antialias: true, alpha: false }) : null;
    const roverCamera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 90);
    if (previewRenderer && previewMount) {
      previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
      previewRenderer.setSize(previewMount.clientWidth, previewMount.clientHeight);
      previewMount.appendChild(previewRenderer.domElement);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(1.5, 0.65, 0);
    controls.enableDamping = true;
    controls.minDistance = 8;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.48;

    scene.add(new THREE.HemisphereLight("#e9f4ff", "#67513b", 1.55));
    const sun = new THREE.DirectionalLight("#fff1d5", 3.6);
    sun.position.set(-7, 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    scene.add(sun);
    const fill = new THREE.DirectionalLight("#d9eaff", 0.65);
    fill.position.set(10, 7, -8); scene.add(fill);

    // Procedural soil texture gives the field a natural, non-flat surface.
    const soilCanvas = document.createElement("canvas");
    soilCanvas.width = 512; soilCanvas.height = 512;
    const soilCtx = soilCanvas.getContext("2d");
    if (soilCtx) {
      soilCtx.fillStyle = "#79583a"; soilCtx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 14000; i++) {
        const shade = 65 + Math.floor(Math.random() * 75);
        soilCtx.fillStyle = `rgba(${shade + 65},${shade + 25},${shade},${Math.random() * 0.22})`;
        const r = Math.random() * 2.2 + 0.3; soilCtx.beginPath(); soilCtx.arc(Math.random() * 512, Math.random() * 512, r, 0, Math.PI * 2); soilCtx.fill();
      }
    }
    const soilTexture = new THREE.CanvasTexture(soilCanvas);
    soilTexture.wrapS = soilTexture.wrapT = THREE.RepeatWrapping;
    soilTexture.repeat.set(5, 5); soilTexture.colorSpace = THREE.SRGBColorSpace;

    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(25, 0.45, 39),
      new THREE.MeshStandardMaterial({ map: soilTexture, color: "#b18a64", roughness: 1 })
    );
    ground.position.y = -0.24;
    ground.receiveShadow = true;
    scene.add(ground);

    const topSoil = new THREE.Mesh(
      new THREE.BoxGeometry(24.6, 0.08, 38.6),
      new THREE.MeshStandardMaterial({ map: soilTexture, color: "#c39a70", roughness: 1 })
    );
    topSoil.position.y = 0.025;
    topSoil.receiveShadow = true;
    scene.add(topSoil);

    const bedMaterial = new THREE.MeshStandardMaterial({ map: soilTexture, color: "#b58a61", roughness: 1 });
    const plantStem = new THREE.MeshStandardMaterial({ color: "#477331", roughness: 0.9 });
    const leafMaterials = [
      new THREE.MeshStandardMaterial({ color: "#4f9b42", roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: "#70ad4d", roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: "#367b38", roughness: 0.8 })
    ];

    // Four parallel raised crop beds, with plants spaced evenly along each row.
    for (let row = 0; row < 4; row++) {
      const x = -4.8 + row * 3.2;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 26.4), bedMaterial);
      bed.position.set(x, 0.13, 0);
      bed.castShadow = true;
      bed.receiveShadow = true;
      scene.add(bed);

      for (let i = 0; i < 17; i++) {
        const z = -12 + i * 1.5;
        const plant = new THREE.Group();
        plant.position.set(x, 0.23, z);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.82, 7), plantStem);
        stem.position.y = 0.42;
        stem.castShadow = true;
        plant.add(stem);

        // Natural tapered leaf blades with a gentle curve and raised midrib.
        for (let leaf = 0; leaf < 8; leaf++) {
          const angle = (leaf / 8) * Math.PI * 2 + (i % 2) * 0.18;
          const length = 0.58 + (leaf % 3) * 0.10;
          const rise = leaf % 2 === 0 ? 0.48 : 0.28;
          const direction = new THREE.Vector3(Math.cos(angle), rise / length, Math.sin(angle)).normalize();
          const side = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
          const vertices: number[] = [];
          const indices: number[] = [];
          const segments = 12, across = 4;
          for (let a = 0; a <= segments; a++) {
            const t = a / segments;
            const width = Math.pow(Math.sin(Math.PI * t), 0.8) * (0.105 + (leaf % 3) * 0.012);
            const center = new THREE.Vector3(0, 0.12, 0).addScaledVector(direction, length * t);
            center.y += Math.sin(Math.PI * t) * 0.10;
            for (let b = 0; b <= across; b++) {
              const u = (b / across) * 2 - 1;
              const point = center.clone().addScaledVector(side, width * u);
              point.y += (1 - Math.abs(u)) * 0.035 * Math.sin(Math.PI * t);
              vertices.push(point.x, point.y, point.z);
            }
          }
          for (let a = 0; a < segments; a++) for (let b = 0; b < across; b++) {
            const n = a * (across + 1) + b;
            indices.push(n, n + across + 1, n + 1, n + 1, n + across + 1, n + across + 2);
          }
          const leafGeometry = new THREE.BufferGeometry();
          leafGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
          leafGeometry.setIndex(indices);
          leafGeometry.computeVertexNormals();
          const foliage = new THREE.Mesh(leafGeometry, leafMaterials[(leaf + i) % leafMaterials.length]);
          foliage.material.side = THREE.DoubleSide;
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
    utilityPad.position.set(-8.15, 0.12, 7.2);
    utilityPad.receiveShadow = true;
    utilityPad.castShadow = true;
    scene.add(utilityPad);

    // Water storage tank.
    const tank = new THREE.Group();
    const tankBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.78, 2.25, 32),
      new THREE.MeshStandardMaterial({ color: "#2f83a9", roughness: 0.3, metalness: 0.18 })
    );
    tankBody.position.y = 1.25;
    tankBody.castShadow = true;
    tankBody.receiveShadow = true;
    tank.add(tankBody);
    // Narrow vertical reinforcement ribs on the plastic tank.
    const ribMaterial = new THREE.MeshStandardMaterial({ color: "#236d91", roughness: 0.4 });
    for (let rib = 0; rib < 16; rib++) {
      const angle = (rib / 16) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.02, 0.055), ribMaterial);
      bar.position.set(Math.cos(angle) * 0.735, 1.25, Math.sin(angle) * 0.735);
      tank.add(bar);
    }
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
    tank.position.set(-8.15, 0.22, 6.2);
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
    const finMaterial = new THREE.MeshStandardMaterial({ color: "#a94e24", metalness: 0.3, roughness: 0.55 });
    for (let fin = 0; fin < 9; fin++) {
      const coolingFin = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.365, 0.035, 24), finMaterial);
      coolingFin.rotation.z = Math.PI / 2;
      coolingFin.position.set(-0.45 + fin * 0.09, 0.65, 0);
      pump.add(coolingFin);
    }
    const pumpHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.55, 0.48),
      new THREE.MeshStandardMaterial({ color: "#347e9e", metalness: 0.25, roughness: 0.5 })
    );
    pumpHead.position.set(0.63, 0.52, 0);
    pumpHead.castShadow = true;
    pump.add(pumpHead);
    pump.position.set(-7.15, 0.22, 8.5);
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
    // Suction pipe visibly leaves the tank's lower side and reaches the pump inlet.
    addPipe(new THREE.Vector3(-7.37, 0.62, 6.2), new THREE.Vector3(-7.15, 0.62, 6.2), 0.105);
    addPipe(new THREE.Vector3(-7.15, 0.62, 6.2), new THREE.Vector3(-7.15, 0.62, 7.95), 0.105);
    addPipe(new THREE.Vector3(-7.15, 0.62, 7.95), new THREE.Vector3(-7.85, 0.62, 8.5), 0.105);
    // Pump discharge connects to the field-side main header.
    addPipe(new THREE.Vector3(-6.52, 0.72, 8.5), new THREE.Vector3(-6.2, 0.72, 8.5), 0.105);
    addPipe(new THREE.Vector3(-6.2, 0.72, 8.5), new THREE.Vector3(-6.2, 0.72, -15.0), 0.12);
    addPipe(new THREE.Vector3(-6.2, 0.72, -15.0), new THREE.Vector3(5.3, 0.72, -15.0), 0.13);

    // Four branch connections from the main header, one to each crop row.
    const branchXs = [-4.8, -1.6, 1.6, 4.8];
    const teeMaterial = new THREE.MeshStandardMaterial({ color: "#174f70", metalness: 0.5, roughness: 0.32 });
    const sensorMaterial = new THREE.MeshStandardMaterial({ color: "#e4b84c", metalness: 0.25, roughness: 0.4 });
    branchXs.forEach((x) => {
      // Feed each row from the header, then run a blue irrigation lateral
      // alongside the plants from the first plant (z=7.5) to the last (z=-7.5).
      const lateralX = x + 0.55;
      addPipe(new THREE.Vector3(x, 0.72, -15.0), new THREE.Vector3(x, 0.72, -12.5), 0.085);
      addPipe(new THREE.Vector3(x, 0.72, -12.5), new THREE.Vector3(lateralX, 0.34, -12.0), 0.065);
      addPipe(new THREE.Vector3(lateralX, 0.34, -12.0), new THREE.Vector3(lateralX, 0.34, 12.0), 0.055);

      const tee = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), teeMaterial);
      tee.position.set(x, 0.72, -15.0);
      tee.castShadow = true;
      scene.add(tee);
    });
    // Four independently controlled solenoid valve assemblies at the row take-offs.
    const valveBodies: THREE.Group[] = [];
    const valveStatusLamps: THREE.Mesh[] = [];
    branchXs.forEach((x, index) => {
      const valve = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 20), new THREE.MeshStandardMaterial({ color: "#273e49", metalness: 0.45, roughness: 0.4 }));
      body.rotation.z = Math.PI / 2;
      body.position.y = 0.48;
      valve.add(body);
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.24), new THREE.MeshStandardMaterial({ color: "#d4a83e", metalness: 0.25, roughness: 0.45 }));
      coil.position.set(0, 0.78, 0);
      valve.add(coil);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshStandardMaterial({ color: "#aab5aa", emissive: "#263126", emissiveIntensity: 0.2 }));
      lamp.position.set(0.18, 0.82, 0);
      valve.add(lamp);
      valve.position.set(x + 0.55, 0.1, -11.7);
      scene.add(valve);
      valveBodies.push(valve);
      valveStatusLamps.push(lamp);
    });
    // Central ESP32 irrigation controller enclosure beside the tank and pump.
    const controllerBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 0.38), new THREE.MeshStandardMaterial({ color: "#e2e8e2", metalness: 0.18, roughness: 0.55 }));
    controllerBox.position.set(-9.45, 0.72, 8.1);
    controllerBox.castShadow = true;
    scene.add(controllerBox);
    const controllerLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshStandardMaterial({ color: "#35c878", emissive: "#147c43", emissiveIntensity: 0.8 }));
    controllerLed.position.set(-9.45, 0.98, 7.89);
    scene.add(controllerLed);
    // Forward entry street, then a four-lane right-angle zigzag through the crop field.
    const routePoints = [
      new THREE.Vector3(8.9, 0.18, -7.0),
      new THREE.Vector3(6.4, 0.18, -7.0),
      new THREE.Vector3(6.4, 0.18, 16.0),
      new THREE.Vector3(4.8, 0.18, 16.0),
      new THREE.Vector3(4.8, 0.18, -12.0),
      new THREE.Vector3(1.6, 0.18, -12.0),
      new THREE.Vector3(1.6, 0.18, 12.0),
      new THREE.Vector3(-1.6, 0.18, 12.0),
      new THREE.Vector3(-1.6, 0.18, -12.0),
      new THREE.Vector3(-4.8, 0.18, -12.0),
      new THREE.Vector3(-4.8, 0.18, 16.0)
    ];
    const routeGeometry = new THREE.BufferGeometry().setFromPoints(routePoints);
    const routeLine = new THREE.Line(
      routeGeometry,
      new THREE.LineDashedMaterial({ color: "#f2c94c", dashSize: 0.42, gapSize: 0.24, linewidth: 2 })
    );
    routeLine.computeLineDistances();
    scene.add(routeLine);

    // Separate outside return street takes the rover back to the right-side parking bay.
    const returnRoutePoints = [
      new THREE.Vector3(-4.8, 0.19, 16.0),
      new THREE.Vector3(10.8, 0.19, 16.0),
      new THREE.Vector3(10.8, 0.19, -7.0),
      new THREE.Vector3(8.9, 0.19, -7.0)
    ];
    const returnRouteLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(returnRoutePoints),
      new THREE.LineDashedMaterial({ color: "#35a7d8", dashSize: 0.5, gapSize: 0.28, linewidth: 2 })
    );
    returnRouteLine.computeLineDistances();
    scene.add(returnRouteLine);

    // Direction markers for the complete perimeter + serpentine route.
    const arrowMaterial = new THREE.MeshStandardMaterial({ color: "#f2c94c", roughness: 0.65 });
    const returnArrowMaterial = new THREE.MeshStandardMaterial({ color: "#35a7d8", roughness: 0.65 });
    const addRouteArrow = (x: number, z: number, direction: "down" | "up" | "right" | "left", material = arrowMaterial) => {
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 3), material);
      if (direction === "down") arrow.rotation.x = Math.PI / 2;
      if (direction === "up") arrow.rotation.x = -Math.PI / 2;
      if (direction === "right") arrow.rotation.z = -Math.PI / 2;
      if (direction === "left") arrow.rotation.z = Math.PI / 2;
      arrow.position.set(x, 0.22, z);
      arrow.castShadow = true;
      scene.add(arrow);
    };
    // Yellow arrows show the compact entry and four alternating crop-row passes.
    for (const z of [-2, 5, 12]) addRouteArrow(6.4, z, "up");
    for (const z of [8, 0, -8]) addRouteArrow(4.8, z, "down");
    for (const z of [-8, 0, 8]) addRouteArrow(1.6, z, "up");
    for (const z of [8, 0, -8]) addRouteArrow(-1.6, z, "down");
    for (const z of [-8, 0, 8]) addRouteArrow(-4.8, z, "up");
    addRouteArrow(5.6, 16.0, "left");
    addRouteArrow(3.2, -12.0, "left");
    addRouteArrow(0, 12.0, "left");
    addRouteArrow(-3.2, -12.0, "left");
    // Blue arrows follow the short outer return lane back to right-side parking.
    for (const x of [-1, 5, 9]) addRouteArrow(x, 16.0, "right", returnArrowMaterial);
    for (const z of [10, 3, -4]) addRouteArrow(10.8, z, "down", returnArrowMaterial);
    addRouteArrow(9.8, -7.0, "left", returnArrowMaterial);

    // Compact four-wheel field rover with camera mast and paired soil probes.
    const rover = new THREE.Group();
    const chassisMaterial = new THREE.MeshStandardMaterial({ color: "#34434a", metalness: 0.35, roughness: 0.62 });
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: "#e6a23c", metalness: 0.18, roughness: 0.48 });
    const wheelMaterial = new THREE.MeshStandardMaterial({ color: "#202629", roughness: 0.95 });
    const hubMaterial = new THREE.MeshStandardMaterial({ color: "#aeb8ba", metalness: 0.65, roughness: 0.35 });

    const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 1.12), chassisMaterial);
    lowerFrame.position.y = 0.48;
    lowerFrame.castShadow = true;
    rover.add(lowerFrame);
    const roverBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 0.88), bodyMaterial);
    roverBody.position.set(0, 0.73, 0);
    roverBody.castShadow = true;
    rover.add(roverBody);
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.13, 0.12), chassisMaterial);
    frontPanel.position.set(0, 0.72, -0.49);
    rover.add(frontPanel);

    // Four chunky wheels with visible hubs.
    const roverWheels: THREE.Mesh[] = [];
    for (const x of [-0.48, 0.48]) {
      for (const z of [-0.36, 0.36]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 20), wheelMaterial);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.34, z);
        wheel.castShadow = true;
        rover.add(wheel);
        roverWheels.push(wheel);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.17, 16), hubMaterial);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(x, 0.34, z);
        rover.add(hub);
      }
    }

    // Raised camera mast, camera housing and forward-facing lens.
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.66, 0.07), hubMaterial);
    mast.position.set(0, 1.2, 0.18);
    rover.add(mast);
    const cameraHousing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.2), chassisMaterial);
    cameraHousing.position.set(0, 1.55, -0.02);
    cameraHousing.castShadow = true;
    rover.add(cameraHousing);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.055, 20), new THREE.MeshStandardMaterial({ color: "#172d3a", metalness: 0.65, roughness: 0.2 }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 1.55, -0.15);
    rover.add(lens);

    // Two short retractable soil-probe assemblies, one on each side.
    const probeMaterial = new THREE.MeshStandardMaterial({ color: "#c7d0d0", metalness: 0.72, roughness: 0.3 });
    const soilProbes: THREE.Mesh[] = [];
    for (const x of [-1.58, 1.58]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 0.07), chassisMaterial);
      arm.position.set(x * 0.5, 0.5, -0.12);
      rover.add(arm);
      const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.42, 12), probeMaterial);
      probe.position.set(x, 0.24, -0.12);
      probe.castShadow = true;
      rover.add(probe);
      soilProbes.push(probe);
    }

    // Rover starts in the parking bay on the right side, opposite the tank and pump.
    rover.position.set(8.9, 0.02, -7.0);
    // Virtual camera is mounted at the same location as the rover camera lens.
    roverCamera.position.set(0, 1.55, -0.19);
    roverCamera.lookAt(0, 1.48, -18);
    rover.add(roverCamera);
    scene.add(rover);

    // Dedicated robot parking and charging bay beside the route start.
    const parkingBay = new THREE.Group();
    const parkingFloor = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.12, 3.5),
      new THREE.MeshStandardMaterial({ color: "#777d78", roughness: 0.96 })
    );
    parkingFloor.position.y = 0.13;
    parkingFloor.receiveShadow = true;
    parkingBay.add(parkingFloor);

    // Yellow parking-bay boundary markings.
    const markingMaterial = new THREE.MeshStandardMaterial({ color: "#f3cf45", roughness: 0.8 });
    for (const x of [-1.72, 1.72]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 3.12), markingMaterial);
      line.position.set(x, 0.205, 0);
      parkingBay.add(line);
    }
    const backLine = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.025, 0.07), markingMaterial);
    backLine.position.set(0, 0.205, -1.53);
    parkingBay.add(backLine);

    // Open-sided shelter roof on four steel posts.
    const postMaterial = new THREE.MeshStandardMaterial({ color: "#59666a", metalness: 0.55, roughness: 0.5 });
    for (const x of [-1.55, 1.55]) {
      for (const z of [-1.35, 1.35]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.25, 0.11), postMaterial);
        post.position.set(x, 1.27, z);
        post.castShadow = true;
        parkingBay.add(post);
      }
    }
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.65, 0.16, 3.35),
      new THREE.MeshStandardMaterial({ color: "#3e6875", metalness: 0.22, roughness: 0.52 })
    );
    canopy.position.y = 2.48;
    canopy.castShadow = true;
    parkingBay.add(canopy);

    // Charging cabinet and a visible cable routed toward the parked rover.
    const charger = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.82, 0.3),
      new THREE.MeshStandardMaterial({ color: "#e6e9e5", metalness: 0.25, roughness: 0.55 })
    );
    charger.position.set(1.25, 0.65, -1.05);
    charger.castShadow = true;
    parkingBay.add(charger);
    const statusLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#39b86a", emissive: "#176b35", emissiveIntensity: 0.55 })
    );
    statusLight.position.set(1.25, 0.82, -0.88);
    parkingBay.add(statusLight);
    const chargeCable = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.025, 8, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: "#20292d", roughness: 0.8 })
    );
    chargeCable.rotation.x = Math.PI / 2;
    chargeCable.position.set(0.45, 0.28, -0.95);
    parkingBay.add(chargeCable);

    // Marked exit lane points toward the field-end route from the right-side bay.
    const exitLane = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.035, 2.6),
      new THREE.MeshStandardMaterial({ color: "#b9b6a7", roughness: 0.95 })
    );
    exitLane.position.set(0, 0.22, -2.35);
    parkingBay.add(exitLane);
    parkingBay.position.set(8.9, 0, -7.0);
    scene.add(parkingBay);

    // Natural field edge.
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: "#668b4e", roughness: 1 });
    for (const z of [-17.15, 17.15]) {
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
      if (previewRenderer && previewMount) {
        const previewWidth = previewMount.clientWidth;
        const previewHeight = previewMount.clientHeight;
        roverCamera.aspect = previewWidth / Math.max(previewHeight, 1);
        roverCamera.updateProjectionMatrix();
        previewRenderer.setSize(previewWidth, previewHeight);
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let frame = 0;
    const clock = new THREE.Clock();
    // Single first-position monitoring stop: rover uses the central lane between
    // crop rows 2 and 3, aligns one probe with each adjacent first plant, then stays.
    const entryRoute = [
      new THREE.Vector3(8.9, 0.02, -7.0),
      new THREE.Vector3(6.4, 0.02, -7.0),
      new THREE.Vector3(6.4, 0.02, 16.0),
      new THREE.Vector3(0, 0.02, 16.0),
      new THREE.Vector3(0, 0.02, 12.0)
    ];
    const targetStop = new THREE.Vector3(0, 0.02, 12.0);
    let waypoint = 1;
    let missionPhase: "moving" | "lowering" | "monitoring" | "watering" | "complete" = "moving";
    let phaseTime = 0;
    let leftMoisture = 28;
    let rightMoisture = 43;
    let pumpRunning = false;
    let roverStopped = false;
    let wateringElapsed = 0;
    const roverSpeed = 1.2;
    const valveOn = [false, false, false, false];
    const waterPulse = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshStandardMaterial({ color: "#54c9f4", emissive: "#168bc4", emissiveIntensity: 1.1 }));
    waterPulse.visible = false;
    scene.add(waterPulse);
    const pumpLampMaterial = new THREE.MeshStandardMaterial({ color: "#35c878", emissive: "#147c43", emissiveIntensity: 0.8 });
    const pumpLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), pumpLampMaterial);
    pumpLamp.position.set(-7.15, 1.12, 8.5);
    scene.add(pumpLamp);
    const signalMaterial = new THREE.LineDashedMaterial({ color: "#37c8ee", dashSize: 0.28, gapSize: 0.16, transparent: true, opacity: 0.9 });
    const wirelessSignal = new THREE.Line(new THREE.BufferGeometry().setFromPoints([rover.position.clone(), new THREE.Vector3(-9.45, 1.0, 8.1)]), signalMaterial);
    wirelessSignal.computeLineDistances();
    wirelessSignal.visible = false;
    scene.add(wirelessSignal);
    const updateMissionStatus = (message: string) => {
      if (missionStatus.current) missionStatus.current.textContent = message;
    };
    updateMissionStatus("AUTO READY · Moving through the central lane to the first left/right plants");
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      if (systemRunningRef.current) phaseTime += delta;
      if (!systemRunningRef.current) {
        pumpRunning = false;
        valveOn.fill(false);
        waterPulse.visible = false;
        updateMissionStatus("EMERGENCY STOP / PAUSED · Pump OFF · all valves CLOSED · rover held stationary");
      }

      if (missionPhase === "moving" && systemRunningRef.current) {
        const target = entryRoute[waypoint];
        const dx = target.x - rover.position.x;
        const dz = target.z - rover.position.z;
        const distance = Math.hypot(dx, dz);
        const step = Math.min(roverSpeed * delta, distance);
        if (distance > 0.0001) {
          rover.rotation.y = Math.atan2(-dx, -dz);
          rover.position.x += (dx / distance) * step;
          rover.position.z += (dz / distance) * step;
          const wheelSign = Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : -Math.sign(dz);
          roverWheels.forEach((wheel) => { wheel.rotation.x += wheelSign * step / 0.22; });
        }
        if (distance <= step + 0.0001) {
          rover.position.copy(target);
          waypoint += 1;
          if (waypoint >= entryRoute.length) {
            rover.position.copy(targetStop);
            roverStopped = true;
            missionPhase = "lowering";
            phaseTime = 0;
            updateMissionStatus("FIRST PLANTS FOUND · Rover stopped in central lane · lowering both probes 5 cm");
          }
        }
      } else if (missionPhase === "lowering" && systemRunningRef.current) {
        const t = Math.min(phaseTime / 0.9, 1);
        soilProbes.forEach((probe) => { probe.position.y = 0.24 - 0.05 * t; });
        if (t >= 1) {
          missionPhase = "monitoring"; phaseTime = 0;
          wirelessSignal.visible = true;
          updateMissionStatus("DUAL-SIDE MONITORING · Left and right probes inserted · sending readings to central ESP32");
        }
      } else if (missionPhase === "monitoring" && systemRunningRef.current) {
        // Deterministic demonstration values; real hardware replaces these simulated readings.
        leftMoisture = 28 + Math.round(2 * Math.sin(clock.elapsedTime * 0.18));
        rightMoisture = 43 + Math.round(2 * Math.sin(clock.elapsedTime * 0.14));
        if (phaseTime >= 4) {
          missionPhase = "watering"; phaseTime = 0; wateringElapsed = 0;
          pumpRunning = true;
          valveOn[1] = leftMoisture < 35;
          valveOn[2] = rightMoisture < 35;
          pumpRunning = valveOn.some(Boolean);
          updateMissionStatus("CONTROLLER DECISION · Left zone dry · Valve 2 OPEN · Right side within target · rover remains stationary");
        }
      } else if (missionPhase === "watering" && systemRunningRef.current) {
        wateringElapsed += delta;
        // Simulated water moves from the far header toward the start-side outlets.
        waterPulse.visible = pumpRunning;
        const activeZone = valveOn.findIndex(Boolean);
        const zoneX = branchXs[Math.max(activeZone, 0)] + 0.55;
        const flowZ = -12 + Math.min(wateringElapsed * 4, 24);
        waterPulse.position.set(zoneX, 0.85, flowZ);
        if (wateringElapsed >= 6 || wateringElapsed >= 10) {
          valveOn[0] = false; valveOn[1] = false; valveOn[2] = false; valveOn[3] = false;
          pumpRunning = false; waterPulse.visible = false;
          missionPhase = "complete";
          updateMissionStatus("IRRIGATION COMPLETE · Valves CLOSED · Pump OFF · Rover still parked at the first-plant monitoring point");
        }
      }

      valveStatusLamps.forEach((lamp, i) => {
        const material = lamp.material as THREE.MeshStandardMaterial;
        material.color.set(valveOn[i] ? "#43df83" : "#aab5aa");
        material.emissive.set(valveOn[i] ? "#16a85c" : "#263126");
        material.emissiveIntensity = valveOn[i] ? 1.8 : 0.2;
      });
      pumpLampMaterial.color.set(pumpRunning ? "#45e68c" : "#35c878");
      pumpLampMaterial.emissive.set(pumpRunning ? "#16c96b" : "#147c43");
      pumpLampMaterial.emissiveIntensity = pumpRunning ? 2.2 : 0.8;
      if (wirelessSignal.visible && roverStopped) {
        wirelessSignal.geometry.setFromPoints([rover.position.clone().add(new THREE.Vector3(0, 1.5, 0)), new THREE.Vector3(-9.45, 1.0, 8.1)]);
        wirelessSignal.computeLineDistances();
      }
      controls.update();
      renderer.render(scene, camera);
      if (previewRenderer) previewRenderer.render(scene, roverCamera);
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
      if (previewRenderer) {
        previewRenderer.dispose();
        previewRenderer.domElement.remove();
      }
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
      <section className="mission-status-panel" aria-label="Automatic irrigation mission status"><span className="mission-status-label">DUAL-SIDE FIRST-PLANT MONITORING</span><p ref={missionStatus}>AUTO READY · Moving through the central lane</p><span className="mission-status-detail">Exactly two probes · left and right first plants · continuous readings · rover stays stationary during irrigation</span></section>

      <section className="control-dashboard">
        <div className="dashboard-title"><div><p>LIVE SYSTEM DASHBOARD</p><h2>Central irrigation controller</h2></div><span className="connection-pill"><i /> SIMULATION ONLINE</span></div>
        <div className="control-toolbar">
          <div className="mode-switch"><button className={mode === "AUTO" ? "selected" : ""} onClick={() => setMode("AUTO")}>AUTO MODE</button><button className={mode === "MANUAL" ? "selected" : ""} onClick={() => setMode("MANUAL")}>MANUAL MODE</button></div>
          <button className={systemRunning ? "stop-button" : "start-button"} onClick={() => setSystemRunning(!systemRunning)}>{systemRunning ? "STOP SYSTEM" : "START SYSTEM"}</button>
        </div>
        <div className="telemetry-grid">
          <article className="telemetry-card"><span>LEFT ROOT ZONE</span><strong>28%</strong><small className="dry-state">DRY · VALVE 2 REQUEST</small><div className="moisture-track"><i style={{width:"28%"}} /></div></article>
          <article className="telemetry-card"><span>RIGHT ROOT ZONE</span><strong>43%</strong><small className="ok-state">MOISTURE OK</small><div className="moisture-track"><i style={{width:"43%"}} /></div></article>
          <article className="telemetry-card"><span>WATER PUMP</span><strong>{systemRunning && mode === "AUTO" ? "AUTO" : manualPump ? "ON" : "STANDBY"}</strong><small>{systemRunning ? "Controller managed" : "System paused"}</small><button className="mini-control" disabled={mode !== "MANUAL"} onClick={() => setManualPump(!manualPump)}>{manualPump ? "TURN OFF" : "TURN ON"}</button></article>
          <article className="telemetry-card"><span>ROVER POSITION</span><strong>{systemRunning ? "HOLD" : "PAUSED"}</strong><small>Central lane · first plant pair</small><small>GPS: awaiting NEO-6M hardware</small></article>
        </div>
        <div className="valve-panel"><div className="panel-heading"><h3>Four irrigation zones</h3><span>Solenoid valve status</span></div><div className="valve-grid">{[1,2,3,4].map((n) => { const autoOpen = n === 2 ? 28 < 35 : n === 3 ? 43 < 35 : false; const open = mode === "AUTO" ? autoOpen : manualValves[n-1]; return <div className="valve-row" key={n}><span className="valve-dot" style={{background:open ? "#29a85e" : "#aab5aa"}} /><div><b>Valve {n}</b><small>Crop row {n}</small></div><strong>{open ? "OPEN" : "CLOSED"}</strong><button disabled={mode !== "MANUAL"} onClick={() => setManualValves(old => old.map((v,i) => i === n-1 ? !v : v))}>{manualValves[n-1] ? "Close" : "Open"}</button></div>; })}</div></div>
        <div className="architecture-grid"><article><h3>Rover controller · ESP32</h3><p>ESP32-CAM plant detection · L298N four-wheel drive · left/right capacitive probes · NEO-6M GPS · wireless telemetry</p></article><article><h3>Tank controller · ESP32</h3><p>Wireless data receiver · four valve driver channels · pump driver · flow feedback · maximum irrigation timeout · sensor fault interlock</p></article></div>
        <div className="safety-note"><b>Safety interlocks:</b> pump must stop on no-flow, sensor fault, maximum run-time or emergency stop; valves fail closed. The web prototype displays simulated readings and does not operate real hardware.</div>
      </section>\n
      <section className="design-panels">
        <div className="design-heading"><p>ENGINEERING DESIGN</p><h2>System architecture & operating sequence</h2></div>
        <div className="diagram-grid">
          <article className="diagram-card"><span className="diagram-tag">01 · ROVER ELECTRICAL</span><h3>Mobile rover wiring</h3><div className="flow-stack"><b>Battery pack</b><i>↓ DC power</i><b>Buck converter · regulated 5V / 3.3V</b><i>↓</i><b>Rover ESP32</b><div className="branch-lines"><span>L298N → 4 DC geared motors</span><span>ESP32-CAM → plant detection</span><span>Capacitive probe L + R</span><span>NEO-6M GPS → UART</span></div></div><small>Power wiring is separate from sensor signal and wireless data links.</small></article>
          <article className="diagram-card"><span className="diagram-tag">02 · TANK CONTROLLER</span><h3>Central controller wiring</h3><div className="flow-stack"><b>Central ESP32</b><i>↓ GPIO control signals</i><div className="branch-lines"><span>Driver CH1 → Solenoid valve 1</span><span>Driver CH2 → Solenoid valve 2</span><span>Driver CH3 → Solenoid valve 3</span><span>Driver CH4 → Solenoid valve 4</span><span>Pump driver → DC / AC pump*</span></div></div><small>*Use a correctly rated isolated driver, flyback protection for DC coils and mains protection where applicable.</small></article>
          <article className="diagram-card"><span className="diagram-tag">03 · WATER NETWORK</span><h3>Opposite-end irrigation</h3><div className="water-flow"><b>Tank</b><i>→</i><b>Pump</b><i>→</i><b>Main header at far end</b><i>↓</i><div className="water-rows"><span>Valve 1 → Row 1</span><span>Valve 2 → Row 2</span><span>Valve 3 → Row 3</span><span>Valve 4 → Row 4</span></div><i>Water advances far end → starting end</i></div><small>Blue line represents water pipe; wireless telemetry is shown separately in the 3D scene.</small></article>
          <article className="diagram-card"><span className="diagram-tag">04 · CONTROL LOGIC</span><h3>Autonomous workflow</h3><ol className="workflow-list"><li>Drive into central lane between crop rows 2 and 3</li><li>Detect first plant on left and right with camera</li><li>Stop; align exactly two probes at both root zones</li><li>Insert probes 5 cm and continuously read moisture</li><li>Send left/right readings and GPS to tank ESP32</li><li>Open only required zone valve; run pump</li><li>Stop on target moisture, no-flow, fault or timeout</li><li>Close valves; pump OFF; rover remains in place</li></ol></article>
        </div>
        <div className="app-preview"><div className="phone-frame"><div className="phone-top"><span>AGRIBOT AI</span><span>●●●</span></div><div className="phone-status"><b>FIELD STATUS</b><strong>Monitoring first plant pair</strong><small>Rover · stationary · Auto mode</small></div><div className="phone-readings"><div><small>LEFT MOISTURE</small><b>28%</b><em>Dry</em></div><div><small>RIGHT MOISTURE</small><b>43%</b><em>Normal</em></div></div><div className="phone-valves"><b>IRRIGATION ZONES</b><span>V1 · Closed</span><span>V2 · Open</span><span>V3 · Closed</span><span>V4 · Closed</span></div><div className="phone-actions"><button>START</button><button>STOP</button></div><small className="phone-foot">GPS pending · ESP-NOW link simulated</small></div><div className="app-description"><span className="diagram-tag">05 · FARMER MOBILE APP</span><h3>Phone-first monitoring interface</h3><p>Live rover state, dual soil readings, four valve states, pump state, GPS location, camera preview, Auto / Manual modes, emergency stop, notifications and historical sensor charts.</p><p className="app-caveat">The screen is a UI prototype. Real GPS, camera streaming, notifications and hardware commands require the ESP32 firmware and a live communication backend.</p></div></div>
      </section>\n      <section className="rover-camera" aria-label="Rover camera live preview">
        <div className="camera-heading">
          <div>
            <p className="camera-eyebrow">ROVER CAMERA · 3D SIMULATION</p>
            <h2>Live rover viewpoint</h2>
            <span className="camera-subtitle">Simulated ESP32-CAM viewpoint from the stationary monitoring position.</span>
          </div>
          <span className="camera-status camera-live"><i /> Simulation live</span>
        </div>
        <div className="camera-screen camera-simulation-screen">
          <div ref={cameraPreviewHost} className="camera-preview-host" />
          <span className="camera-feed-label">ROVER POV</span>
        </div>
        <p className="camera-note">This is a live-rendered 3D simulation from the rover's mounted camera; it does not require a physical camera stream.</p>
      </section>
      
    </main>
  );
}
