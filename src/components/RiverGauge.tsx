import { motion } from "motion/react";
import type { AlertSeverity } from "../types/climate";
import { TONE } from "./DesignSystem";

export function RiverGauge({
  river,
  floor,
  attention,
  critical,
  severity,
}: {
  river: number;
  floor: number;
  attention: number;
  critical: number;
  severity: AlertSeverity;
}) {
  const max = Math.ceil(Math.max(6, river + 0.6, floor + 1.6, critical + 0.8));
  const pct = (value: number) =>
    Math.max(0, Math.min(100, (value / max) * 100));
  const color = TONE[severity].color;
  const refs = [
    { value: attention, label: "Atenção", color: "#fbbf24" },
    { value: critical, label: "Crítico", color: "#fb7185" },
    { value: floor, label: "Piso", color: "#e2e8f0" },
  ];
  return (
    <div
      className="glass-inset relative h-full min-h-72 overflow-hidden rounded-3xl"
      role="img"
      aria-label={`Rio em ${river.toLocaleString("pt-BR")} metros; piso em ${floor.toLocaleString("pt-BR")} metros; atenção em ${attention.toLocaleString("pt-BR")} metros; crítico em ${critical.toLocaleString("pt-BR")} metros.`}
    >
      {Array.from({ length: max + 1 }, (_, i) => (
        <div
          key={i}
          className="absolute inset-x-0 flex items-center gap-2 pl-3"
          style={{ bottom: `${pct(i)}%` }}
        >
          <span className="w-7 text-xs text-slate-400">{i} m</span>
          <span className="h-px flex-1 bg-white/5" />
        </div>
      ))}
      <motion.div
        className="absolute inset-x-0 bottom-0"
        initial={false}
        animate={{ height: `${pct(river)}%` }}
        transition={{ type: "spring", stiffness: 55, damping: 16 }}
        style={{ background: `linear-gradient(${color}70, ${color}09)` }}
      >
        <svg
          className="fx animate-wave absolute -top-2 left-0 h-3 w-[200%]"
          viewBox="0 0 100 12"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 V12 H0Z"
            fill={`${color}70`}
          />
        </svg>
      </motion.div>
      {refs.map((ref) => (
        <div
          key={ref.label}
          className="absolute inset-x-10 border-t border-dashed"
          style={{
            bottom: `${pct(ref.value)}%`,
            borderColor: `${ref.color}90`,
          }}
        >
          <span
            className="absolute right-0 -translate-y-full whitespace-nowrap pb-1 text-xs tabular-nums"
            style={{ color: ref.color }}
          >
            {ref.label} {ref.value.toLocaleString("pt-BR")} m
          </span>
        </div>
      ))}
      <motion.div
        className="absolute left-12"
        initial={false}
        animate={{ bottom: `${pct(river)}%` }}
        transition={{ type: "spring", stiffness: 55, damping: 16 }}
      >
        <span className="glass-strong mb-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold">
          {river.toLocaleString("pt-BR")} m
        </span>
      </motion.div>
    </div>
  );
}
