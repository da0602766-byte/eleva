import {
  CloudHail,
  CloudRain,
  MapPin,
  Package,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
  Thermometer,
  Waves,
  Wind,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import {
  EVENT_TYPE_LABELS,
  HAIL_LABELS,
  SEVERITY_LABELS,
  WEATHER_PRESETS,
  evaluateWeatherSeverity,
  formatBrlFromCents,
} from "../engine/weatherEngine";
import type { ExpertTip } from "../engine/expertTips";
import type {
  AlertSeverity,
  AlertThresholds,
  ChecklistTask,
  ClimateAlert,
  CompanyProfile,
  NavSection,
  PortfolioExposureSummary,
  WeatherConditions,
  WeatherEvaluation,
} from "../types/climate";
import { ClimateChartsPanel } from "./ClimateChartsPanel";
import { ExpertTipCard } from "./ExpertTipCard";
import { WeatherEventMonitorCanvas } from "./WeatherEventMonitorCanvas";
import {
  CardTitle,
  Glass,
  ProgressRing,
  RangeField,
  SeverityPill,
  TONE,
} from "./DesignSystem";
import { RiverGauge } from "./RiverGauge";

interface DashboardViewProps {
  company: CompanyProfile;
  weather: WeatherConditions;
  thresholds: AlertThresholds;
  evaluation: WeatherEvaluation;
  exposure: PortfolioExposureSummary;
  alerts: ClimateAlert[];
  checklist: ChecklistTask[];
  animationsEnabled: boolean;
  onToggleAnimations: () => void;
  onWeatherChange: (weather: WeatherConditions) => void;
  onNavigate: (section: NavSection) => void;
  onToggleTaskDone: (id: string) => void;
  onAddTipToChecklist: (tip: ExpertTip) => boolean;
  onOpenActionModal: (title?: string) => void;
}

export function DashboardView({
  company,
  weather,
  thresholds,
  evaluation: ev,
  exposure,
  alerts,
  checklist,
  animationsEnabled,
  onToggleAnimations,
  onWeatherChange,
  onNavigate,
  onToggleTaskDone,
  onAddTipToChecklist,
  onOpenActionModal,
}: DashboardViewProps) {
  const done = checklist.filter((task) => task.status === "done").length;
  const percent = checklist.length
    ? Math.round((done / checklist.length) * 100)
    : 0;
  const update = <K extends keyof WeatherConditions>(
    key: K,
    value: WeatherConditions[K],
  ) => onWeatherChange({ ...weather, [key]: value });
  const floorGap = Math.round(
    (company.floorElevationM - weather.riverLevelM) * 100,
  );
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const priorityTasks = checklist
    .filter((task) => task.status !== "done")
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
    .slice(0, 4);
  const metrics: {
    label: string;
    value: string;
    unit?: string;
    icon: typeof Waves;
    severity?: AlertSeverity;
  }[] = [
    {
      label: "Rio",
      value: weather.riverLevelM.toLocaleString("pt-BR"),
      unit: "m",
      icon: Waves,
      severity: ev.riverStatus,
    },
    {
      label: "Rajadas",
      value: String(weather.windKmh),
      unit: "km/h",
      icon: Wind,
      severity: ev.windStatus,
    },
    {
      label: "Chuva",
      value: String(weather.rainMmH),
      unit: "mm/h",
      icon: CloudRain,
      severity: ev.rainStatus,
    },
    {
      label: "Granizo",
      value: HAIL_LABELS[weather.hailIntensity],
      icon: CloudHail,
      severity: ev.hailStatus,
    },
    {
      label: "Raios",
      value: weather.lightningActive ? "Ativos" : "Desligados",
      icon: Zap,
      severity: weather.lightningActive ? "attention" : "normal",
    },
    {
      label: "Temperatura",
      value: String(weather.temperatureC),
      unit: "°C",
      icon: Thermometer,
    },
  ];
  const activePreset = WEATHER_PRESETS.find((preset) =>
    (Object.keys(weather) as (keyof WeatherConditions)[]).every(
      (key) => preset.conditions[key] === weather[key],
    ),
  )?.id;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-12">
        <Glass
          severity={ev.severity}
          className={`relative overflow-hidden p-5 sm:p-7 lg:col-span-8 ${ev.severity === "critical" ? "eleva-glow-critical" : ev.severity === "attention" ? "eleva-glow-attention" : ""}`}
          aria-labelledby="unit-title"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
            style={{ background: TONE[ev.severity].color }}
          />
          {ev.severity !== "normal" && (
            <div
              aria-hidden="true"
              className="eleva-light-sweep absolute inset-x-0 top-0 h-0.5 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
            />
          )}
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="design-eyebrow">Situação da unidade</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-300">
                <MapPin className="h-4 w-4 text-sky-300" aria-hidden="true" />
                {company.unitName} · {company.city}, {company.state}
              </p>
            </div>
            <button
              type="button"
              className="design-button"
              aria-pressed={!animationsEnabled}
              onClick={onToggleAnimations}
            >
              {animationsEnabled ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {animationsEnabled ? "Pausar animações" : "Retomar animações"}
            </button>
          </div>
          <div className="relative mt-7 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="max-w-md">
              <SeverityPill severity={ev.severity} />
              <motion.h1
                id="unit-title"
                key={ev.primaryEvent}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-[40px] sm:leading-tight"
              >
                {EVENT_TYPE_LABELS[ev.primaryEvent]}
              </motion.h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {ev.summary}
              </p>
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="text-sm text-slate-400">Nível do rio</p>
              <p className="mt-1 text-6xl font-extralight leading-none tracking-tighter tabular-nums text-white sm:text-7xl">
                {weather.riverLevelM.toLocaleString("pt-BR", {
                  minimumFractionDigits: 1,
                })}
                <span className="ml-1 text-2xl text-slate-400">m</span>
              </p>
              <p
                className={`mt-2 text-sm ${floorGap < 0 ? "text-rose-200" : "text-slate-400"}`}
              >
                {Math.abs(floorGap)} cm {floorGap < 0 ? "acima" : "abaixo"} do
                piso
              </p>
            </div>
          </div>
          <dl className="relative mt-7 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {metrics.map(({ label, value, unit, icon: Icon, severity }) => (
              <div
                key={label}
                className="glass-inset min-w-0 rounded-2xl px-3 py-3"
              >
                <dt className="flex items-center justify-between gap-1 text-xs text-slate-400">
                  {label}
                  <Icon
                    className="h-3.5 w-3.5 shrink-0 text-sky-300"
                    aria-hidden="true"
                  />
                </dt>
                <dd className="mt-2 text-base font-semibold tabular-nums text-white">
                  {value}
                  {unit && (
                    <span className="ml-1 text-xs font-normal text-slate-400">
                      {unit}
                    </span>
                  )}
                </dd>
                <dd
                  className={`mt-1 text-xs ${severity ? TONE[severity].text : "text-slate-400"}`}
                >
                  {severity ? SEVERITY_LABELS[severity] : "Ambiente"}
                </dd>
              </div>
            ))}
          </dl>
        </Glass>
        <Glass className="flex flex-col p-5 lg:col-span-4">
          <CardTitle eyebrow="Rio × piso" title="Régua hidrométrica" />
          <p className="mb-4 mt-1 text-sm text-slate-400">
            Nível do rio em relação à cota do piso e aos limites da unidade.
          </p>
          <div className="flex-1">
            <RiverGauge
              river={weather.riverLevelM}
              floor={company.floorElevationM}
              attention={thresholds.riverAttentionM}
              critical={thresholds.riverCriticalM}
              severity={ev.riverStatus}
            />
          </div>
        </Glass>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Glass className="p-5 sm:p-6 lg:col-span-7">
          <CardTitle
            eyebrow="Controles da simulação"
            title="Ajuste o cenário"
          />
          <div
            className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3"
            role="group"
            aria-label="Cenários rápidos"
          >
            {WEATHER_PRESETS.map((preset) => {
              const severity = evaluateWeatherSeverity(
                preset.conditions,
                thresholds,
                company.floorElevationM,
              ).severity;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="design-preset glass-inset"
                  aria-pressed={activePreset === preset.id}
                  onClick={() => onWeatherChange({ ...preset.conditions })}
                >
                  <span className="text-sm font-semibold text-white">
                    {preset.shortLabel}
                  </span>
                  <span className="mt-2 block text-xs tabular-nums text-slate-400">
                    {preset.conditions.riverLevelM.toLocaleString("pt-BR")} m ·{" "}
                    {preset.conditions.windKmh} km/h
                  </span>
                  <span className={`mt-1 block text-xs ${TONE[severity].text}`}>
                    {SEVERITY_LABELS[severity]}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 space-y-5">
            <RangeField
              label="Nível do rio"
              unit="m"
              value={weather.riverLevelM}
              min={0.4}
              max={6}
              step={0.1}
              severity={ev.riverStatus}
              onChange={(value) => update("riverLevelM", value)}
              marks={[
                { label: "Atenção", value: thresholds.riverAttentionM },
                { label: "Piso", value: company.floorElevationM },
                { label: "Crítico", value: thresholds.riverCriticalM },
              ]}
            />
            <RangeField
              label="Rajadas de vento"
              unit="km/h"
              value={weather.windKmh}
              min={0}
              max={180}
              severity={ev.windStatus}
              onChange={(value) => update("windKmh", value)}
            />
            <RangeField
              label="Chuva"
              unit="mm/h"
              value={weather.rainMmH}
              min={0}
              max={200}
              severity={ev.rainStatus}
              onChange={(value) => update("rainMmH", value)}
            />
            <RangeField
              label="Temperatura"
              unit="°C"
              value={weather.temperatureC}
              min={-5}
              max={50}
              onChange={(value) => update("temperatureC", value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-slate-300">
                Granizo
                <select
                  className="design-input mt-2 w-full"
                  value={weather.hailIntensity}
                  onChange={(event) =>
                    update("hailIntensity", Number(event.target.value))
                  }
                >
                  {[0, 1, 2, 3].map((value) => (
                    <option key={value} value={value}>
                      {HAIL_LABELS[value]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                role="switch"
                aria-label="Tempestade elétrica"
                aria-checked={weather.lightningActive}
                onClick={() =>
                  update("lightningActive", !weather.lightningActive)
                }
                className="glass-inset flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
              >
                <span className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-sky-300" />
                  Raios
                </span>
                <span
                  className={`design-switch ${weather.lightningActive ? "is-on" : ""}`}
                  aria-hidden="true"
                >
                  <span />
                </span>
              </button>
            </div>
          </div>
        </Glass>
        <div className="space-y-4 lg:col-span-5">
          <Glass className="overflow-hidden p-5">
            <CardTitle eyebrow="Eventos climáticos" title="Monitor animado" />
            <p className="mb-4 mt-1 text-sm text-slate-400">
              Chuva, vento, granizo e raios acompanham o cenário.
            </p>
            <WeatherEventMonitorCanvas
              weather={weather}
              severity={ev.severity}
              floorElevationM={company.floorElevationM}
              riverAttentionM={thresholds.riverAttentionM}
              riverCriticalM={thresholds.riverCriticalM}
              animationsEnabled={animationsEnabled}
            />
          </Glass>
          <Glass className="p-5">
            <CardTitle
              eyebrow="Patrimônio da unidade"
              title="Exposição no cenário"
            >
              <Package className="h-5 w-5 text-sky-300" />
            </CardTitle>
            <p className="mt-4 text-3xl font-light tracking-tight text-white">
              {formatBrlFromCents(exposure.atRiskValueCents)}
            </p>
            <p className="mt-2 text-sm text-slate-300">
              {exposure.atRiskCount} de {exposure.totalCount} bens expostos ·{" "}
              {exposure.protectedCount} protegidos
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Valor cadastrado dos bens em risco. Não representa uma estimativa
              de perda.
            </p>
            <button
              type="button"
              className="design-button mt-4 w-full"
              onClick={() => onNavigate("assets")}
            >
              Revisar meus bens
            </button>
          </Glass>
        </div>
      </div>

      <ClimateChartsPanel
        weather={weather}
        thresholds={thresholds}
        severity={ev.severity}
        floorElevationM={company.floorElevationM}
        exposure={exposure}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Glass className="p-5 sm:p-6">
          <CardTitle eyebrow="Prepare sua equipe" title="Checklist preventivo">
            <button
              className="design-button"
              type="button"
              onClick={() => onNavigate("checklists")}
            >
              Ver checklist
            </button>
          </CardTitle>
          <div className="my-4 flex items-center gap-4">
            <ProgressRing percent={percent} />
            <div>
              <p className="text-lg font-semibold text-white">
                {done} de {checklist.length} ações concluídas
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Comece pelas ações de maior prioridade.
              </p>
            </div>
          </div>
          <div className="divide-y divide-white/7">
            {priorityTasks.length ? (
              priorityTasks.map((task) => (
                <label
                  key={task.id}
                  className="flex cursor-pointer items-start gap-3 py-3"
                >
                  <input
                    type="checkbox"
                    checked={task.status === "done"}
                    onChange={() => onToggleTaskDone(task.id)}
                    className="mt-1 size-5 shrink-0 accent-sky-400"
                  />
                  <span>
                    <span className="block text-sm text-white">
                      {task.title}
                    </span>
                    <span className="mt-1 block text-xs text-slate-400">
                      {EVENT_TYPE_LABELS[task.eventType]} ·{" "}
                      {task.owner || "Equipe"}
                    </span>
                  </span>
                </label>
              ))
            ) : (
              <p className="py-3 text-sm text-slate-300">
                {checklist.length
                  ? "Todas as ações foram concluídas."
                  : "Cadastre as primeiras ações preventivas da unidade."}
              </p>
            )}
          </div>
        </Glass>
        <Glass className="p-5 sm:p-6">
          <CardTitle
            eyebrow="Acompanhe o cenário"
            title="Alertas e próximos passos"
          >
            <ShieldAlert className="h-5 w-5 text-sky-300" />
          </CardTitle>
          <div className="mt-4 space-y-2">
            {alerts.length ? (
              alerts.slice(0, 3).map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  className="glass-inset w-full rounded-2xl p-4 text-left transition hover:bg-white/5"
                  onClick={() => onOpenActionModal(alert.title)}
                >
                  <span
                    className={`block text-sm font-semibold ${alert.severity === "critical" ? "text-rose-200" : alert.severity === "attention" ? "text-amber-200" : "text-sky-200"}`}
                  >
                    {alert.title}
                  </span>
                  <span className="mt-1 block text-sm text-slate-400">
                    {alert.description}
                  </span>
                </button>
              ))
            ) : (
              <p className="py-4 text-sm text-slate-300">
                Nenhum alerta ativo no cenário atual.
              </p>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="design-button"
              onClick={() => onNavigate("alerts")}
            >
              Central de alertas
            </button>
            <button
              type="button"
              className="design-button"
              onClick={() => onNavigate("assistant")}
            >
              <Sparkles className="h-4 w-4" />
              Abrir assistente
            </button>
          </div>
        </Glass>
      </div>
      <ExpertTipCard onAddTipToChecklist={onAddTipToChecklist} />
    </div>
  );
}
