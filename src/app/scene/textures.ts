import * as THREE from "three";
import { BuildContext, canvasTexture, fbm, rng } from "./utils";

interface NoiseOptions {
  size: number;
  seed: number;
  dark: [number, number, number];
  light: [number, number, number];
  cells: [number, number, number]; // low / mid / high frequency lattice sizes (must tile)
  weights: [number, number, number];
  contrast?: number;
  grains?: number;
}

/** Tileable colour + bump map pair built from layered noise (soil, concrete, gravel, grass). */
export function noiseTextures(ctx: BuildContext, o: NoiseOptions) {
  const N = o.size;
  const heights = new Float32Array(N * N);
  let min = Infinity;
  let max = -Infinity;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      const a = fbm(u * o.cells[0], v * o.cells[0], o.seed, 3, o.cells[0]);
      const b = fbm(u * o.cells[1], v * o.cells[1], o.seed + 7, 3, o.cells[1]);
      const c = fbm(u * o.cells[2], v * o.cells[2], o.seed + 13, 2, o.cells[2]);
      const h = a * o.weights[0] + b * o.weights[1] + c * o.weights[2];
      heights[y * N + x] = h;
      if (h < min) min = h;
      if (h > max) max = h;
    }
  }
  const contrast = o.contrast ?? 1.15;
  const grains = o.grains ?? 3000;
  const random = rng(o.seed * 7 + 3);
  const grainList = Array.from({ length: grains }, () => ({ x: random() * N, y: random() * N, r: 0.5 + random() * 1.6, light: random() > 0.5, a: 0.15 + random() * 0.4 }));

  const map = canvasTexture(
    ctx,
    N,
    N,
    (g) => {
      const image = g.createImageData(N, N);
      const jitter = rng(o.seed + 99);
      for (let i = 0; i < N * N; i++) {
        const t = Math.min(1, Math.max(0, ((heights[i] - min) / (max - min) - 0.5) * contrast + 0.5));
        const j = (jitter() - 0.5) * 10;
        image.data[i * 4] = o.dark[0] + (o.light[0] - o.dark[0]) * t + j;
        image.data[i * 4 + 1] = o.dark[1] + (o.light[1] - o.dark[1]) * t + j;
        image.data[i * 4 + 2] = o.dark[2] + (o.light[2] - o.dark[2]) * t + j;
        image.data[i * 4 + 3] = 255;
      }
      g.putImageData(image, 0, 0);
      for (const grain of grainList) {
        g.fillStyle = grain.light ? `rgba(235,220,190,${grain.a * 0.55})` : `rgba(25,18,10,${grain.a})`;
        g.beginPath();
        g.arc(grain.x, grain.y, grain.r, 0, Math.PI * 2);
        g.fill();
      }
    },
    { repeat: true }
  );

  const bump = canvasTexture(
    ctx,
    N,
    N,
    (g) => {
      const image = g.createImageData(N, N);
      for (let i = 0; i < N * N; i++) {
        const v = ((heights[i] - min) / (max - min)) * 255;
        image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = v;
        image.data[i * 4 + 3] = 255;
      }
      g.putImageData(image, 0, 0);
      for (const grain of grainList) {
        g.fillStyle = grain.light ? `rgba(255,255,255,${grain.a})` : `rgba(0,0,0,${grain.a})`;
        g.beginPath();
        g.arc(grain.x, grain.y, grain.r, 0, Math.PI * 2);
        g.fill();
      }
    },
    { repeat: true, srgb: false }
  );
  return { map, bump };
}

export const soilTextures = (ctx: BuildContext) =>
  noiseTextures(ctx, { size: 512, seed: 4, dark: [70, 47, 30], light: [152, 116, 78], cells: [3, 14, 52], weights: [0.35, 0.4, 0.25], contrast: 1.5, grains: 5200 });

export const concreteTextures = (ctx: BuildContext) =>
  noiseTextures(ctx, { size: 512, seed: 21, dark: [128, 128, 122], light: [182, 181, 173], cells: [4, 16, 64], weights: [0.3, 0.3, 0.4], contrast: 1.0, grains: 2600 });

