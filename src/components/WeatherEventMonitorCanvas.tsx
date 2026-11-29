import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { HAIL_LABELS, SEVERITY_LABELS } from '../engine/weatherEngine';
import type { AlertSeverity, WeatherConditions } from '../types/climate';

export interface WeatherEventMonitorCanvasProps {
  weather: WeatherConditions;
  severity: AlertSeverity;
  floorElevationM: number;
  riverAttentionM: number;
  riverCriticalM: number;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface MonitorPalette {
  skyTop: Rgb;
  skyBottom: Rgb;
  cloud: Rgb;
  waterBack: Rgb;
  waterMid: Rgb;
  waterFront: Rgb;
  waterCrest: Rgb;
  rain: Rgb;
  wind: Rgb;
}

const PALETTES: Record<AlertSeverity, MonitorPalette> = {
  normal: {
    skyTop: { r: 7, g: 31, b: 64 },
    skyBottom: { r: 16, g: 64, b: 118 },
    cloud: { r: 186, g: 226, b: 255 },
    waterBack: { r: 12, g: 88, b: 158 },
    waterMid: { r: 20, g: 122, b: 202 },
    waterFront: { r: 10, g: 72, b: 132 },
    waterCrest: { r: 186, g: 238, b: 255 },
    rain: { r: 204, g: 238, b: 255 },
    wind: { r: 186, g: 230, b: 253 },
  },
  attention: {
    skyTop: { r: 34, g: 20, b: 8 },
    skyBottom: { r: 76, g: 42, b: 14 },
    cloud: { r: 252, g: 192, b: 108 },
    waterBack: { r: 136, g: 72, b: 16 },
    waterMid: { r: 188, g: 104, b: 24 },
    waterFront: { r: 114, g: 56, b: 12 },
    waterCrest: { r: 254, g: 224, b: 158 },
    rain: { r: 254, g: 238, b: 206 },
    wind: { r: 253, g: 224, b: 171 },
  },
  critical: {
    skyTop: { r: 28, g: 7, b: 14 },
    skyBottom: { r: 68, g: 14, b: 28 },
    cloud: { r: 232, g: 92, b: 110 },
    waterBack: { r: 118, g: 18, b: 38 },
    waterMid: { r: 172, g: 28, b: 54 },
    waterFront: { r: 90, g: 12, b: 28 },
    waterCrest: { r: 254, g: 196, b: 202 },
    rain: { r: 252, g: 222, b: 230 },
    wind: { r: 254, g: 205, b: 211 },
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(c: Rgb, target: Rgb, t: number): void {
  c.r = lerp(c.r, target.r, t);
  c.g = lerp(c.g, target.g, t);
  c.b = lerp(c.b, target.b, t);
}

function rgba(c: Rgb, a = 1): string {
  return `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${a.toFixed(3)})`;
}

function createCloudPuffSprite(tint: Rgb): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 100;
  const ctx = c.getContext('2d')!;
  const puffs = [
    { x: 110, y: 54, rx: 78, ry: 34, a: 0.46 },
    { x: 64, y: 58, rx: 52, ry: 26, a: 0.38 },
    { x: 156, y: 58, rx: 56, ry: 28, a: 0.38 },
    { x: 96, y: 40, rx: 46, ry: 24, a: 0.34 },
    { x: 134, y: 42, rx: 42, ry: 22, a: 0.32 },
  ];
  for (const p of puffs) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, p.ry / p.rx);
    const g = ctx.createRadialGradient(0, -4, 3, 0, 0, p.rx);
    g.addColorStop(0, rgba(tint, p.a));
    g.addColorStop(0.6, rgba(tint, p.a * 0.4));
    g.addColorStop(1, rgba(tint, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return c;
}

function createGlossyHailSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 26;
  c.height = 26;
  const ctx = c.getContext('2d')!;

  const halo = ctx.createRadialGradient(13, 13, 2, 13, 13, 12);
  halo.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
  halo.addColorStop(0.55, 'rgba(186, 230, 253, 0.25)');
  halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 26, 26);

  ctx.save();
  ctx.translate(13, 13);
  ctx.beginPath();
  ctx.moveTo(0, -7.5);
  ctx.lineTo(6, -3);
  ctx.lineTo(6.5, 3.2);
  ctx.lineTo(0.8, 7.2);
  ctx.lineTo(-5.5, 4.5);
  ctx.lineTo(-6.5, -2);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-6, -7, 6, 7);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#e0f2fe');
  grad.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  return c;
}

