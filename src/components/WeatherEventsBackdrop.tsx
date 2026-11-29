import React, { useEffect, useRef } from 'react';
import type { AlertSeverity, WeatherConditions } from '../types/climate';

export interface WeatherEventsBackdropProps {
  weather: WeatherConditions;
  severity: AlertSeverity;
  floorElevationM: number;
  animationsEnabled: boolean;
  className?: string;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface EventPalette {
  waveBack: RgbColor;
  waveMid: RgbColor;
  waveFront: RgbColor;
  waveCrest: RgbColor;
  windColor: RgbColor;
  rainColor: RgbColor;
  cloudTint: RgbColor;
  cloudAlpha: number;
  mistAlpha: number;
}

const PALETTES: Record<AlertSeverity, EventPalette> = {
  normal: {
    waveBack: { r: 12, g: 82, b: 148 },
    waveMid: { r: 16, g: 112, b: 184 },
    waveFront: { r: 10, g: 64, b: 118 },
    waveCrest: { r: 165, g: 228, b: 255 },
    windColor: { r: 186, g: 230, b: 253 },
    rainColor: { r: 196, g: 235, b: 255 },
    cloudTint: { r: 165, g: 215, b: 255 },
    cloudAlpha: 0.22,
    mistAlpha: 0.08,
  },
  attention: {
    waveBack: { r: 138, g: 72, b: 16 },
    waveMid: { r: 182, g: 98, b: 22 },
    waveFront: { r: 108, g: 52, b: 12 },
    waveCrest: { r: 254, g: 215, b: 138 },
    windColor: { r: 253, g: 224, b: 171 },
    rainColor: { r: 254, g: 236, b: 204 },
    cloudTint: { r: 245, g: 174, b: 84 },
    cloudAlpha: 0.28,
    mistAlpha: 0.16,
  },
  critical: {
    waveBack: { r: 118, g: 18, b: 36 },
    waveMid: { r: 164, g: 26, b: 50 },
    waveFront: { r: 86, g: 12, b: 26 },
    waveCrest: { r: 254, g: 188, b: 194 },
    windColor: { r: 254, g: 205, b: 211 },
    rainColor: { r: 245, g: 218, b: 226 },
    cloudTint: { r: 220, g: 72, b: 92 },
    cloudAlpha: 0.34,
    mistAlpha: 0.22,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(curr: RgbColor, target: RgbColor, t: number): void {
  curr.r = lerp(curr.r, target.r, t);
  curr.g = lerp(curr.g, target.g, t);
  curr.b = lerp(curr.b, target.b, t);
}

function rgbStr(c: RgbColor, alpha = 1): string {
  const r = Math.round(c.r);
  const g = Math.round(c.g);
  const b = Math.round(c.b);
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

// Pre-rendered offscreen sprites for realistic optics at low CPU cost
function createCloudSprite(tint: RgbColor): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const puffs = [
    { x: 128, y: 68, rx: 92, ry: 44, a: 0.45 },
    { x: 78, y: 74, rx: 64, ry: 34, a: 0.38 },
    { x: 178, y: 72, rx: 68, ry: 35, a: 0.38 },
    { x: 108, y: 52, rx: 56, ry: 32, a: 0.35 },
    { x: 152, y: 54, rx: 52, ry: 30, a: 0.32 },
  ];

  for (const p of puffs) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, p.ry / p.rx);
    const g = ctx.createRadialGradient(0, -6, 4, 0, 0, p.rx);
    g.addColorStop(0, rgbStr(tint, p.a));
    g.addColorStop(0.55, rgbStr(tint, p.a * 0.45));
    g.addColorStop(1, rgbStr(tint, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return c;
}

function createHailSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 28;
  const ctx = c.getContext('2d')!;

  // Soft icy glow halo
  const halo = ctx.createRadialGradient(14, 14, 2, 14, 14, 13);
  halo.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
  halo.addColorStop(0.5, 'rgba(186, 230, 253, 0.18)');
  halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 28, 28);

  // Faceted translucent ice stone polygon
  ctx.save();
  ctx.translate(14, 14);
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6.5, -3.5);
  ctx.lineTo(7, 3.5);
  ctx.lineTo(1, 8);
  ctx.lineTo(-6, 5);
  ctx.lineTo(-7.2, -2);
  ctx.closePath();

  const iceGrad = ctx.createLinearGradient(-6, -8, 6, 8);
  iceGrad.addColorStop(0, '#ffffff');
  iceGrad.addColorStop(0.45, '#dbeafe');
  iceGrad.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = iceGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Internal specular facet glint
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-2, -5.5);
  ctx.lineTo(2.5, -3);
  ctx.lineTo(-0.5, 0);
  ctx.lineTo(-4, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  return c;
}

interface CloudBank {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  depth: number;
  alpha: number;
}

interface RainDrop {
  x: number;
  y: number;
  depth: number; // 0 = far, 1 = mid, 2 = near
  len: number;
  speed: number;
  alpha: number;
}

interface WaterSplash {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  maxRadius: number;
  isHail: boolean;
}

interface HailStone {
  x: number;
  y: number;
  size: number;
  speed: number;
  angle: number;
  spin: number;
  depth: number;
}

interface WindGust {
  x: number;
  y: number;
  len: number;
  amp: number;
  freq: number;
  speed: number;
  phase: number;
  alpha: number;
  width: number;
}

interface WindMote {
  x: number;
  y: number;
  size: number;
  speed: number;
  phase: number;
  alpha: number;
}

interface LightningBolt {
  points: { x: number; y: number }[];
  branches: { x: number; y: number }[][];
  cloudX: number;
  cloudY: number;
  alpha: number;
  flickerPhase: number;
}

function buildRealisticBolt(width: number, height: number, seed: number): LightningBolt {
  const startX = width * (0.14 + ((seed * 37.3) % 72) / 100);
  const startY = height * 0.04;
  const maxY = height * (0.44 + ((seed * 19.1) % 24) / 100);
  const segments = 12;

  const points: { x: number; y: number }[] = [{ x: startX, y: startY }];
  let cx = startX;
  let cy = startY;

  for (let i = 1; i <= segments; i += 1) {
    const stepFrac = i / segments;
    const jitter =
      Math.sin(seed * 17.3 + i * 5.7) * 32 + Math.cos(seed * 9.1 + i * 11.3) * 14;
    cx += jitter;
    cy = startY + stepFrac * (maxY - startY);
    points.push({ x: cx, y: cy });
  }

  const branches: { x: number; y: number }[][] = [];
  const forkIndices = [3, 6, 8];
  for (let f = 0; f < forkIndices.length; f += 1) {
    const origin = points[forkIndices[f]];
    if (!origin) continue;
    const dir = (f + Math.floor(seed)) % 2 === 0 ? 1 : -1;
    const branch: { x: number; y: number }[] = [origin];
    let bx = origin.x;
    let by = origin.y;
    const bSegs = 4 - (f % 2);
    for (let s = 1; s <= bSegs; s += 1) {
      bx += dir * (16 + s * 8) + Math.sin(seed * 7 + s * 6) * 10;
      by += 22 + s * 9;
      branch.push({ x: bx, y: by });
    }
    branches.push(branch);
  }

  return {
    points,
    branches,
    cloudX: startX,
    cloudY: height * 0.1,
    alpha: 1.0,
    flickerPhase: 0,
  };
}

export const WeatherEventsBackdrop: React.FC<WeatherEventsBackdropProps> = ({
  weather,
  severity,
  floorElevationM,
  animationsEnabled,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = !animationsEnabled;
  const stateRef = useRef({ weather, severity, floorElevationM });

  useEffect(() => {
    stateRef.current = { weather, severity, floorElevationM };
  }, [weather, severity, floorElevationM]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(window.innerWidth, 320);
    let height = Math.max(window.innerHeight, 320);

    const resize = () => {
      width = Math.max(window.innerWidth, 320);
      height = Math.max(window.innerHeight, 320);
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-rendered cloud sprites per severity + glossy hail sprite (zero per-frame gradient allocations)
    const cloudSprites: Record<AlertSeverity, HTMLCanvasElement> = {
      normal: createCloudSprite(PALETTES.normal.cloudTint),
      attention: createCloudSprite(PALETTES.attention.cloudTint),
      critical: createCloudSprite(PALETTES.critical.cloudTint),
    };
    const hailSprite = createHailSprite();

    // 1. Atmospheric drifting cloud banks (upper canopy, zero landscape)
    const CLOUD_COUNT = 14;
    const clouds: CloudBank[] = Array.from({ length: CLOUD_COUNT }, (_, i) => {
      const depth = i % 3; // 0 far, 1 mid, 2 near
      return {
        x: ((i * 29.7) % 130) / 100 - 0.15,
        y: -0.04 + (i % 5) * 0.065 + depth * 0.015,
        w: 280 + (i % 4) * 115 + depth * 65,
        h: 115 + (i % 3) * 38 + depth * 22,
        speed: 14 + depth * 12 + (i % 4) * 5,
        depth,
        alpha: 0.45 + depth * 0.18,
      };
    });

    // 2. Three-layer parallax rainfall pool (far, mid, near foreground streaks)
    const MAX_RAIN = 260;
    const rainPool: RainDrop[] = Array.from({ length: MAX_RAIN }, (_, i) => {
      const depth = i < 110 ? 0 : i < 210 ? 1 : 2;
      return {
        x: ((i * 97.31) % 100) / 100,
        y: ((i * 53.17) % 100) / 100,
        depth,
        len: depth === 0 ? 12 + (i % 4) * 2.5 : depth === 1 ? 22 + (i % 5) * 4 : 36 + (i % 5) * 6,
        speed: depth === 0 ? 390 + (i % 6) * 30 : depth === 1 ? 610 + (i % 7) * 45 : 880 + (i % 6) * 65,
        alpha: depth === 0 ? 0.16 : depth === 1 ? 0.34 : 0.56,
      };
    });

    // 3. Water-surface rain & hail impact ripples/splashes
    const MAX_SPLASHES = 46;
    const splashes: WaterSplash[] = [];

    // 4. Glossy multi-faceted hailstone pool
    const MAX_HAIL = 72;
    const hailPool: HailStone[] = Array.from({ length: MAX_HAIL }, (_, i) => {
      const depth = i % 3;
      return {
        x: ((i * 83.71) % 100) / 100,
        y: ((i * 41.29) % 100) / 100,
        size: (depth === 0 ? 6 : depth === 1 ? 9.5 : 13.5) + (i % 3) * 1.4,
        speed: 520 + depth * 145 + (i % 5) * 48,
        angle: i * 0.9,
        spin: (i % 2 === 0 ? 1 : -1) * (3.5 + (i % 4) * 1.1),
        depth,
      };
    });

    // 5. Layered wind gusts + airborne mist motes
    const MAX_WIND = 24;
    const windPool: WindGust[] = Array.from({ length: MAX_WIND }, (_, i) => ({
      x: ((i * 61.9) % 130) / 100 - 0.15,
      y: 0.08 + ((i * 37.3) % 74) / 100,
      len: 120 + (i % 6) * 46,
      amp: 5 + (i % 4) * 3.2,
      freq: 0.012 + (i % 3) * 0.005,
      speed: 140 + (i % 7) * 38,
      phase: i * 1.37,
      alpha: 0.12 + (i % 4) * 0.055,
      width: 1.0 + (i % 3) * 0.55,
    }));

    const MAX_MOTES = 44;
    const motes: WindMote[] = Array.from({ length: MAX_MOTES }, (_, i) => ({
      x: ((i * 71.3) % 100) / 100,
      y: 0.12 + ((i * 43.7) % 76) / 100,
      size: 1.2 + (i % 3) * 0.75,
      speed: 95 + (i % 6) * 34,
      phase: i * 1.9,
      alpha: 0.16 + (i % 4) * 0.06,
    }));

    const initPal = PALETTES[stateRef.current.severity];
    const pal: EventPalette = {
      waveBack: { ...initPal.waveBack },
      waveMid: { ...initPal.waveMid },
      waveFront: { ...initPal.waveFront },
      waveCrest: { ...initPal.waveCrest },
      windColor: { ...initPal.windColor },
      rainColor: { ...initPal.rainColor },
      cloudTint: { ...initPal.cloudTint },
      cloudAlpha: initPal.cloudAlpha,
      mistAlpha: initPal.mistAlpha,
    };

    let smoothRiverM = stateRef.current.weather.riverLevelM;
    let smoothWind = stateRef.current.weather.windKmh;
    let smoothRain = stateRef.current.weather.rainMmH;
    let lightningFlash = 0;
    let lightningCooldown = 2.1;
    let activeBolt: LightningBolt | null = null;
    let elapsed = 0;
    let lastTime = performance.now();
    let timerId = 0;
    let disposed = false;

    const spawnSplash = (x: number, y: number, isHail: boolean) => {
      if (splashes.length >= MAX_SPLASHES) {
        splashes.shift();
      }
      splashes.push({
        x,
        y,
        age: 0,
        maxAge: isHail ? 0.55 : 0.48,
        maxRadius: isHail ? 24 : 15,
        isHail,
      });
    };

    const drawFrame = (dt: number) => {
      const { weather: w, severity: sev, floorElevationM: floorM } = stateRef.current;
      const targetPal = PALETTES[sev];
      const ease = prefersReducedMotion ? 1 : 1 - Math.exp(-5.5 * dt);

      lerpRgb(pal.waveBack, targetPal.waveBack, ease);
      lerpRgb(pal.waveMid, targetPal.waveMid, ease);
      lerpRgb(pal.waveFront, targetPal.waveFront, ease);
      lerpRgb(pal.waveCrest, targetPal.waveCrest, ease);
      lerpRgb(pal.windColor, targetPal.windColor, ease);
      lerpRgb(pal.rainColor, targetPal.rainColor, ease);
      pal.cloudAlpha = lerp(pal.cloudAlpha, targetPal.cloudAlpha, ease);
      pal.mistAlpha = lerp(pal.mistAlpha, targetPal.mistAlpha, ease);

      smoothRiverM = lerp(smoothRiverM, w.riverLevelM, ease);
      smoothWind = lerp(smoothWind, w.windKmh, ease);
      smoothRain = lerp(smoothRain, w.rainMmH, ease);

      const windNorm = Math.min(1.3, smoothWind / 90);
      const rainNorm = Math.min(1.25, smoothRain / 90);
      const levelNorm = Math.max(0, Math.min(1, (smoothRiverM - 0.5) / 5.0));
      const waterTopY = height - height * (0.075 + levelNorm * 0.31);

      ctx.clearRect(0, 0, width, height);

      // 1. Drifting Volumetric Cloud Deck (scales speed & opacity with wind & rain)
      const cloudSprite = cloudSprites[sev];
      const activeCloudCount = Math.min(
        CLOUD_COUNT,
        Math.max(6, Math.round(6 + (rainNorm * 0.55 + windNorm * 0.45) * (CLOUD_COUNT - 6))),
      );
      ctx.save();
      for (let i = 0; i < activeCloudCount; i += 1) {
        const cl = clouds[i];
        if (!prefersReducedMotion) {
          const drift = cl.speed * (0.45 + windNorm * 2.1);
          cl.x += (drift / width) * dt;
          if (cl.x * width > width + cl.w * 0.6) {
            cl.x = -cl.w / width - 0.1;
          }
        }
        const cx = cl.x * width;
        const cy = cl.y * height + Math.sin(elapsed * 0.35 + i) * 5;
        ctx.globalAlpha = Math.min(
          0.62,
          pal.cloudAlpha * cl.alpha * (0.78 + rainNorm * 0.45) + lightningFlash * 0.38,
        );
        ctx.drawImage(cloudSprite, cx - cl.w * 0.5, cy, cl.w, cl.h);
      }
      ctx.restore();

      // 2. Forked Lightning Bolt + Internal Storm-Cloud Flash
      if (w.lightningActive && !prefersReducedMotion) {
        lightningCooldown -= dt;
        if (lightningCooldown <= 0) {
          lightningFlash = 0.26;
          activeBolt = buildRealisticBolt(width, height, elapsed + 2.7);
          lightningCooldown = 2.4 + (Math.sin(elapsed * 5.3) * 0.5 + 0.5) * 3.2;
        }
      }
      lightningFlash = Math.max(0, lightningFlash - dt * 1.45);

      if (activeBolt) {
        activeBolt.flickerPhase += dt * 28;
        activeBolt.alpha = Math.max(0, activeBolt.alpha - dt * 2.2);
        if (activeBolt.alpha <= 0.01) {
          activeBolt = null;
        }
      }

      if (lightningFlash > 0.005) {
        ctx.fillStyle = `rgba(224, 242, 254, ${lightningFlash.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      if (activeBolt) {
        const flicker = 0.72 + Math.sin(activeBolt.flickerPhase) * 0.28;
        const a = activeBolt.alpha * flicker;

        // Cloud-origin illumination bloom
        ctx.save();
        const bloom = ctx.createRadialGradient(
          activeBolt.cloudX,
          activeBolt.cloudY,
          10,
          activeBolt.cloudX,
          activeBolt.cloudY,
          width * 0.28,
        );
        bloom.addColorStop(0, `rgba(224, 242, 254, ${(a * 0.42).toFixed(3)})`);
        bloom.addColorStop(1, 'rgba(224, 242, 254, 0)');
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, width, height * 0.55);

        // Outer plasma glow
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = `rgba(186, 230, 253, ${(a * 0.35).toFixed(3)})`;
        ctx.lineWidth = 7;
        ctx.beginPath();
        activeBolt.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        // Crisp white plasma core
        ctx.strokeStyle = `rgba(248, 250, 252, ${(a * 0.92).toFixed(3)})`;
        ctx.lineWidth = 2.1;
        ctx.stroke();

        // Secondary lightning forks
        ctx.strokeStyle = `rgba(224, 242, 254, ${(a * 0.68).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        for (const branch of activeBolt.branches) {
          ctx.beginPath();
          branch.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Fluid Wind Gusts & Airborne Spray Motes (always softly alive, intensifies with windKmh)
      if (smoothWind > 5) {
        const activeWind = Math.min(MAX_WIND, Math.max(5, Math.round(4 + windNorm * (MAX_WIND - 4))));
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < activeWind; i += 1) {
          const ws = windPool[i];
          if (!prefersReducedMotion) {
            ws.x += ((ws.speed * (0.45 + windNorm * 2.1)) / width) * dt;
            if (ws.x > 1.18) ws.x = -0.24;
          }
          const startX = ws.x * width;
          const baseY = ws.y * height;
          const segLen = ws.len * (0.7 + windNorm * 0.95);
          const alpha = Math.min(0.45, ws.alpha * (0.55 + windNorm * 1.6));

          // 2-segment tapered gust (faint tail -> bright center)
          ctx.strokeStyle = rgbStr(pal.windColor, alpha * 0.45);
          ctx.lineWidth = ws.width * (0.75 + windNorm * 0.45);
          ctx.beginPath();
          const steps = 8;
          for (let s = 0; s <= steps; s += 1) {
            const frac = s / steps;
            const px = startX + frac * segLen;
            const py =
              baseY +
              Math.sin(px * ws.freq + elapsed * (2.2 + windNorm * 3.4) + ws.phase) *
                ws.amp *
                (0.45 + windNorm * 0.75);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Brighter inner gust core (middle 50% of ribbon)
          ctx.strokeStyle = rgbStr(pal.windColor, alpha);
          ctx.lineWidth = ws.width * (0.9 + windNorm * 0.45);
          ctx.beginPath();
          for (let s = 2; s <= 6; s += 1) {
            const frac = s / steps;
            const px = startX + frac * segLen;
            const py =
              baseY +
              Math.sin(px * ws.freq + elapsed * (2.2 + windNorm * 3.4) + ws.phase) *
                ws.amp *
                (0.45 + windNorm * 0.75);
            if (s === 2) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // Swirling wind-borne mist/spray motes
        const activeMotes = Math.min(MAX_MOTES, Math.max(8, Math.round(windNorm * MAX_MOTES)));
        ctx.fillStyle = rgbStr(pal.windColor, Math.min(0.42, 0.14 + windNorm * 0.24));
        ctx.beginPath();
        for (let i = 0; i < activeMotes; i += 1) {
          const m = motes[i];
          if (!prefersReducedMotion) {
            m.x += ((m.speed * (0.5 + windNorm * 2.2)) / width) * dt;
            m.y += (Math.sin(elapsed * 2.6 + m.phase) * 18 * dt) / height;
            if (m.x > 1.04) {
              m.x = -0.04;
              m.y = 0.1 + ((i * 39.7 + elapsed * 17) % 78) / 100;
            }
          }
          const mx = m.x * width;
          const my = m.y * height;
          ctx.moveTo(mx + m.size, my);
          ctx.arc(mx, my, m.size, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }

      // 4. Three-Depth Parallax Realistic Rainfall + Water-Surface Impact Splashes
      if (smoothRain > 1.5) {
        const windSlant = 0.08 + (smoothWind / 100) * 0.46;
        const activeRain = Math.min(MAX_RAIN, Math.max(24, Math.round(rainNorm * MAX_RAIN)));

        // Draw each depth layer as a single batched path for crisp parallax & speed
        for (let layer = 0; layer < 3; layer += 1) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineWidth = layer === 0 ? 0.85 : layer === 1 ? 1.35 : 2.05;
          const layerAlpha =
            layer === 0
              ? Math.min(0.28, 0.1 + rainNorm * 0.16)
              : layer === 1
                ? Math.min(0.48, 0.22 + rainNorm * 0.24)
                : Math.min(0.68, 0.34 + rainNorm * 0.3);
          ctx.strokeStyle = rgbStr(pal.rainColor, layerAlpha);
          ctx.beginPath();

          for (let i = 0; i < activeRain; i += 1) {
            const drop = rainPool[i];
            if (drop.depth !== layer) continue;

            const fallSpeed = drop.speed * (0.72 + rainNorm * 0.72);
            if (!prefersReducedMotion) {
              drop.y += (fallSpeed / height) * dt;
              drop.x += ((fallSpeed * windSlant) / width) * dt;
              const hitY = waterTopY / height + (layer === 2 ? 0.03 : 0);
              if (drop.y > hitY) {
                // Spawn subtle surface ripple when foreground/mid drops strike the water band
                if (layer >= 1 && (i % 5 === 0)) {
                  spawnSplash(drop.x * width, waterTopY + (layer === 2 ? 12 : 3), false);
                }
                drop.y = -0.06 - ((i * 7) % 10) * 0.01;
                drop.x = ((i * 73.1 + elapsed * 37) % 100) / 100 - windSlant * 0.25;
              }
              if (drop.x > 1.08) drop.x -= 1.14;
              if (drop.x < -0.1) drop.x += 1.14;
            }
            const x = drop.x * width;
            const y = drop.y * height;
            const length = drop.len * (0.75 + rainNorm * 0.65);
            const dx = length * windSlant;
            ctx.moveTo(x, y);
            ctx.lineTo(x + dx, y + length);
          }
          ctx.stroke();

          // Bright leading droplet glint on near-layer drops
          if (layer === 2) {
            ctx.fillStyle = rgbStr(pal.rainColor, Math.min(0.85, layerAlpha + 0.22));
            ctx.beginPath();
            for (let i = 0; i < activeRain; i += 1) {
              const drop = rainPool[i];
              if (drop.depth !== 2) continue;
              const length = drop.len * (0.75 + rainNorm * 0.65);
              const tipX = drop.x * width + length * windSlant;
              const tipY = drop.y * height + length;
              ctx.moveTo(tipX + 1.4, tipY);
              ctx.arc(tipX, tipY, 1.4, 0, Math.PI * 2);
            }
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 5. Realistic Multi-Faceted Hailstones with Ice Streaks & Impact Sprays
      if (w.hailIntensity > 0) {
        const hailNorm = w.hailIntensity / 3;
        const activeHail = Math.min(MAX_HAIL, Math.round(18 + hailNorm * (MAX_HAIL - 18)));
        const windDrift = 0.14 + (smoothWind / 115) * 0.36;

        // Motion-blur ice trails behind hailstones
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.32)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < activeHail; i += 1) {
          const stone = hailPool[i];
          const fallSpeed = stone.speed * (0.82 + hailNorm * 0.45);
          if (!prefersReducedMotion) {
            stone.y += (fallSpeed / height) * dt;
            stone.x += ((fallSpeed * windDrift) / width) * dt;
            stone.angle += stone.spin * dt;
            if (stone.y * height > waterTopY + 8) {
              if (i % 2 === 0) {
                spawnSplash(stone.x * width, waterTopY + 6, true);
              }
              stone.y = -0.05;
              stone.x = ((i * 59.7 + elapsed * 53) % 100) / 100 - windDrift * 0.2;
            }
            if (stone.x > 1.08) stone.x -= 1.14;
            if (stone.x < -0.08) stone.x += 1.14;
          }
          const x = stone.x * width;
          const y = stone.y * height;
          const trailLen = 14 + stone.depth * 8;
          ctx.moveTo(x - trailLen * windDrift, y - trailLen);
          ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Draw pre-rendered glossy faceted ice sprites
        for (let i = 0; i < activeHail; i += 1) {
          const stone = hailPool[i];
          const x = stone.x * width;
          const y = stone.y * height;
          const drawSize = stone.size * (0.85 + hailNorm * 0.35);
          ctx.save();
          ctx.globalAlpha = stone.depth === 0 ? 0.52 : stone.depth === 1 ? 0.78 : 0.94;
          ctx.translate(x, y);
          ctx.rotate(stone.angle);
          ctx.drawImage(hailSprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
          ctx.restore();
        }
        ctx.restore();
      }

      // 6. Realistic 3-Layer Hydrological Water Wave Band + Floor Elevation Reference + Surface Splashes
      const waveAmp = 4 + windNorm * 11 + levelNorm * 6;
      const waveSpeed = 1.05 + windNorm * 2.2;

      // Dashed reference line for facility floor elevation when river is elevated
      const floorNorm = Math.max(0, Math.min(1, (floorM - 0.5) / 5.0));
      const floorY = height - height * (0.075 + floorNorm * 0.31);
      if (levelNorm > 0.32) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle =
          smoothRiverM >= floorM ? 'rgba(251, 113, 133, 0.52)' : 'rgba(251, 191, 36, 0.34)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(width, floorY);
        ctx.stroke();
        ctx.restore();
      }

      // Layer A: Far swell wave
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 26) {
        const y =
          waterTopY -
          12 +
          Math.sin(x * 0.0048 - elapsed * waveSpeed * 0.7 + 0.9) * (waveAmp * 0.85) +
          Math.cos(x * 0.011 + elapsed * waveSpeed * 0.45) * (waveAmp * 0.28);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgbStr(pal.waveBack, 0.3);
      ctx.fill();

      // Layer B: Mid turbulent current wave
      ctx.beginPath();
      ctx.moveTo(0, height);
      const midCrest: { x: number; y: number }[] = [];
      for (let x = 0; x <= width; x += 22) {
        const y =
          waterTopY -
          3 +
          Math.sin(x * 0.0068 + elapsed * waveSpeed * 1.05) * waveAmp +
          Math.sin(x * 0.016 - elapsed * waveSpeed * 1.35) * (waveAmp * 0.35);
        midCrest.push({ x, y });
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgbStr(pal.waveMid, 0.36);
      ctx.fill();

      // Subtle light shimmer line on mid wave
      ctx.beginPath();
      midCrest.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = rgbStr(pal.waveCrest, 0.28);
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Layer C: Foreground deep translucent wave with luminous foam crest
      ctx.beginPath();
      ctx.moveTo(0, height);
      const frontCrest: { x: number; y: number }[] = [];
      for (let x = 0; x <= width; x += 20) {
        const y =
          waterTopY +
          10 +
          Math.sin(x * 0.0085 - elapsed * waveSpeed * 1.25 + 2.2) * (waveAmp * 0.92) +
          Math.cos(x * 0.021 + elapsed * waveSpeed * 1.7) * (waveAmp * 0.28);
        frontCrest.push({ x, y });
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgbStr(pal.waveFront, 0.5);
      ctx.fill();

      ctx.beginPath();
      frontCrest.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = rgbStr(pal.waveCrest, 0.48 + windNorm * 0.16);
      ctx.lineWidth = 1.65;
      ctx.stroke();

      // Animated water-surface impact ripples & crown splashes from rain/hail
      for (let i = splashes.length - 1; i >= 0; i -= 1) {
        const sp = splashes[i];
        if (!prefersReducedMotion) {
          sp.age += dt;
        }
        if (sp.age >= sp.maxAge) {
          splashes.splice(i, 1);
          continue;
        }
        const progress = sp.age / sp.maxAge;
        const fade = (1 - progress) * (sp.isHail ? 0.72 : 0.45);
        const rx = 3 + progress * sp.maxRadius;
        const ry = rx * 0.3;

        ctx.strokeStyle = rgbStr(pal.waveCrest, fade);
        ctx.lineWidth = sp.isHail ? 1.4 : 1.0;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Upward splash droplet arc on fresh impacts
        if (progress < 0.45) {
          const arcLift = Math.sin((progress / 0.45) * Math.PI) * (sp.isHail ? 13 : 6);
          const spread = progress * (sp.isHail ? 18 : 10);
          ctx.fillStyle = rgbStr(pal.waveCrest, fade * 1.1);
          ctx.beginPath();
          ctx.arc(sp.x - spread, sp.y - arcLift, sp.isHail ? 1.7 : 1.1, 0, Math.PI * 2);
          ctx.arc(sp.x + spread, sp.y - arcLift * 0.85, sp.isHail ? 1.5 : 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReducedMotion) {
        elapsed += dt;
      }
      drawFrame(dt);
      timerId = window.setTimeout(tick, prefersReducedMotion ? 500 : 30);
    };

    tick();

    return () => {
      disposed = true;
      window.clearTimeout(timerId);
      window.removeEventListener('resize', resize);
    };
  }, [prefersReducedMotion]);

  const bgGradientClass =
    severity === 'critical'
      ? 'from-[#17060b] via-[#2a0b15] to-[#110509]'
      : severity === 'attention'
        ? 'from-[#1a1007] via-[#2c190a] to-[#130d07]'
        : 'from-[#05162c] via-[#0a2548] to-[#061931]';

  const glowClass =
    severity === 'critical'
      ? 'bg-[radial-gradient(ellipse_at_78%_12%,rgba(239,68,68,0.22),transparent_62%)]'
      : severity === 'attention'
        ? 'bg-[radial-gradient(ellipse_at_78%_12%,rgba(245,158,11,0.20),transparent_62%)]'
        : 'bg-[radial-gradient(ellipse_at_78%_12%,rgba(56,189,248,0.18),transparent_62%)]';

  return (
    <div
      data-testid="weather-events-backdrop"
      data-severity={severity}
      aria-hidden="true"
      className={`relative w-full h-full overflow-hidden bg-gradient-to-b transition-colors duration-700 ${bgGradientClass} ${className}`}
    >
      {/* Subtle atmospheric glow & faint telemetry grid (pure CSS, zero scenery) */}
      <div className={`absolute inset-0 transition-opacity duration-700 ${glowClass}`} />
      <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />
      <canvas ref={canvasRef} className="relative block w-full h-full pointer-events-none" />
    </div>
  );
};