export const gravelTextures = (ctx: BuildContext) =>
  noiseTextures(ctx, { size: 512, seed: 33, dark: [110, 104, 94], light: [190, 180, 160], cells: [6, 32, 96], weights: [0.2, 0.35, 0.45], contrast: 1.7, grains: 9000 });

export const grassTextures = (ctx: BuildContext) =>
  noiseTextures(ctx, { size: 512, seed: 52, dark: [58, 92, 38], light: [112, 150, 62], cells: [4, 20, 80], weights: [0.3, 0.35, 0.35], contrast: 1.3, grains: 6000 });

/** Leaf with veins; u runs across the blade, v from stalk (0) to tip (1). */
export function leafTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 256, 512, (g, w, h) => {
    const base = g.createLinearGradient(0, h, 0, 0);
    base.addColorStop(0, "#2c5a24");
    base.addColorStop(0.5, "#3d7a2f");
    base.addColorStop(1, "#5b9b3b");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 700; i++) {
      const rad = 3 + r() * 12;
      g.fillStyle = r() > 0.5 ? `rgba(150,205,95,${0.03 + r() * 0.06})` : `rgba(18,48,14,${0.05 + r() * 0.08})`;
      g.beginPath();
      g.arc(r() * w, r() * h, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.lineCap = "round";
    for (let k = 1; k <= 11; k++) {
      const y0 = h - (k / 12) * h * 0.97;
      const reach = h * 0.14;
      for (const s of [-1, 1]) {
        g.strokeStyle = "rgba(196,228,140,0.55)";
        g.lineWidth = Math.max(1, 3.2 - k * 0.2);
        g.beginPath();
        g.moveTo(w / 2, y0);
        g.quadraticCurveTo(w / 2 + s * w * 0.26, y0 - reach * 0.2, w / 2 + s * w * 0.49, y0 - reach);
        g.stroke();
        // fine cross veins between the main veins
        g.strokeStyle = "rgba(190,225,135,0.18)";
        g.lineWidth = 1;
        for (let m = 1; m < 4; m++) {
          g.beginPath();
          g.moveTo(w / 2 + s * w * 0.08 * m, y0 - reach * 0.12 * m);
          g.lineTo(w / 2 + s * w * 0.1 * m, y0 - reach * 0.12 * m - h * 0.045);
          g.stroke();
        }
      }
    }
    const rib = g.createLinearGradient(0, h, 0, 0);
    rib.addColorStop(0, "rgba(222,238,168,0.95)");
    rib.addColorStop(1, "rgba(196,224,136,0.25)");
    g.strokeStyle = rib;
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w / 2, h * 0.03);
    g.stroke();
  });
}

const FONT = "Arial, Helvetica, sans-serif";

function leafMark(g: CanvasRenderingContext2D, x: number, y: number, s: number, color = "#2f7d43") {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y + s);
  g.bezierCurveTo(x - s * 1.1, y + s * 0.2, x - s * 0.5, y - s * 0.9, x + s * 0.9, y - s);
  g.bezierCurveTo(x + s * 1.1, y + s * 0.1, x + s * 0.5, y + s * 0.9, x, y + s);
  g.fill();
}

export function tankLabelTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 512, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#f4f7f1";
    g.beginPath();
    g.roundRect(8, 8, w - 16, h - 16, 26);
    g.fill();
    g.strokeStyle = "#2f7d43";
    g.lineWidth = 8;
    g.stroke();
    leafMark(g, 120, 118, 54);
    g.fillStyle = "#24452e";
    g.font = `800 66px ${FONT}`;
    g.textAlign = "left";
    g.fillText("AGRIBOT", 190, 140);
    g.fillStyle = "#2b78a8";
    g.font = `700 36px ${FONT}`;
    g.fillText("IRRIGATION WATER", 60, 218);
    g.fillStyle = "#6d806f";
    g.font = `600 26px ${FONT}`;
    g.fillText("CLEAN WATER ONLY · NOT FOR DRINKING", 60, 262);
  });
}