interface Bolt {
  points: { x: number; y: number }[];
  branches: { x: number; y: number }[][];
  originX: number;
  alpha: number;
  flicker: number;
}

function createBolt(width: number, waterY: number, seed: number): Bolt {
  const originX = width * (0.16 + ((seed * 37.9) % 66) / 100);
  const startY = 8;
  const endY = Math.max(waterY - 12, 85);
  const segs = 10;
  const points: { x: number; y: number }[] = [{ x: originX, y: startY }];
  let cx = originX;
  for (let i = 1; i <= segs; i += 1) {
    cx += Math.sin(seed * 13.1 + i * 5.9) * 20 + Math.cos(seed * 7.3 + i * 9.7) * 9;
    const cy = startY + (i / segs) * (endY - startY);
    points.push({ x: cx, y: cy });
  }
  const branches: { x: number; y: number }[][] = [];
  for (const idx of [3, 6]) {
    const p0 = points[idx];
    if (!p0) continue;
    const dir = (idx + Math.floor(seed)) % 2 === 0 ? 1 : -1;
    const b: { x: number; y: number }[] = [p0];
    let bx = p0.x;
    let by = p0.y;
    for (let s = 1; s <= 3; s += 1) {
      bx += dir * (14 + s * 6);
      by += 16 + s * 6;
      b.push({ x: bx, y: by });
    }
    branches.push(b);
  }
  return { points, branches, originX, alpha: 1, flicker: 0 };
}

/**
 * Unobstructed live meteorological event visualizer (zero scenery/buildings).
 * Clearly animates wind gusts, 3-depth rainfall + splashes, bouncing glossy hail,
 * forked lightning with cloud illumination, and rising multi-layer river waves
 * against a calibrated hydrometric elevation ruler.
 */
