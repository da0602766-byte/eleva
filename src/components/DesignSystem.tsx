import { motion } from "motion/react";
import {
  useId,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { SEVERITY_LABELS } from "../engine/weatherEngine";
import type { AlertSeverity } from "../types/climate";

export const TONE = {
  normal: { color: "#53c7f8", text: "text-sky-300" },
  attention: { color: "#fbbf24", text: "text-amber-300" },
  critical: { color: "#fb7185", text: "text-rose-300" },
} satisfies Record<AlertSeverity, { color: string; text: string }>;

export function Atmosphere({ severity }: { severity: AlertSeverity }) {
  return (
    <div
      aria-hidden="true"
      className="design-atmosphere pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="fx animate-aurora-a absolute -left-[15%] -top-[30%] h-[70vmax] w-[70vmax] rounded-full opacity-[0.12] blur-[110px]"
        style={{ backgroundColor: "#53c7f8" }}
      />
      <div
        className="fx animate-aurora-b absolute -right-[22%] top-[5%] h-[58vmax] w-[58vmax] rounded-full opacity-[0.10] blur-[120px]"
        style={{
          backgroundColor:
            severity === "normal" ? "#2dd4bf" : TONE[severity].color,
        }}
      />
      <div
        className="fx animate-aurora-c absolute -bottom-[35%] left-[18%] h-[62vmax] w-[62vmax] rounded-full opacity-[0.12] blur-[120px]"
        style={{ backgroundColor: "#6366f1" }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_50%_0%,black_15%,transparent_70%)]" />
    </div>
  );
}

export function Glass({
  children,
  className = "",
  severity,
  ...props
}: HTMLAttributes<HTMLElement> & {
  severity?: AlertSeverity;
  children: ReactNode;
}) {
  return (
    <section
      {...props}
      data-severity={severity}
      className={`glass glass-edge rounded-3xl ${className}`}
      style={
        {
          "--edge-color": severity ? TONE[severity].color : undefined,
          ...props.style,
        } as CSSProperties
      }
    >
      {children}
    </section>
  );
}

export function SeverityPill({ severity }: { severity: AlertSeverity }) {
  return (
    <span className="design-severity" data-severity={severity}>
      <span aria-hidden="true" />
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

export function CardTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        {eyebrow && <p className="design-eyebrow">{eyebrow}</p>}
        <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

export function WaveMark() {
  return (
    <span aria-hidden="true" className="design-wave-mark">
      <svg
        viewBox="0 0 80 20"
        preserveAspectRatio="none"
        className="fx animate-wave absolute left-0 top-[28%] h-[26%] w-[200%]"
      >
        <path
          d="M0 10 Q10 2 20 10 T40 10 T60 10 T80 10"
          fill="none"
          stroke="white"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <svg
        viewBox="0 0 80 20"
        preserveAspectRatio="none"
        className="fx animate-wave-slow absolute left-0 top-[52%] h-[26%] w-[200%] opacity-60"
      >
        <path
          d="M0 10 Q10 2 20 10 T40 10 T60 10 T80 10"
          fill="none"
          stroke="#bae9fd"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

export function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
  severity,
  marks = [],
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (value: number) => void;
  severity?: AlertSeverity;
  marks?: { value: number; label: string }[];
}) {
  const id = useId();
  const pct = (v: number) =>
    Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100));
  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm text-slate-300">
          {label}
        </label>
        <div className="flex items-center gap-2">
          {severity && <SeverityPill severity={severity} />}
          <output
            htmlFor={id}
            className="text-sm font-semibold tabular-nums text-white"
          >
            {value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} {unit}
          </output>
        </div>
      </div>
      <input
        id={id}
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={
          {
            "--fill": `${pct(value)}%`,
            "--fill-color": TONE[severity ?? "normal"].color,
          } as CSSProperties
        }
      />
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
        {marks.map((mark) => (
          <span key={mark.label}>
            {mark.label}: {mark.value.toLocaleString("pt-BR")} {unit}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProgressRing({ percent }: { percent: number }) {
  const circumference = 2 * Math.PI * 36;
  return (
    <svg
      viewBox="0 0 88 88"
      className="h-24 w-24 shrink-0"
      role="img"
      aria-label={`${percent}% do checklist concluído`}
    >
      <circle
        cx="44"
        cy="44"
        r="36"
        fill="none"
        stroke="rgb(255 255 255 / .08)"
        strokeWidth="6"
      />
      <motion.circle
        initial={false}
        animate={{ strokeDashoffset: circumference * (1 - percent / 100) }}
        transition={{ duration: 0.5 }}
        cx="44"
        cy="44"
        r="36"
        fill="none"
        stroke="#53c7f8"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={circumference}
        transform="rotate(-90 44 44)"
      />
      <text x="44" y="49" textAnchor="middle" fill="white" fontSize="18">
        {percent}%
      </text>
    </svg>
  );
}
