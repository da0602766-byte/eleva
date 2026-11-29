import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import type { AlertSeverity, WeatherConditions } from '../types/climate';

export interface WeatherEventsOverlayProps {
  weather: WeatherConditions;
  severity: AlertSeverity;
}

interface Drop {
  x: number;
  y: number;
  len: number;
  speed: number;
  layer: number;
}

interface Hail {
  x: number;
  y: number;
  size: number;
  speed: number;
  angle: number;
  spin: number;
}

interface WindRibbon {
  x: number;
  y: number;
  len: number;
  amp: number;
  speed: number;
  phase: number;
}

function createIceStoneSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d')!;

  const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.45, 'rgba(186, 230, 253, 0.65)');
  g.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 24, 24);

  ctx.save();
  ctx.translate(12, 12);
  ctx.beginPath();
  ctx.moveTo(0, -6.5);
  ctx.lineTo(5.2, -2.5);
  ctx.lineTo(5.8, 3);
  ctx.lineTo(0.8, 6.5);
  ctx.lineTo(-5, 4);
  ctx.lineTo(-5.8, -1.8);
  ctx.closePath();
  ctx.fillStyle = '#e0f2fe';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
  return c;
}

/**
 * Subtle, non-blocking foreground atmospheric overlay (z-20, pointer-events-none)
 * so real-time rain, hail, wind gusts and lightning flashes remain visibly animated
 * across the entire viewport regardless of screen width, while keeping UI text crisp.
 */