export const WeatherEventMonitorCanvas: React.FC<WeatherEventMonitorCanvasProps> = ({
  weather,
  severity,
  floorElevationM,
  riverAttentionM,
  riverCriticalM,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const stateRef = useRef({
    weather,
    severity,
    floorElevationM,
    riverAttentionM,
    riverCriticalM,
  });

  useEffect(() => {
    stateRef.current = {
      weather,
      severity,
      floorElevationM,
      riverAttentionM,
      riverCriticalM,
    };
  }, [weather, severity, floorElevationM, riverAttentionM, riverCriticalM]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(container.clientWidth, 320);
    let height = Math.max(container.clientHeight, 180);

    const resize = () => {
      width = Math.max(container.clientWidth, 320);
      height = Math.max(container.clientHeight, 180);
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const cloudSprites: Record<AlertSeverity, HTMLCanvasElement> = {
      normal: createCloudPuffSprite(PALETTES.normal.cloud),
      attention: createCloudPuffSprite(PALETTES.attention.cloud),
      critical: createCloudPuffSprite(PALETTES.critical.cloud),
    };
    const hailSprite = createGlossyHailSprite();

    const clouds = Array.from({ length: 10 }, (_, i) => ({
      x: ((i * 27.3) % 130) / 100 - 0.15,
      y: -0.08 + (i % 3) * 0.09,
      w: 190 + (i % 4) * 60,
      h: 72 + (i % 3) * 20,
      speed: 22 + (i % 4) * 11,
      alpha: 0.42 + (i % 3) * 0.16,
    }));

    const MAX_RAIN = 220;
    const drops = Array.from({ length: MAX_RAIN }, (_, i) => {
      const layer = i < 90 ? 0 : i < 170 ? 1 : 2;
      return {
        x: ((i * 93.7) % 100) / 100,
        y: ((i * 41.3) % 100) / 100,
        layer,
        len: layer === 0 ? 10 : layer === 1 ? 18 : 28,
        speed: layer === 0 ? 290 : layer === 1 ? 440 : 620,
      };
    });

    const MAX_HAIL = 58;
    const hails = Array.from({ length: MAX_HAIL }, (_, i) => ({
      x: ((i * 81.9) % 100) / 100,
      y: ((i * 37.3) % 100) / 100,
      size: 7 + (i % 4) * 2.4,
      speed: 380 + (i % 5) * 65,
      angle: i * 0.7,
      spin: (i % 2 === 0 ? 1 : -1) * (4.5 + (i % 4)),
    }));

    const MAX_WIND = 20;
    const winds = Array.from({ length: MAX_WIND }, (_, i) => ({
      x: ((i * 53.7) % 130) / 100 - 0.15,
      y: 0.14 + ((i * 33.1) % 62) / 100,
      len: 85 + (i % 5) * 42,
      amp: 4 + (i % 3) * 2.8,
      speed: 110 + (i % 6) * 38,
      phase: i * 1.3,
    }));

    const MAX_MOTES = 34;
    const motes = Array.from({ length: MAX_MOTES }, (_, i) => ({
      x: ((i * 67.1) % 100) / 100,
      y: 0.15 + ((i * 43.3) % 65) / 100,
      size: 1.3 + (i % 3) * 0.65,
      speed: 85 + (i % 5) * 35,
      phase: i * 1.7,
    }));

    interface Splash {
      x: number;
      y: number;
      age: number;
      maxAge: number;
      maxR: number;
      isHail: boolean;
    }
    const splashes: Splash[] = [];

    const initP = PALETTES[stateRef.current.severity];
    const pal: MonitorPalette = {
      skyTop: { ...initP.skyTop },
      skyBottom: { ...initP.skyBottom },
      cloud: { ...initP.cloud },
      waterBack: { ...initP.waterBack },
      waterMid: { ...initP.waterMid },
      waterFront: { ...initP.waterFront },
      waterCrest: { ...initP.waterCrest },
      rain: { ...initP.rain },
      wind: { ...initP.wind },
    };

    let smoothRiver = stateRef.current.weather.riverLevelM;
    let smoothWind = stateRef.current.weather.windKmh;
    let smoothRain = stateRef.current.weather.rainMmH;
    let elapsed = 0;
    let lastTime = performance.now();
    let flash = 0;
    let boltCooldown = 1.6;
    let bolt: Bolt | null = null;
    let timerId = 0;
    let disposed = false;

    const addSplash = (x: number, y: number, isHail: boolean) => {
      if (splashes.length >= 44) splashes.shift();
      splashes.push({
        x,
        y,
        age: 0,
        maxAge: isHail ? 0.52 : 0.42,
        maxR: isHail ? 20 : 12,
        isHail,
      });
    };

    // Map river elevation (0.5m .. 5.5m) into monitor vertical coordinates
    const mapMetersToY = (m: number): number => {
      const norm = Math.max(0, Math.min(1, (m - 0.5) / 5.0));
      return height - (height * (0.14 + norm * 0.62));
    };

    const draw = (dt: number) => {
      const {
        weather: w,
        severity: sev,
        floorElevationM: floorM,
        riverAttentionM: attM,
        riverCriticalM: critM,
      } = stateRef.current;
      const target = PALETTES[sev];
      const ease = prefersReducedMotion ? 1 : 1 - Math.exp(-6.5 * dt);

      lerpRgb(pal.skyTop, target.skyTop, ease);
      lerpRgb(pal.skyBottom, target.skyBottom, ease);
      lerpRgb(pal.waterBack, target.waterBack, ease);
      lerpRgb(pal.waterMid, target.waterMid, ease);
      lerpRgb(pal.waterFront, target.waterFront, ease);
      lerpRgb(pal.waterCrest, target.waterCrest, ease);
      lerpRgb(pal.rain, target.rain, ease);
      lerpRgb(pal.wind, target.wind, ease);

      smoothRiver = lerp(smoothRiver, w.riverLevelM, ease);
      smoothWind = lerp(smoothWind, w.windKmh, ease);
      smoothRain = lerp(smoothRain, w.rainMmH, ease);

      const windNorm = Math.min(1.3, smoothWind / 90);
      const rainNorm = Math.min(1.25, smoothRain / 90);
      const waterY = mapMetersToY(smoothRiver);

      // 1. Atmospheric sky gradient
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, rgba(pal.skyTop, 1));
      bg.addColorStop(1, rgba(pal.skyBottom, 1));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric telemetry grid
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 64; gx < width; gx += 64) {
        ctx.moveTo(gx + 0.5, 0);
        ctx.lineTo(gx + 0.5, height);
      }
      for (let gy = 48; gy < height; gy += 48) {
        ctx.moveTo(0, gy + 0.5);
        ctx.lineTo(width, gy + 0.5);
      }
      ctx.stroke();
      ctx.restore();

      // 2. Drifting volumetric clouds
      const cloudImg = cloudSprites[sev];
      const cloudCount = Math.min(clouds.length, Math.max(5, Math.round(5 + (rainNorm + windNorm) * 3)));
      ctx.save();
      for (let i = 0; i < cloudCount; i += 1) {
        const cl = clouds[i];
        cl.x += ((cl.speed * (0.45 + windNorm * 2.2)) / width) * dt;
        if (cl.x * width > width + cl.w * 0.6) cl.x = -cl.w / width - 0.1;
        ctx.globalAlpha = Math.min(0.82, cl.alpha * (0.62 + rainNorm * 0.45) + flash * 0.45);
        ctx.drawImage(cloudImg, cl.x * width - cl.w * 0.5, cl.y * height, cl.w, cl.h);
      }
      ctx.restore();

      // 3. Lightning bolts & internal cloud glow
      if (w.lightningActive && !prefersReducedMotion) {
        boltCooldown -= dt;
        if (boltCooldown <= 0) {
          flash = 0.34;
          bolt = createBolt(width, waterY, elapsed + 1.9);
          boltCooldown = 1.9 + (Math.sin(elapsed * 5.7) * 0.5 + 0.5) * 2.6;
        }
      }
      flash = Math.max(0, flash - dt * 1.6);
      if (bolt) {
        bolt.flicker += dt * 32;
        bolt.alpha = Math.max(0, bolt.alpha - dt * 2.1);
        if (bolt.alpha <= 0.01) bolt = null;
      }
      if (flash > 0.005) {
        ctx.fillStyle = `rgba(224, 242, 254, ${flash.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
      if (bolt) {
        const a = bolt.alpha * (0.7 + Math.sin(bolt.flicker) * 0.3);
        ctx.save();
        const bloom = ctx.createRadialGradient(bolt.originX, 18, 4, bolt.originX, 18, 120);
        bloom.addColorStop(0, `rgba(224,242,254,${(a * 0.55).toFixed(3)})`);
        bloom.addColorStop(1, 'rgba(224,242,254,0)');
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, width, height * 0.75);

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = `rgba(186,230,253,${(a * 0.45).toFixed(3)})`;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        bolt.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        ctx.strokeStyle = `rgba(255,255,255,${(a * 0.96).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        ctx.strokeStyle = `rgba(224,242,254,${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        for (const br of bolt.branches) {
          ctx.beginPath();
          br.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Live Wind Gust Ribbons + Aerodynamic Flow Motes (always alive even at 16 km/h!)
      const activeWinds = Math.min(MAX_WIND, Math.max(5, Math.round(4 + windNorm * (MAX_WIND - 4))));
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < activeWinds; i += 1) {
        const ws = winds[i];
        ws.x += ((ws.speed * (0.45 + windNorm * 2.4)) / width) * dt;
        if (ws.x > 1.18) ws.x = -0.22;
        const sx = ws.x * width;
        const sy = ws.y * height;
        const seg = ws.len * (0.65 + windNorm * 1.1);
        const a = Math.min(0.72, 0.22 + windNorm * 0.42);

        const g = ctx.createLinearGradient(sx, sy, sx + seg, sy);
        g.addColorStop(0, rgba(pal.wind, 0));
        g.addColorStop(0.5, rgba(pal.wind, a));
        g.addColorStop(1, rgba(pal.wind, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.2 + windNorm * 1.1;
        ctx.beginPath();
        for (let s = 0; s <= 8; s += 1) {
          const frac = s / 8;
          const px = sx + frac * seg;
          const py =
            sy +
            Math.sin(px * 0.018 + elapsed * (2.6 + windNorm * 4.2) + ws.phase) *
              ws.amp *
              (0.45 + windNorm * 0.75);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      const activeMotes = Math.min(MAX_MOTES, Math.max(10, Math.round(8 + windNorm * (MAX_MOTES - 8))));
      ctx.fillStyle = rgba(pal.wind, Math.min(0.65, 0.25 + windNorm * 0.32));
      ctx.beginPath();
      for (let i = 0; i < activeMotes; i += 1) {
        const m = motes[i];
        m.x += ((m.speed * (0.5 + windNorm * 2.5)) / width) * dt;
        m.y += (Math.sin(elapsed * 3.1 + m.phase) * 14 * dt) / height;
        if (m.x > 1.04) {
          m.x = -0.04;
          m.y = 0.12 + ((i * 41.3 + elapsed * 19) % 66) / 100;
        }
        const mx = m.x * width;
        const my = m.y * height;
        ctx.moveTo(mx + m.size, my);
        ctx.arc(mx, my, m.size, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();

      // 5. Realistic 3-Depth Slanted Rainfall + Water Impact Splashes
      if (smoothRain > 1.5) {
        const slant = 0.09 + (smoothWind / 100) * 0.48;
        const activeRain = Math.min(MAX_RAIN, Math.max(28, Math.round(rainNorm * MAX_RAIN)));

        for (let layer = 0; layer < 3; layer += 1) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineWidth = layer === 0 ? 0.9 : layer === 1 ? 1.45 : 2.15;
          const a =
            layer === 0
              ? Math.min(0.38, 0.16 + rainNorm * 0.18)
              : layer === 1
                ? Math.min(0.65, 0.34 + rainNorm * 0.28)
                : Math.min(0.88, 0.5 + rainNorm * 0.34);
          ctx.strokeStyle = rgba(pal.rain, a);
          ctx.beginPath();
          for (let i = 0; i < activeRain; i += 1) {
            const d = drops[i];
            if (d.layer !== layer) continue;
            const spd = d.speed * (0.72 + rainNorm * 0.72);
            d.y += (spd / height) * dt;
            d.x += ((spd * slant) / width) * dt;
            const hitY = (waterY + (layer === 2 ? 8 : 2)) / height;
            if (d.y > hitY) {
              if (layer >= 1 && i % 4 === 0) {
                addSplash(d.x * width, waterY + (layer === 2 ? 9 : 2), false);
              }
              d.y = -0.08;
              d.x = ((i * 73.1 + elapsed * 43) % 100) / 100 - slant * 0.28;
            }
            if (d.x > 1.08) d.x -= 1.16;
            if (d.x < -0.1) d.x += 1.16;
            const x = d.x * width;
            const y = d.y * height;
            const l = d.len * (0.72 + rainNorm * 0.55);
            ctx.moveTo(x, y);
            ctx.lineTo(x + l * slant, y + l);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // 6. Glossy Multi-Faceted Hailstones with Ice Streaks & Bouncing Impacts
      if (w.hailIntensity > 0) {
        const hailNorm = w.hailIntensity / 3;
        const activeHail = Math.min(MAX_HAIL, Math.round(16 + hailNorm * (MAX_HAIL - 16)));
        const drift = 0.16 + (smoothWind / 110) * 0.38;

        ctx.save();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < activeHail; i += 1) {
          const h = hails[i];
          const spd = h.speed * (0.82 + hailNorm * 0.42);
          h.y += (spd / height) * dt;
          h.x += ((spd * drift) / width) * dt;
          h.angle += h.spin * dt;
          if (h.y * height > waterY + 6) {
            addSplash(h.x * width, waterY + 4, true);
            h.y = -0.06;
            h.x = ((i * 59.3 + elapsed * 51) % 100) / 100 - drift * 0.2;
          }
          if (h.x > 1.08) h.x -= 1.14;
          const x = h.x * width;
          const y = h.y * height;
          ctx.moveTo(x - 16 * drift, y - 16);
          ctx.lineTo(x, y);
        }
        ctx.stroke();

        for (let i = 0; i < activeHail; i += 1) {
          const h = hails[i];
          const x = h.x * width;
          const y = h.y * height;
          const sz = h.size * (0.88 + hailNorm * 0.35);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(h.angle);
          ctx.drawImage(hailSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // 7. 3-Layer Realistic Animated River Water Waves + Impact Splashes + Calibrated Ruler
      const waveAmp = 3.5 + windNorm * 8.5 + (smoothRiver / 5.5) * 4;
      const waveSpeed = 1.2 + windNorm * 2.5;

      // Dashed Floor Elevation Line
      const floorY = mapMetersToY(floorM);
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle =
        smoothRiver >= floorM ? 'rgba(251, 113, 133, 0.78)' : 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(width - 78, floorY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = smoothRiver >= floorM ? '#fda4af' : '#fcd34d';
      ctx.textAlign = 'left';
      ctx.fillText(`Piso ${floorM.toFixed(1)}m`, 12, Math.max(16, floorY - 5));
      ctx.restore();

      // Back Wave
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 22) {
        const y =
          waterY -
          7 +
          Math.sin(x * 0.008 - elapsed * waveSpeed * 0.8 + 1.1) * (waveAmp * 0.85);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgba(pal.waterBack, 0.46);
      ctx.fill();

      // Mid Wave
      ctx.beginPath();
      ctx.moveTo(0, height);
      const midPts: { x: number; y: number }[] = [];
      for (let x = 0; x <= width; x += 18) {
        const y =
          waterY +
          Math.sin(x * 0.011 + elapsed * waveSpeed * 1.15) * waveAmp +
          Math.sin(x * 0.025 - elapsed * waveSpeed * 1.5) * (waveAmp * 0.3);
        midPts.push({ x, y });
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgba(pal.waterMid, 0.52);
      ctx.fill();

      ctx.beginPath();
      midPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = rgba(pal.waterCrest, 0.42);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Front Wave + Luminous Foam Crest
      ctx.beginPath();
      ctx.moveTo(0, height);
      const frontPts: { x: number; y: number }[] = [];
      for (let x = 0; x <= width; x += 16) {
        const y =
          waterY +
          9 +
          Math.sin(x * 0.014 - elapsed * waveSpeed * 1.35 + 2.4) * (waveAmp * 0.85) +
          Math.cos(x * 0.03 + elapsed * waveSpeed * 1.8) * (waveAmp * 0.25);
        frontPts.push({ x, y });
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgba(pal.waterFront, 0.68);
      ctx.fill();

      ctx.beginPath();
      frontPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = rgba(pal.waterCrest, 0.68);
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Animated water-surface splash rings & upward bounce droplets
      for (let i = splashes.length - 1; i >= 0; i -= 1) {
        const sp = splashes[i];
        sp.age += dt;
        if (sp.age >= sp.maxAge) {
          splashes.splice(i, 1);
          continue;
        }
        const prog = sp.age / sp.maxAge;
        const fade = (1 - prog) * (sp.isHail ? 0.88 : 0.62);
        const rx = 2.5 + prog * sp.maxR;
        const ry = rx * 0.32;
        ctx.strokeStyle = rgba(pal.waterCrest, fade);
        ctx.lineWidth = sp.isHail ? 1.5 : 1.1;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (prog < 0.48) {
          const lift = Math.sin((prog / 0.48) * Math.PI) * (sp.isHail ? 14 : 6.5);
          const spread = prog * (sp.isHail ? 18 : 10);
          ctx.fillStyle = rgba(pal.waterCrest, fade);
          ctx.beginPath();
          ctx.arc(sp.x - spread, sp.y - lift, sp.isHail ? 1.8 : 1.1, 0, Math.PI * 2);
          ctx.arc(sp.x + spread, sp.y - lift * 0.85, sp.isHail ? 1.6 : 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // 8. Right-edge Calibrated Hydrometric Elevation Scale (pure data telemetry, zero scenery)
      ctx.save();
      const rulerX = width - 58;
      ctx.fillStyle = 'rgba(4, 12, 24, 0.64)';
      ctx.fillRect(rulerX - 10, 10, 62, height - 20);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(rulerX - 10, 10, 62, height - 20);

      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      for (let m = 1; m <= 5; m += 1) {
        const y = mapMetersToY(m);
        if (y < 20 || y > height - 14) continue;
        const color =
          m >= critM ? '#fb7185' : m >= attM ? '#fbbf24' : '#7dd3fc';
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(rulerX - 4, y);
        ctx.lineTo(rulerX + 6, y);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillText(`${m}.0m`, width - 14, y + 3);
      }

      // Live level pointer triangle on ruler
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(rulerX - 10, waterY);
      ctx.lineTo(rulerX - 3, waterY - 4);
      ctx.lineTo(rulerX - 3, waterY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = prefersReducedMotion ? 0 : Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      draw(dt);
      timerId = window.setTimeout(tick, prefersReducedMotion ? 300 : 30);
    };

    tick();

    return () => {
      disposed = true;
      window.clearTimeout(timerId);
      ro.disconnect();
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={containerRef}
      data-testid="weather-event-monitor"
      className="relative w-full h-44 sm:h-52 rounded-lg overflow-hidden border border-white/14 shadow-inner"
      role="img"
      aria-label={`Monitor visual dos eventos climáticos: nível ${SEVERITY_LABELS[severity]}, rio ${weather.riverLevelM.toFixed(1)} m, vento ${Math.round(weather.windKmh)} km/h, chuva ${Math.round(weather.rainMmH)} mm/h, ${HAIL_LABELS[weather.hailIntensity]}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Crisp minimal top-left live readout overlay (unboxed typography, zero pills) */}
      <div className="pointer-events-none absolute top-2.5 left-3 right-20 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-tabular text-slate-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
        <span className="font-semibold text-white">Rio {weather.riverLevelM.toFixed(1)} m</span>
        <span aria-hidden="true" className="text-white/45">
          ·
        </span>
        <span>Vento {Math.round(weather.windKmh)} km/h</span>
        <span aria-hidden="true" className="text-white/45">
          ·
        </span>
        <span>Chuva {Math.round(weather.rainMmH)} mm/h</span>
        {weather.hailIntensity > 0 && (
          <>
            <span aria-hidden="true" className="text-white/45">
              ·
            </span>
            <span className="text-sky-200">{HAIL_LABELS[weather.hailIntensity]}</span>
          </>
        )}
        {weather.lightningActive && (
          <>
            <span aria-hidden="true" className="text-white/45">
              ·
            </span>
            <span className="text-amber-200">Raios ativos</span>
          </>
        )}
      </div>
    </div>
  );
};
