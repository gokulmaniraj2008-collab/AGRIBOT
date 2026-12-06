"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export default function Home({ editorOnly = false }: { editorOnly?: boolean }) {
  const saveSelected3D = () => { const o=selectedObject.current; if(!o)return; try { const saved=JSON.parse(localStorage.getItem("agribot-live-3d-layout")||"{}"); saved[o.name||o.uuid]={x:o.position.x,y:o.position.y,z:o.position.z,rotation:o.rotation.y,scale:o.scale.x}; localStorage.setItem("agribot-live-3d-layout",JSON.stringify(saved)); } catch {} };
  const host = useRef<HTMLDivElement>(null);
  const cameraPreviewHost = useRef<HTMLDivElement>(null);
  const missionStatus = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"AUTO" | "MANUAL">("AUTO");
  const [systemRunning, setSystemRunning] = useState(true);
  const [manualPump, setManualPump] = useState(false);
  const [manualValves, setManualValves] = useState([false, false, false, false]);
  const [editMode, setEditMode] = useState(editorOnly);
  const [selected3D, setSelected3D] = useState("Nothing selected");
  const selectedObject = useRef<THREE.Object3D | null>(null);
  const editModeRef = useRef(false);
  editModeRef.current = editMode;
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
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.autoUpdate = true;
    // A soft studio environment gives plastic, rubber and painted metal
    // believable reflected highlights without changing the outdoor backdrop.
    const environmentGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvironment = new RoomEnvironment();
    const environmentTexture = environmentGenerator.fromScene(roomEnvironment, 0.04).texture;
    roomEnvironment.dispose();
    scene.environment = environmentTexture;
    environmentGenerator.dispose();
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
      bed.name = `Crop bed · row ${row + 1}`;
      bed.position.set(x, 0.13, 0);
      bed.castShadow = true;
      bed.receiveShadow = true;
      scene.add(bed);

      for (let i = 0; i < 17; i++) {
        const z = -12 + i * 1.5;
        const plant = new THREE.Group();
        plant.name = `Plant · row ${row + 1} · ${i + 1}`;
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
    // Reinforced tank bands, rounded shoulder and external water-level gauge.
    const tankBandMaterial = new THREE.MeshStandardMaterial({ color: "#174f70", metalness: 0.42, roughness: 0.38 });
    for (const y of [0.34, 0.92, 1.52, 2.08]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.755, 0.035, 8, 40), tankBandMaterial);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      tank.add(band);
    }
    const tankShoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.73, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.42),
      new THREE.MeshStandardMaterial({ color: "#347e9e", roughness: 0.42, metalness: 0.16 })
    );
    tankShoulder.position.y = 2.42;
    tankShoulder.scale.y = 0.42;
    tank.add(tankShoulder);
    const gaugeGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 1.72, 16),
      new THREE.MeshPhysicalMaterial({ color: "#dff8ff", transparent: true, opacity: 0.32, roughness: 0.12, transmission: 0.25 })
    );
    gaugeGlass.position.set(0.79, 1.25, -0.12);
    tank.add(gaugeGlass);
    const gaugeWater = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 1.12, 14),
      new THREE.MeshStandardMaterial({ color: "#58d8ff", emissive: "#168fc0", emissiveIntensity: 0.55, transparent: true, opacity: 0.88 })
    );
    gaugeWater.position.set(0.79, 0.94, -0.12);
    tank.add(gaugeWater);
    const gaugeCapMaterial = new THREE.MeshStandardMaterial({ color: "#d5e2e4", metalness: 0.7, roughness: 0.3 });
    for (const y of [0.38, 2.12]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.09, 16), gaugeCapMaterial);
      cap.position.set(0.79, y, -0.12);
      tank.add(cap);
    }
    const outletCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 20), tankBandMaterial);
    outletCollar.rotation.z = Math.PI / 2;
    outletCollar.position.set(0.74, 0.4, 0.0);
    tank.add(outletCollar);
    tank.name = "Water tank";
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
    // Exposed end rotor visibly spins only after the rover START signal is received.
    const motorRotor = new THREE.Group();
    const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 20), new THREE.MeshStandardMaterial({ color: "#d7e0e2", metalness: 0.75, roughness: 0.28 }));
    rotorHub.rotation.z = Math.PI / 2;
    motorRotor.add(rotorHub);
    const rotorBladeMaterial = new THREE.MeshStandardMaterial({ color: "#26343a", metalness: 0.35, roughness: 0.5 });
    for (let blade = 0; blade < 6; blade++) {
      const angle = (blade / 6) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.075), rotorBladeMaterial);
      fin.position.set(0, Math.cos(angle) * 0.2, Math.sin(angle) * 0.2);
      fin.rotation.x = -angle;
      motorRotor.add(fin);
    }
    motorRotor.position.set(-0.56, 0.65, 0);
    pump.add(motorRotor);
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
    const impellerCover = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.29, 0.12, 28),
      new THREE.MeshStandardMaterial({ color: "#4c9bb7", metalness: 0.48, roughness: 0.32 })
    );
    impellerCover.rotation.z = Math.PI / 2;
    impellerCover.position.set(0.87, 0.52, 0);
    pump.add(impellerCover);
    const pumpFeetMaterial = new THREE.MeshStandardMaterial({ color: "#30383c", metalness: 0.5, roughness: 0.5 });
    for (const x of [-0.55, 0.55]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.68), pumpFeetMaterial);
      foot.position.set(x, 0.08, 0);
      pump.add(foot);
    }
    const pressureGauge = new THREE.Group();
    const gaugeFace = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.075, 24), new THREE.MeshStandardMaterial({ color: "#edf2e9", metalness: 0.2, roughness: 0.5 }));
    gaugeFace.rotation.x = Math.PI / 2;
    pressureGauge.add(gaugeFace);
    const gaugeNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.13, 0.025), new THREE.MeshStandardMaterial({ color: "#d64a35" }));
    gaugeNeedle.position.y = 0.035;
    gaugeNeedle.rotation.z = -0.45;
    pressureGauge.add(gaugeNeedle);
    pressureGauge.position.set(0.58, 1.0, -0.27);
    pump.add(pressureGauge);
    pump.name = "Pump motor";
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
    controllerBox.name = "ESP32 controller";
    controllerBox.position.set(-9.45, 0.72, 8.1);
    controllerBox.castShadow = true;
    scene.add(controllerBox);
    const controllerLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshStandardMaterial({ color: "#35c878", emissive: "#147c43", emissiveIntensity: 0.8 }));
    controllerLed.position.set(-9.45, 0.98, 7.89);
    scene.add(controllerLed);
    const controllerAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 10), new THREE.MeshStandardMaterial({ color: "#39464a", metalness: 0.55, roughness: 0.4 }));
    controllerAntenna.position.set(-9.72, 1.62, 8.1);
    scene.add(controllerAntenna);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: "#55d7f2", emissive: "#168db1", emissiveIntensity: 0.6 }));
    antennaTip.position.set(-9.72, 1.99, 8.1);
    scene.add(antennaTip);
    // Row-by-row serpentine route through the three inter-row aisles.
    // Each aisle services the two neighboring crop rows with the paired probes.
    const routeOutbound = [
      new THREE.Vector3(8.9, 0.18, -7.0),
      new THREE.Vector3(6.4, 0.18, -7.0),
      new THREE.Vector3(6.4, 0.18, 12.0),
      new THREE.Vector3(3.2, 0.18, 12.0),
      new THREE.Vector3(3.2, 0.18, -12.0),
      new THREE.Vector3(0, 0.18, -12.0),
      new THREE.Vector3(0, 0.18, 12.0),
      new THREE.Vector3(-3.2, 0.18, 12.0),
      new THREE.Vector3(-3.2, 0.18, -12.0)
    ];
    const routePoints = [...routeOutbound, ...routeOutbound.slice(0, -1).reverse()];
    try {
      const savedRoute = JSON.parse(localStorage.getItem("agribot-live-3d-route") || "null") as Array<{x:number;y:number;z:number}> | null;
      if (savedRoute && savedRoute.length === routePoints.length) savedRoute.forEach((p, i) => routePoints[i].set(p.x, p.y, p.z));
    } catch {}
    const routeGeometry = new THREE.BufferGeometry().setFromPoints(routePoints);
    const routeLine = new THREE.Line(routeGeometry, new THREE.LineDashedMaterial({ color: "#f2c94c", dashSize: 0.42, gapSize: 0.24 }));
    routeLine.computeLineDistances();
    scene.add(routeLine);
    const routeHandles: THREE.Mesh[] = [];
    const routeHandleMaterial = new THREE.MeshStandardMaterial({color:"#fff2a8",emissive:"#d49b16",emissiveIntensity:0.5,roughness:0.35});
    routePoints.forEach((point, index) => {
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), routeHandleMaterial);
      handle.name = "ROUTE_POINT_" + index;
      handle.position.set(point.x, 0.42, point.z);
      handle.visible = editorOnly;
      scene.add(handle);
      routeHandles.push(handle);
    });
    const refreshRoute = () => {
      routeGeometry.setFromPoints(routePoints);
      routeLine.computeLineDistances();
      routePoints.forEach((point, index) => routeHandles[index].position.set(point.x, 0.42, point.z));
    };
    const saveRoute = () => {
      try { localStorage.setItem("agribot-live-3d-route", JSON.stringify(routePoints.map(p => ({x:p.x,y:p.y,z:p.z})))); } catch {}
    };
    const arrowMaterial = new THREE.MeshStandardMaterial({ color: "#f2c94c", roughness: 0.65 });
    const addRouteArrow = (x: number, z: number, direction: "down" | "up" | "right" | "left") => {
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 3), arrowMaterial);
      if (direction === "down") arrow.rotation.x = Math.PI / 2;
      if (direction === "up") arrow.rotation.x = -Math.PI / 2;
      if (direction === "right") arrow.rotation.z = -Math.PI / 2;
      if (direction === "left") arrow.rotation.z = Math.PI / 2;
      arrow.position.set(x, 0.22, z); scene.add(arrow);
    };
    addRouteArrow(3.2, 5, "down"); addRouteArrow(3.2, -5, "down");
    addRouteArrow(0, -5, "up"); addRouteArrow(0, 5, "up");
    addRouteArrow(-3.2, 5, "down"); addRouteArrow(-3.2, -5, "down");

    // Compact four-wheel field rover with camera mast and paired soil probes.
    const rover = new THREE.Group();
    const chassisMaterial = new THREE.MeshStandardMaterial({ color: "#34434a", metalness: 0.35, roughness: 0.62 });
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: "#e6a23c", metalness: 0.18, roughness: 0.48 });
    const wheelMaterial = new THREE.MeshStandardMaterial({ color: "#202629", roughness: 0.95 });
    const hubMaterial = new THREE.MeshStandardMaterial({ color: "#aeb8ba", metalness: 0.65, roughness: 0.35 });

    const lowerFrame = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.16, 1.12, 3, 0.045), chassisMaterial);
    lowerFrame.position.y = 0.48;
    lowerFrame.castShadow = true;
    rover.add(lowerFrame);
    const roverBody = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.34, 0.88, 4, 0.075), bodyMaterial);
    roverBody.position.set(0, 0.73, 0);
    roverBody.castShadow = true;
    rover.add(roverBody);
    const frontPanel = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.13, 0.12, 3, 0.035), chassisMaterial);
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

        // Raised rubber lugs give the chunky all-terrain tyres a readable tread.
        const treadMaterial = new THREE.MeshStandardMaterial({ color: "#343b3c", roughness: 0.98 });
        for (let lug = 0; lug < 12; lug++) {
          const angle = (lug / 12) * Math.PI * 2;
          const tread = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.065, 0.12, 2, 0.018), treadMaterial);
          tread.position.set(x, 0.34 + Math.sin(angle) * 0.215, z + Math.cos(angle) * 0.215);
          tread.rotation.x = angle;
          tread.castShadow = true;
          rover.add(tread);
        }

        // Small metallic wheel bolts around each visible hub face.
        const boltMaterial = new THREE.MeshStandardMaterial({ color: "#d5dcda", metalness: 0.78, roughness: 0.28 });
        const outerX = x + Math.sign(x) * 0.092;
        for (let bolt = 0; bolt < 6; bolt++) {
          const angle = (bolt / 6) * Math.PI * 2;
          const fastener = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), boltMaterial);
          fastener.position.set(outerX, 0.34 + Math.sin(angle) * 0.065, z + Math.cos(angle) * 0.065);
          rover.add(fastener);
        }
      }
    }

    // Sealed headlamps, red rear markers and a low protective front bumper.
    const lampHousingMaterial = new THREE.MeshStandardMaterial({ color: "#303a3e", metalness: 0.35, roughness: 0.52 });
    const headlampMaterial = new THREE.MeshStandardMaterial({ color: "#fff1bd", emissive: "#ffd66a", emissiveIntensity: 0.7, roughness: 0.25 });
    const rearLampMaterial = new THREE.MeshStandardMaterial({ color: "#e45c43", emissive: "#8e241b", emissiveIntensity: 0.45, roughness: 0.35 });
    for (const x of [-0.23, 0.23]) {
      const housing = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.095, 0.08, 2, 0.025), lampHousingMaterial);
      housing.position.set(x, 0.77, -0.47);
      rover.add(housing);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 10), headlampMaterial);
      lens.scale.set(1.25, 0.8, 0.48);
      lens.position.set(x, 0.77, -0.52);
      rover.add(lens);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), rearLampMaterial);
      tail.position.set(x, 0.73, 0.45);
      rover.add(tail);
    }
    const bumper = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.12, 0.15, 3, 0.035), chassisMaterial);
    bumper.position.set(0, 0.46, -0.57);
    bumper.castShadow = true;
    rover.add(bumper);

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
    for (const x of [-1.0, 1.0]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.07), chassisMaterial);
      arm.position.set(x * 0.5, 0.5, -0.48);
      rover.add(arm);
      const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.32, 12), probeMaterial);
      // Probe tips reach the soil 60 cm away from each plant stem.
      probe.position.set(x, 0.205, -0.85);
      probe.castShadow = true;
      rover.add(probe);
      soilProbes.push(probe);
    }

    // Rover starts in the parking bay on the right side, opposite the tank and pump.
    rover.name = "AGRIBOT rover";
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

    // Direct manipulation in the live 3D scene: select any visible component and drag it on the ground plane.
    const editRaycaster = new THREE.Raycaster();
    const editPointer = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const dragOffset = new THREE.Vector3();
    let draggingObject = false;
    let draggingRouteIndex: number | null = null;
    const getGroundPoint = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      editPointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      editRaycaster.setFromCamera(editPointer, camera);
      const hit = new THREE.Vector3();
      return editRaycaster.ray.intersectPlane(groundPlane, hit) ? hit : null;
    };
    const onEditPointerDown = (event: PointerEvent) => {
      if (!editModeRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      editPointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      editRaycaster.setFromCamera(editPointer, camera);
      const hits = editRaycaster.intersectObjects(scene.children, true);
      const hit = hits.find(h => {
        let root: THREE.Object3D = h.object;
        while (root.parent && root.parent !== scene) root = root.parent;
        if (root.name.startsWith("ROUTE_POINT_")) return true;
        return root !== ground && root !== topSoil && root !== routeLine;
      });
      if (!hit) return;
      let root: THREE.Object3D = hit.object;
      while (root.parent && root.parent !== scene) root = root.parent;
      if (root.name.startsWith("ROUTE_POINT_")) {
        draggingRouteIndex = Number(root.name.slice("ROUTE_POINT_".length));
        setSelected3D("Rover route - waypoint " + (draggingRouteIndex + 1));
        const p = getGroundPoint(event);
        if (p) dragOffset.copy(routePoints[draggingRouteIndex]).sub(p);
        draggingObject = true;
        controls.enabled = false;
        renderer.domElement.setPointerCapture(event.pointerId);
        event.preventDefault();
        return;
      }
      if (root === ground || root === topSoil || root === routeLine) return;
      selectedObject.current = root;
      setSelected3D(root.name || root.type);
      const p = getGroundPoint(event);
      if (p) dragOffset.copy(root.position).sub(p);
      draggingObject = true;
      controls.enabled = false;
      renderer.domElement.setPointerCapture(event.pointerId);
      event.preventDefault();
    };
    const onEditPointerMove = (event: PointerEvent) => {
      if (!editModeRef.current || !draggingObject) return;
      const p = getGroundPoint(event);
      if (!p) return;
      if (draggingRouteIndex !== null) {
        routePoints[draggingRouteIndex].x = THREE.MathUtils.clamp(p.x + dragOffset.x, -11.5, 11.5);
        routePoints[draggingRouteIndex].z = THREE.MathUtils.clamp(p.z + dragOffset.z, -18, 18);
        refreshRoute();
        return;
      }
      if (!selectedObject.current) return;
      selectedObject.current.position.x = THREE.MathUtils.clamp(p.x + dragOffset.x, -11.5, 11.5);
      selectedObject.current.position.z = THREE.MathUtils.clamp(p.z + dragOffset.z, -18, 18);
    };
    const onEditPointerUp = () => {
      if (!draggingObject) return;
      draggingObject = false;
      controls.enabled = !draggingObject;
      if (draggingRouteIndex !== null) {
        saveRoute();
        draggingRouteIndex = null;
        return;
      }
      if (selectedObject.current) {
        const o = selectedObject.current;
        try {
          const raw = localStorage.getItem("agribot-live-3d-layout") || "{}";
          const saved = JSON.parse(raw) as Record<string, {x:number;y:number;z:number;rotation:number;scale:number}>;
          saved[o.name || o.uuid] = {x:o.position.x,y:o.position.y,z:o.position.z,rotation:o.rotation.y,scale:o.scale.x};
          localStorage.setItem("agribot-live-3d-layout", JSON.stringify(saved));
        } catch {}
      }
    };
    renderer.domElement.addEventListener("pointerdown", onEditPointerDown);
    renderer.domElement.addEventListener("pointermove", onEditPointerMove);
    renderer.domElement.addEventListener("pointerup", onEditPointerUp);
    renderer.domElement.addEventListener("pointercancel", onEditPointerUp);

    const applySavedLayout = () => {
      try {
        const saved = JSON.parse(localStorage.getItem("agribot-live-3d-layout") || "{}") as Record<string, {x:number;y:number;z:number;rotation:number;scale:number}>;
        scene.traverse(o => {
          const v = saved[o.name];
          if (!v) return;
          o.position.set(v.x, v.y, v.z);
          o.rotation.y = v.rotation;
          o.scale.setScalar(v.scale);
        });
      } catch {}
    };
    applySavedLayout();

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
    // Check only the first and last plant positions in each row pair, then return
    // to the starting end of the field to wait for irrigation water to arrive.
    const entryRoute: THREE.Vector3[] = [
      new THREE.Vector3(6.4, 0.02, -7.0),
      new THREE.Vector3(6.4, 0.02, 12.0),
      new THREE.Vector3(3.2, 0.02, 12.0),
      new THREE.Vector3(3.2, 0.02, -12.0),
      new THREE.Vector3(0, 0.02, -12.0),
      new THREE.Vector3(0, 0.02, 12.0),
      new THREE.Vector3(-3.2, 0.02, 12.0),
      new THREE.Vector3(-3.2, 0.02, -12.0)
    ];
    const inspectionCheckpoint = [false, true, true, true, true, true, true, true, true];
    const returnRoute = [...entryRoute.slice(0, -1).reverse(), new THREE.Vector3(8.9, 0.02, -7.0)];
    let waypoint = 0;
    let missionPhase: "moving" | "lowering" | "monitoring" | "signaling" | "retracting" | "watering" | "returning" | "complete" = "moving";
    let phaseTime = 0;
    // At every checkpoint, both probes can detect dry soil so both
    // neighboring row zones are irrigated together when both sides need water.
    let leftMoisture = 28;
    let rightMoisture = 30;
    const rowMoisture = [28, 30, 28, 30];
    let pumpRunning = false;
    let roverStopped = false;
    let wateringElapsed = 0;
    const roverSpeed = 1.35;
    const valveOn = [false, false, false, false];
    const waterMaterial = new THREE.MeshStandardMaterial({ color: "#62d8ff", emissive: "#138fc4", emissiveIntensity: 1.35, transparent: true, opacity: 0.95 });
    // Animate water from the tank through the pump and shared header,
    // then through only the selected valve and its own row lateral.
    const flowPaths = branchXs.map((x) => new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7.37, 0.62, 6.2),
      new THREE.Vector3(-7.15, 0.62, 6.2),
      new THREE.Vector3(-7.15, 0.62, 7.95),
      new THREE.Vector3(-7.85, 0.62, 8.5),
      new THREE.Vector3(-6.52, 0.72, 8.5),
      new THREE.Vector3(-6.2, 0.72, 8.5),
      new THREE.Vector3(-6.2, 0.72, -15.0),
      new THREE.Vector3(x, 0.72, -15.0),
      new THREE.Vector3(x, 0.72, -12.5),
      new THREE.Vector3(x + 0.55, 0.34, -12.0),
      new THREE.Vector3(x + 0.55, 0.34, 12.0)
    ], false, "centripetal"));
    const flowParticles: { mesh: THREE.Mesh; row: number; offset: number }[] = [];
    flowPaths.forEach((path, row) => {
      for (let i = 0; i < 14; i++) {
        const particle = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), waterMaterial);
        particle.position.copy(path.getPointAt(i / 14));
        particle.visible = false;
        scene.add(particle);
        flowParticles.push({ mesh: particle, row, offset: i / 14 });
      }
    });
    const pumpLampMaterial = new THREE.MeshStandardMaterial({ color: "#35c878", emissive: "#147c43", emissiveIntensity: 0.8 });
    const pumpLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), pumpLampMaterial);
    pumpLamp.position.set(-7.15, 1.12, 8.5); scene.add(pumpLamp);
    const signalMaterial = new THREE.LineDashedMaterial({ color: "#37c8ee", dashSize: 0.28, gapSize: 0.16, transparent: true, opacity: 0.9 });
    const wirelessSignal = new THREE.Line(new THREE.BufferGeometry().setFromPoints([rover.position.clone(), new THREE.Vector3(-9.45, 1.0, 8.1)]), signalMaterial);
    wirelessSignal.computeLineDistances(); wirelessSignal.visible = false; scene.add(wirelessSignal);
    const signalPulseMaterial = new THREE.MeshStandardMaterial({ color: "#7beaff", emissive: "#27cfff", emissiveIntensity: 3.2 });
    const signalPulses = Array.from({ length: 4 }, () => {
      const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), signalPulseMaterial);
      pulse.visible = false; scene.add(pulse); return pulse;
    });
    const controllerLedMaterial = controllerLed.material as THREE.MeshStandardMaterial;
    const updateMissionStatus = (message: string) => { if (missionStatus.current) missionStatus.current.textContent = message; };
    updateMissionStatus("ENDPOINT CHECK · Rover checks only the first and last plant in every row");
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      if (systemRunningRef.current && !editModeRef.current) phaseTime += delta;
      if (!systemRunningRef.current) {
        pumpRunning = false; valveOn.fill(false);
        flowParticles.forEach(({ mesh }) => { mesh.visible = false; });
        updateMissionStatus("SYSTEM PAUSED · Pump OFF · all valves CLOSED · rover held stationary");
      }

      if (missionPhase === "moving" && systemRunningRef.current && !editModeRef.current) {
        const target = entryRoute[waypoint];
        const dx = target.x - rover.position.x, dz = target.z - rover.position.z;
        const distance = Math.hypot(dx, dz), step = Math.min(roverSpeed * delta, distance);
        if (distance > 0.0001) {
          rover.rotation.y = Math.atan2(-dx, -dz);
          rover.position.x += dx / distance * step; rover.position.z += dz / distance * step;
          roverWheels.forEach((wheel) => { wheel.rotation.x += step / 0.22; });
        }
        if (distance <= step + 0.0001) {
          rover.position.copy(target);
          if (inspectionCheckpoint[waypoint]) {
            // Face inward at the field edge; probe tips reach the soil beside plants.
            rover.rotation.y = target.z < 0 ? Math.PI : 0;
            missionPhase = "lowering";
            phaseTime = 0;
            updateMissionStatus("PLANT CHECKPOINT · Rover stopped in the aisle with safe plant clearance · lowering both 5 cm probes");
          } else {
            waypoint += 1;
            phaseTime = 0;
          }
        }
      } else if (missionPhase === "lowering" && systemRunningRef.current) {
        const t = Math.min(phaseTime / 0.35, 1);
        // 7 cm actuator travel places the 32 cm probe tip 5 cm below soil level.
        soilProbes.forEach((probe) => { probe.position.y = 0.205 - 0.07 * t; });
        if (t >= 1) { missionPhase = "monitoring"; phaseTime = 0; }
      } else if (missionPhase === "monitoring" && systemRunningRef.current) {
        leftMoisture = 28 + Math.round(2 * Math.sin(clock.elapsedTime * 0.18 + waypoint));
        rightMoisture = 30 + Math.round(2 * Math.sin(clock.elapsedTime * 0.14 + waypoint));
        const aisleX = rover.position.x;
        const adjacentRows = aisleX > 1.5 ? [2, 3] : aisleX < -1.5 ? [0, 1] : [1, 2];
        rowMoisture[adjacentRows[0]] = leftMoisture;
        rowMoisture[adjacentRows[1]] = rightMoisture;
        if (phaseTime >= 0.8) {
          const aisleX = rover.position.x;
          const adjacentRows = aisleX > 1.5 ? [2, 3] : aisleX < -1.5 ? [0, 1] : [1, 2];
          valveOn.fill(false);
          if (leftMoisture < 35) valveOn[adjacentRows[0]] = true;
          if (rightMoisture < 35) valveOn[adjacentRows[1]] = true;
          pumpRunning = valveOn.some(Boolean);
          phaseTime = 0;
          if (pumpRunning) {
            missionPhase = "signaling";
            roverStopped = true;
            wirelessSignal.visible = true;
            signalPulses.forEach((pulse) => { pulse.visible = true; });
            phaseTime = 0;
            updateMissionStatus("DRY SOIL DETECTED · Rover sending wireless START signal to the tank-side pump controller");
          } else {
            missionPhase = "retracting";
            updateMissionStatus("MOISTURE OK · No water needed here · retracting probes");
          }
        }
      } else if (missionPhase === "signaling" && systemRunningRef.current) {
        const signalProgress = Math.min(phaseTime / 1.35, 1);
        const signalStart = rover.position.clone().add(new THREE.Vector3(0, 1.5, 0));
        const signalEnd = new THREE.Vector3(-9.45, 1.0, 8.1);
        wirelessSignal.geometry.setFromPoints([signalStart, signalEnd]);
        wirelessSignal.computeLineDistances();
        signalPulses.forEach((pulse, index) => {
          const travel = (signalProgress * 1.25 - index * 0.18 + 1.0) % 1;
          pulse.position.copy(signalStart).lerp(signalEnd, travel);
          pulse.scale.setScalar(0.75 + 0.45 * Math.sin(clock.elapsedTime * 12 + index));
        });
        controllerLedMaterial.color.set(signalProgress > 0.82 ? "#7bffb1" : "#35c878");
        controllerLedMaterial.emissive.set("#25e987");
        controllerLedMaterial.emissiveIntensity = 0.8 + 2.8 * Math.abs(Math.sin(clock.elapsedTime * 15));
        if (signalProgress >= 1) {
          wirelessSignal.visible = false;
          signalPulses.forEach((pulse) => { pulse.visible = false; });
          controllerLedMaterial.color.set("#35c878");
          controllerLedMaterial.emissiveIntensity = 0.8;
          pumpRunning = true;
          wateringElapsed = 0;
          phaseTime = 0;
          missionPhase = "watering";
          updateMissionStatus("PUMP START SIGNAL RECEIVED · Tank-side motor ON · water flowing through the selected row zone(s)");
        }
      } else if (missionPhase === "retracting" && systemRunningRef.current) {
        const t = Math.min(phaseTime / 0.3, 1);
        soilProbes.forEach((probe) => { probe.position.y = 0.135 + 0.07 * t; });
        if (t >= 1) {
          soilProbes.forEach((probe) => { probe.position.y = 0.205; });
          waypoint += 1; phaseTime = 0;
          if (waypoint >= entryRoute.length) {
            roverStopped = false;
            missionPhase = "returning";
            waypoint = 0;
            updateMissionStatus("ALL ROW CHECKPOINTS COMPLETE · Returning to parking");
          } else {
            missionPhase = "moving";
            updateMissionStatus("PROBES RETRACTED · Moving to the next row's first/last plant checkpoint");
          }
        }
      } else if (missionPhase === "watering" && systemRunningRef.current) {
        wateringElapsed += delta;
        flowParticles.forEach(({ mesh, row, offset }) => {
          mesh.visible = pumpRunning && valveOn[row];
          const progress = (offset + wateringElapsed * 0.18) % 1;
          mesh.position.copy(flowPaths[row].getPointAt(progress));
          mesh.scale.setScalar(0.85 + 0.22 * Math.sin(wateringElapsed * 7 + offset * 18));
        });
        if (wateringElapsed >= 5) {
          valveOn.fill(false); pumpRunning = false;
          flowParticles.forEach(({ mesh }) => { mesh.visible = false; });
          missionPhase = "retracting";
          phaseTime = 0;
          updateMissionStatus("ZONE IRRIGATION COMPLETE · Valve closed · retracting probes before the next checkpoint");
        }
      } else if (missionPhase === "returning" && systemRunningRef.current) {
        const target = returnRoute[waypoint];
        const dx = target.x - rover.position.x, dz = target.z - rover.position.z;
        const distance = Math.hypot(dx, dz), step = Math.min(roverSpeed * delta, distance);
        if (distance > 0.0001) {
          rover.rotation.y = Math.atan2(-dx, -dz);
          rover.position.x += dx / distance * step; rover.position.z += dz / distance * step;
          roverWheels.forEach((wheel) => { wheel.rotation.x += step / 0.22; });
        }
        if (distance <= step + 0.0001) {
          rover.position.copy(target);
          waypoint += 1;
          if (waypoint >= returnRoute.length) {
            missionPhase = "complete";
            updateMissionStatus("MISSION COMPLETE · Rover safely returned to the parking bay");
          }
        }
      }

      valveStatusLamps.forEach((lamp, i) => {
        const material = lamp.material as THREE.MeshStandardMaterial;
        material.color.set(valveOn[i] ? "#43df83" : "#aab5aa");
        material.emissive.set(valveOn[i] ? "#16a85c" : "#263126");
        material.emissiveIntensity = valveOn[i] ? 1.8 : 0.2;
      });
      if (pumpRunning) motorRotor.rotation.x += delta * 22;
      pumpLampMaterial.color.set(pumpRunning ? "#45e68c" : "#35c878");
      pumpLampMaterial.emissive.set(pumpRunning ? "#16c96b" : "#147c43");
      pumpLampMaterial.emissiveIntensity = pumpRunning ? 2.2 : 0.8;
      if (wirelessSignal.visible && roverStopped) {
        wirelessSignal.geometry.setFromPoints([rover.position.clone().add(new THREE.Vector3(0, 1.5, 0)), new THREE.Vector3(-9.45, 1.0, 8.1)]);
        wirelessSignal.computeLineDistances();
      }
      controls.enabled = !draggingObject;
      controls.update();
      renderer.render(scene, camera);
      if (previewRenderer) previewRenderer.render(scene, roverCamera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onEditPointerDown);
      renderer.domElement.removeEventListener("pointermove", onEditPointerMove);
      renderer.domElement.removeEventListener("pointerup", onEditPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onEditPointerUp);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      environmentTexture.dispose();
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
        <div className="brand" aria-label="AGRIBOT home">
          <svg className="brand-mark" viewBox="0 0 48 48" role="img" aria-label="AGRIBOT logo">
            <rect x="2" y="2" width="44" height="44" rx="14" fill="#285b3a" />
            <path d="M13 30.5 18.2 16h4.1l5.2 14.5h-4l-1-3.2h-6.5l-1 3.2H13Zm7.3-6.3h4.2l-2.1-6.5-2.1 6.5Z" fill="#f4f7ed"/>
            <path d="M28 14.5c5.5-.2 9.3 2.4 9.3 7.1 0 4.5-3.8 7.3-9.3 7.3v-3.4c3.5 0 5.4-1.2 5.4-3.9 0-2.6-1.9-3.7-5.4-3.7v-3.4Z" fill="#a8d67c"/>
            <path d="M28.3 14.3c.3-4 3.5-6.4 8-6.4-.1 4.5-2.6 7.4-7.2 7.9" fill="none" stroke="#a8d67c" strokeWidth="2.1" strokeLinecap="round"/>
            <circle cx="12" cy="36" r="1.6" fill="#a8d67c"/><circle cx="36" cy="36" r="1.6" fill="#a8d67c"/>
          </svg>
          <span className="brand-word">AGRIBOT</span>
        </div>
        <div className="heading-copy">
          <p>AGRIBOT · AUTONOMOUS FIELD SYSTEM</p>
          <h1>Precision farming, in 3D</h1>
          <span>A living digital twin of a sensor-guided irrigation field.</span>
        </div>
        {editorOnly ? <a href="/" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",padding:"11px 16px",borderRadius:10,background:"#285b3a",color:"#fff",fontSize:11,fontWeight:800,textDecoration:"none",whiteSpace:"nowrap"}}>← Back to field</a> : <a href="/edit" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",padding:"11px 16px",borderRadius:10,background:"#285b3a",color:"#fff",fontSize:11,fontWeight:800,textDecoration:"none",whiteSpace:"nowrap",boxShadow:"0 5px 14px rgba(40,91,58,.16)"}}>✎ Edit Everything</a>}
      </header>
      <section className="field-stage" aria-label="Interactive 3D agricultural field">
        <div ref={host} className="three-host" />
        <div className="scene-hud" aria-label="Field simulation details">
          <div className="scene-live"><i /> LIVE FIELD SIMULATION</div>
          <div className="scene-stats">
            <span><b>04</b><small>crop rows</small></span>
            <span><b>68</b><small>plants</small></span>
            <span><b>04</b><small>smart zones</small></span>
          </div>
        </div>
        <div className="field-hint">DRAG TO ROTATE <i /> PINCH OR SCROLL TO ZOOM</div>
      </section>
      {editorOnly && <section style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(250px,320px)",gap:14,alignItems:"start",padding:"14px",border:"1px solid #d3e0cf",borderRadius:16,background:"#f9fcf6",boxShadow:"0 12px 30px #35533012"}}>
        <div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginBottom:10}}>
            <button onClick={()=>setEditMode(v=>!v)} style={{border:0,borderRadius:9,padding:"10px 13px",background:editMode?"#285b3a":"#e5eee0",color:editMode?"#fff":"#285b3a",fontWeight:800,fontSize:11}}>{editMode?"Object editing: ON":"Object editing: OFF · Orbit view"}</button>
            <button onClick={()=>{localStorage.removeItem("agribot-live-3d-route");window.location.reload();}} style={{border:"1px solid #dce6d8",borderRadius:9,padding:"10px 13px",background:"#fff",color:"#8b4438",fontWeight:800,fontSize:11}}>Reset Rover Route</button>
            <button onClick={()=>{localStorage.removeItem("agribot-live-3d-layout");localStorage.removeItem("agribot-live-3d-route");window.location.reload();}} style={{border:"1px solid #dce6d8",borderRadius:9,padding:"10px 13px",background:"#fff",color:"#8b4438",fontWeight:800,fontSize:11}}>Reset All</button>
          </div>
          <p style={{fontSize:11,color:"#617663",lineHeight:1.6,margin:"0 0 6px"}}>{editMode?"Drag a glowing yellow route waypoint to redraw the rover path, or tap and drag field objects. Switch editing OFF to orbit the scene.":"Orbit and zoom the 3D field; switch object editing ON to edit objects and rover route waypoints."}</p>
          <p style={{fontSize:10,color:"#819180",margin:0}}>Changes save in this browser and also appear on the main 3D field on this device.</p>
        </div>
        <div style={{border:"1px solid #dce6d8",borderRadius:12,padding:12,background:"#fff"}}>
          <div style={{fontSize:10,fontWeight:900,letterSpacing:".12em",color:"#718773",marginBottom:5}}>SELECTED 3D OBJECT</div>
          <div style={{fontSize:14,fontWeight:900,color:"#285b3a",marginBottom:10}}>{selected3D}</div>
          {selectedObject.current ? <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:9}}>
            <label style={{fontSize:10,color:"#718773"}}>X position<input key={selected3D+"x"} type="number" step=".1" defaultValue={selectedObject.current.position.x.toFixed(2)} onChange={e=>{if(selectedObject.current){selectedObject.current.position.x=Number(e.target.value);saveSelected3D();}}} style={editorInput}/></label>
            <label style={{fontSize:10,color:"#718773"}}>Z position<input key={selected3D+"z"} type="number" step=".1" defaultValue={selectedObject.current.position.z.toFixed(2)} onChange={e=>{if(selectedObject.current){selectedObject.current.position.z=Number(e.target.value);saveSelected3D();}}} style={editorInput}/></label>
            <label style={{fontSize:10,color:"#718773",gridColumn:"1 / -1"}}>Rotation · {Math.round((selectedObject.current.rotation.y*180/Math.PI+360)%360)}°<input type="range" min="0" max="6.283" step=".05" defaultValue={selectedObject.current.rotation.y} onChange={e=>{if(selectedObject.current){selectedObject.current.rotation.y=Number(e.target.value);saveSelected3D();}}} style={{width:"100%"}}/></label>
            <label style={{fontSize:10,color:"#718773",gridColumn:"1 / -1"}}>Scale · {selectedObject.current.scale.x.toFixed(2)}×<input type="range" min=".5" max="2" step=".05" defaultValue={selectedObject.current.scale.x} onChange={e=>{if(selectedObject.current){selectedObject.current.scale.setScalar(Number(e.target.value));saveSelected3D();}}} style={{width:"100%"}}/></label>
          </div> : <p style={{fontSize:11,color:"#819180",margin:0}}>Turn object editing ON and tap a tank, pump, rover, crop bed, plant, valve or controller in the 3D scene.</p>}
        </div>
      </section>}
      {!editorOnly && <section className="rover-camera" aria-label="Rover camera live preview">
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
      </section>}
    </main>
  );
}

const editorInput: React.CSSProperties = {display:"block",width:"100%",boxSizing:"border-box",marginTop:5,padding:"8px",border:"1px solid #dce6d8",borderRadius:7,background:"#fff",color:"#294b32",fontSize:12};