export const WeatherEventsOverlay: React.FC<WeatherEventsOverlayProps> = ({
  weather,
  severity,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const stateRef = useRef({ weather, severity });

  useEffect(() => {
    stateRef.current = { weather, severity };
  }, [weather, severity]);

  useEffect(() => {
    if (prefersReducedMotion) return;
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

    const iceSprite = createIceStoneSprite();

    const MAX_RAIN = 120;
    const drops: Drop[] = Array.from({ length: MAX_RAIN }, (_, i) => ({
      x: ((i * 89.31) % 100) / 100,
      y: ((i * 47.17) % 100) / 100,
      len: i % 3 === 0 ? 34 : 20,
      speed: i % 3 === 0 ? 920 : 650,
      layer: i % 3 === 0 ? 1 : 0,
    }));

    const MAX_HAIL = 42;
    const hails: Hail[] = Array.from({ length: MAX_HAIL }, (_, i) => ({
      x: ((i * 73.7) % 100) / 100,
      y: ((i * 39.1) % 100) / 100,
      size: 7 + (i % 4) * 2.2,
      speed: 620 + (i % 5) * 85,
      angle: i * 0.8,
      spin: (i % 2 === 0 ? 1 : -1) * (4 + (i % 3)),
    }));

    const MAX_WIND = 14;
    const winds: WindRibbon[] = Array.from({ length: MAX_WIND }, (_, i) => ({
      x: ((i * 57.3) % 130) / 100 - 0.15,
      y: 0.08 + ((i * 31.7) % 82) / 100,
      len: 130 + (i % 5) * 48,
      amp: 5 + (i % 3) * 3,
      speed: 190 + (i % 6) * 48,
      phase: i * 1.4,
    }));

    let elapsed = 0;
    let lastTime = performance.now();
    let flashAlpha = 0;
    let flashTimer = 2.4;
    let timerId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const { weather: w, severity: sev } = stateRef.current;
      const windNorm = Math.min(1.3, w.windKmh / 90);
      const rainNorm = Math.min(1.25, w.rainMmH / 90);

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle wind gust ribbons sweeping across foreground
      if (w.windKmh > 10) {
        const count = Math.min(MAX_WIND, Math.max(3, Math.round(windNorm * MAX_WIND)));
        const rgb =
          sev === 'critical'
            ? '254, 205, 211'
            : sev === 'attention'
              ? '253, 230, 178'
              : '186, 230, 253';
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.2 + windNorm * 0.7;
        ctx.strokeStyle = `rgba(${rgb}, ${Math.min(0.24, 0.07 + windNorm * 0.14).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < count; i += 1) {
          const wr = winds[i];
          wr.x += ((wr.speed * (0.45 + windNorm * 2.0)) / width) * dt;
          if (wr.x > 1.18) wr.x = -0.24;
          const sx = wr.x * width;
          const sy = wr.y * height;
          const seg = wr.len * (0.75 + windNorm * 0.85);
          for (let s = 0; s <= 6; s += 1) {
            const frac = s / 6;
            const px = sx + frac * seg;
            const py = sy + Math.sin(px * 0.012 + elapsed * (2.6 + windNorm * 3.5) + wr.phase) * wr.amp;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // 2. Foreground slanted rainfall streaks (calibrated low enough for full legibility)
      if (w.rainMmH > 1) {
        const slant = 0.08 + (w.windKmh / 100) * 0.45;
        const count = Math.min(MAX_RAIN, Math.max(16, Math.round(rainNorm * MAX_RAIN)));
        const rgb =
          sev === 'critical'
            ? '248, 222, 230'
            : sev === 'attention'
              ? '254, 240, 212'
              : '196, 236, 255';

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = `rgba(${rgb}, ${Math.min(0.32, 0.12 + rainNorm * 0.18).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < count; i += 1) {
          const d = drops[i];
          const spd = d.speed * (0.7 + rainNorm * 0.7);
          d.y += (spd / height) * dt;
          d.x += ((spd * slant) / width) * dt;
          if (d.y > 1.04) {
            d.y = -0.06;
            d.x = ((i * 71.3 + elapsed * 41) % 100) / 100 - slant * 0.25;
          }
          if (d.x > 1.08) d.x -= 1.14;
          if (d.x < -0.1) d.x += 1.14;
          const x = d.x * width;
          const y = d.y * height;
          const l = d.len * (0.75 + rainNorm * 0.55);
          ctx.moveTo(x, y);
          ctx.lineTo(x + l * slant, y + l);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 3. Foreground glossy falling hailstones with ice streaks
      if (w.hailIntensity > 0) {
        const hailNorm = w.hailIntensity / 3;
        const count = Math.min(MAX_HAIL, Math.round(12 + hailNorm * (MAX_HAIL - 12)));
        const drift = 0.15 + (w.windKmh / 115) * 0.35;

        ctx.save();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i < count; i += 1) {
          const h = hails[i];
          const spd = h.speed * (0.8 + hailNorm * 0.45);
          h.y += (spd / height) * dt;
          h.x += ((spd * drift) / width) * dt;
          h.angle += h.spin * dt;
          if (h.y > 1.04) {
            h.y = -0.05;
            h.x = ((i * 63.1 + elapsed * 59) % 100) / 100 - drift * 0.2;
          }
          if (h.x > 1.08) h.x -= 1.14;
          const x = h.x * width;
          const y = h.y * height;
          ctx.moveTo(x - 16 * drift, y - 16);
          ctx.lineTo(x, y);
        }
        ctx.stroke();

        for (let i = 0; i < count; i += 1) {
          const h = hails[i];
          const x = h.x * width;
          const y = h.y * height;
          const sz = h.size * (0.85 + hailNorm * 0.35);
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.translate(x, y);
          ctx.rotate(h.angle);
          ctx.drawImage(iceSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // 4. Subtle atmospheric lightning screen sheen
      if (w.lightningActive) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          flashAlpha = 0.14;
          flashTimer = 2.6 + (Math.sin(elapsed * 4.7) * 0.5 + 0.5) * 3.4;
        }
      }
      flashAlpha = Math.max(0, flashAlpha - dt * 1.1);
      if (flashAlpha > 0.005) {
        ctx.fillStyle = `rgba(224, 242, 254, ${flashAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      timerId = window.setTimeout(tick, 32);
    };

    tick();

    return () => {
      disposed = true;
      window.clearTimeout(timerId);
      window.removeEventListener('resize', resize);
    };
  }, [prefersReducedMotion]);

  return prefersReducedMotion ? null : (
    <canvas
      ref={canvasRef}
      data-testid="weather-events-foreground"
      aria-hidden="true"
      className="fixed inset-0 z-20 w-full h-full pointer-events-none"
    />
  );
};