export function nameplateTexture(ctx: BuildContext, title: string, subtitle: string) {
  return canvasTexture(ctx, 256, 128, (g, w, h) => {
    g.fillStyle = "#c9d0d1";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#7d8688";
    g.lineWidth = 4;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = "#1f2a2e";
    g.textAlign = "center";
    g.font = `800 34px ${FONT}`;
    g.fillText(title, w / 2, 56);
    g.font = `600 20px ${FONT}`;
    g.fillText(subtitle, w / 2, 92);
  });
}

export function roverLogoTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 512, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    leafMark(g, 70, 80, 42, "#f4f7ed");
    g.fillStyle = "#f4f7ed";
    g.textAlign = "left";
    g.font = `800 74px ${FONT}`;
    g.fillText("AGRIBOT", 128, 104);
  });
}

export function signTexture(ctx: BuildContext, text: string) {
  return canvasTexture(ctx, 256, 128, (g, w, h) => {
    g.fillStyle = "#f2f0e6";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2f7d43";
    g.fillRect(0, 0, w, 26);
    g.fillStyle = "#24452e";
    g.textAlign = "center";
    g.font = `800 52px ${FONT}`;
    g.fillText(text, w / 2, 92);
  });
}

export function gaugeFaceTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 256, 256, (g, w, h) => {
    const c = w / 2;
    g.fillStyle = "#f7f8f4";
    g.beginPath();
    g.arc(c, c, c, 0, Math.PI * 2);
    g.fill();
    // red zone at the top of the range
    g.strokeStyle = "#c93b2c";
    g.lineWidth = 14;
    g.beginPath();
    g.arc(c, c, c - 36, Math.PI * 0.18, Math.PI * 0.45);
    g.stroke();
    g.strokeStyle = "#1c2326";
    g.fillStyle = "#1c2326";
    g.textAlign = "center";
    g.font = `700 26px ${FONT}`;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      const major = i % 2 === 0;
      g.lineWidth = major ? 5 : 2.5;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * (c - 18), c + Math.sin(a) * (c - 18));
      g.lineTo(c + Math.cos(a) * (c - (major ? 40 : 32)), c + Math.sin(a) * (c - (major ? 40 : 32)));
      g.stroke();
      if (major) g.fillText(String(i / 2), c + Math.cos(a) * (c - 66), c + Math.sin(a) * (c - 66) + 9);
    }
    g.font = `700 22px ${FONT}`;
    g.fillText("BAR", c, c + 70);
  });
}

export function levelScaleTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 64, 512, (g, w, h) => {
    g.fillStyle = "#f4f6f1";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1f2a2e";
    for (let i = 0; i <= 20; i++) {
      const y = (i / 20) * (h - 12) + 6;
      g.fillRect(i % 5 === 0 ? 8 : 26, y - 1.5, i % 5 === 0 ? 48 : 30, 3);
    }
  });
}

export function controllerLabelTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 512, 256, (g, w, h) => {
    g.fillStyle = "#e9eee7";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#285b3a";
    g.fillRect(0, 0, w, 22);
    leafMark(g, 70, 108, 34);
    g.fillStyle = "#24452e";
    g.textAlign = "left";
    g.font = `800 52px ${FONT}`;
    g.fillText("AGRIBOT", 116, 122);
    g.font = `700 30px ${FONT}`;
    g.fillStyle = "#4b6a4f";
    g.fillText("IRRIGATION CONTROLLER", 40, 186);
    g.font = `600 24px ${FONT}`;
    g.fillStyle = "#7a8d7c";
    g.fillText("ESP32 · 4-ZONE VALVE DRIVER", 40, 226);
  });
}

export function chargerScreenTexture(ctx: BuildContext) {
  return canvasTexture(ctx, 256, 160, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0b2a1c");
    bg.addColorStop(1, "#06150f");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#6be39a";
    g.textAlign = "center";
    g.font = `800 40px ${FONT}`;
    g.fillText("READY", w / 2, 70);
    g.font = `600 22px ${FONT}`;
    g.fillStyle = "#a8e9c2";
    g.fillText("ROVER DOCK", w / 2, 108);
    g.fillStyle = "#35c878";
    g.fillRect(34, 124, w - 68, 10);
  });
}
