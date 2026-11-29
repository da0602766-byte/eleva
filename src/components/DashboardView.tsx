import React from 'react';
import {
  AlertTriangle,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  CloudLightning,
  ClipboardList,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  EVENT_TYPE_LABELS,
  HAIL_LABELS,
  SEVERITY_LABELS,
  WEATHER_PRESETS,
  formatBrlFromCents,
} from '../engine/weatherEngine';
import type { ExpertTip } from '../engine/expertTips';
import { ClimateChartsPanel } from './ClimateChartsPanel';
import { ExpertTipCard } from './ExpertTipCard';
import { WeatherEventMonitorCanvas } from './WeatherEventMonitorCanvas';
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
} from '../types/climate';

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
  onWeatherChange: (next: WeatherConditions) => void;
  onNavigate: (section: NavSection) => void;
  onToggleTaskDone: (taskId: string) => void;
  onAddTipToChecklist: (tip: ExpertTip) => boolean;
  onOpenActionModal: (title?: string) => void;
}

const SEVERITY_STYLE: Record<
  AlertSeverity,
  { surface: string; border: string; text: string; bar: string }
> = {
  normal: {
    surface: 'bg-[#081221]/90',
    border: 'border-white/12',
    text: 'text-sky-300',
    bar: 'bg-sky-400',
  },
  attention: {
    surface: 'bg-gradient-to-r from-[#231608]/94 via-[#16120c]/92 to-[#091221]/92',
    border: 'border-amber-400/60 eleva-glow-attention',
    text: 'text-amber-300',
    bar: 'bg-amber-400',
  },
  critical: {
    surface: 'bg-gradient-to-r from-[#280811]/95 via-[#180a11]/94 to-[#0a1120]/92',
    border: 'border-rose-400/65 eleva-glow-critical',
    text: 'text-rose-300',
    bar: 'bg-rose-400',
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  company,
  weather,
  thresholds,
  evaluation,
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
}) => {
  const style = SEVERITY_STYLE[evaluation.severity];
  const isAlertActive = evaluation.severity !== 'normal' || alerts.length > 0;
  const isCritical = evaluation.severity === 'critical';

  const doneCount = checklist.filter((t) => t.status === 'done').length;
  const checklistPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const activeEventsList: string[] = [];
  if (evaluation.riverStatus !== 'normal') {
    activeEventsList.push(
      evaluation.riverStatus === 'critical'
        ? `Rio em cota crítica (${weather.riverLevelM.toFixed(1)} m)`
        : `Rio em elevação (${weather.riverLevelM.toFixed(1)} m)`,
    );
  }
  if (evaluation.windStatus !== 'normal') {
    activeEventsList.push(
      evaluation.windStatus === 'critical'
        ? `Vendaval intenso (${Math.round(weather.windKmh)} km/h)`
        : `Rajadas de vento (${Math.round(weather.windKmh)} km/h)`,
    );
  }
  if (evaluation.rainStatus !== 'normal') {
    activeEventsList.push(
      evaluation.rainStatus === 'critical'
        ? `Chuva extrema (${Math.round(weather.rainMmH)} mm/h)`
        : `Chuva forte (${Math.round(weather.rainMmH)} mm/h)`,
    );
  }
  if (weather.hailIntensity > 0) {
    activeEventsList.push(HAIL_LABELS[weather.hailIntensity]);
  }
  if (weather.lightningActive) {
    activeEventsList.push('Tempestade elétrica');
  }

  const riverPct = Math.min(
    100,
    Math.round((weather.riverLevelM / Math.max(thresholds.riverCriticalM * 1.15, 5)) * 100),
  );
  const windPct = Math.min(
    100,
    Math.round((weather.windKmh / Math.max(thresholds.windCriticalKmh * 1.25, 100)) * 100),
  );
  const rainPct = Math.min(
    100,
    Math.round((weather.rainMmH / Math.max(thresholds.rainCriticalMmH * 1.25, 90)) * 100),
  );
  const hailPct = Math.min(
    100,
    Math.round(((weather.hailIntensity + (weather.lightningActive ? 1 : 0)) / 4) * 100),
  );

  const activePresetId = WEATHER_PRESETS.find(
    (p) =>
      Math.abs(p.conditions.riverLevelM - weather.riverLevelM) < 0.05 &&
      Math.abs(p.conditions.windKmh - weather.windKmh) < 1 &&
      Math.abs(p.conditions.rainMmH - weather.rainMmH) < 1 &&
      p.conditions.hailIntensity === weather.hailIntensity &&
      p.conditions.lightningActive === weather.lightningActive,
  )?.id;

  const updateWeatherField = <K extends keyof WeatherConditions>(
    field: K,
    value: WeatherConditions[K],
  ) => {
    onWeatherChange({ ...weather, [field]: value });
  };

  const priorityTasks = checklist
    .filter((t) => t.status !== 'done')
    .sort((a, b) => {
      const aMatch = a.eventType === evaluation.primaryEvent ? 0 : 1;
      const bMatch = b.eventType === evaluation.primaryEvent ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      const order = { high: 0, medium: 1, low: 2 };
      return order[a.priority] - order[b.priority];
    })
    .slice(0, 4);

  return (
    <div className="space-y-5">
      {/* Executive Status Banner with Luminous Warning Beacons during Active Alerts */}
      <section
        className={`relative overflow-hidden rounded-lg border ${style.border} ${style.surface} shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`}
      >
        {/* Top Light-Emitting Sweep Bar when Alert is Active */}
        {isAlertActive && (
          <div
            aria-hidden="true"
            className={`relative h-1 w-full overflow-hidden ${
              isCritical ? 'bg-rose-600/80' : 'bg-amber-500/80'
            }`}
          >
            <div
              className={`eleva-light-sweep absolute inset-y-0 w-1/2 ${
                isCritical
                  ? 'bg-gradient-to-r from-transparent via-rose-200 to-transparent'
                  : 'bg-gradient-to-r from-transparent via-amber-100 to-transparent'
              }`}
            />
          </div>
        )}

        <div className="p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            {/* Emitting Beacon Lamp during Alerts; Clean Quiet Icon in Normal */}
            <div className="relative shrink-0 mt-0.5 flex items-center justify-center w-11 h-11">
              {isAlertActive && (
                <span
                  aria-hidden="true"
                  className={`eleva-beacon-ring absolute inset-0 rounded-full ${
                    isCritical ? 'bg-rose-500/50' : 'bg-amber-400/50'
                  }`}
                />
              )}
              <div
                className={`relative w-10 h-10 rounded-md flex items-center justify-center border ${
                  isCritical
                    ? 'bg-rose-500 text-white border-rose-300 shadow-[0_0_24px_rgba(244,63,94,0.9)]'
                    : evaluation.severity === 'attention'
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_22px_rgba(251,191,36,0.85)]'
                      : 'bg-sky-500/14 text-sky-300 border-sky-400/25'
                }`}
              >
                {isCritical ? (
                  <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                ) : evaluation.severity === 'attention' ? (
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-semibold tracking-wide">
                <span className={style.text}>Nível {SEVERITY_LABELS[evaluation.severity]}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="text-slate-300">{EVENT_TYPE_LABELS[evaluation.primaryEvent]}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="text-slate-400">
                  {company.name} — {company.unitName} ({company.city}/{company.state})
                </span>
              </div>
              <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-white">
                {evaluation.headline}
              </h1>
              <p className="mt-1 text-sm text-slate-300 max-w-3xl leading-relaxed">
                {evaluation.summary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isAlertActive ? (
              <button
                type="button"
                onClick={() => onOpenActionModal(evaluation.headline)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isCritical
                    ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-[0_0_20px_rgba(244,63,94,0.55)]'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
                }`}
              >
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
                Plano preventivo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('alerts')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-white/14 bg-white/5 hover:bg-white/10 text-sm font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <AlertTriangle className="w-4 h-4 text-slate-300" aria-hidden="true" />
                Central de alertas
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-white/14 bg-white/5 hover:bg-white/10 text-sm font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-sky-300" aria-hidden="true" />
              Abrir assistente
            </button>
          </div>
        </div>
      </section>

      {/* Unified Architectural 4-Column Telemetry Strip (replaces repetitive floating boxes) */}
      <section
        aria-label="Indicadores climáticos simulados"
        className="rounded-lg border border-white/12 bg-[#081221]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10"
      >
        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-400">Nível do Rio</span>
            <span className={`font-semibold ${SEVERITY_STYLE[evaluation.riverStatus].text}`}>
              {SEVERITY_LABELS[evaluation.riverStatus]}
            </span>
          </div>
          <div className="mt-1.5 text-[26px] font-bold tracking-tight text-white font-mono-tabular leading-none">
            {weather.riverLevelM.toFixed(1)} <span className="text-sm font-medium text-slate-400">m</span>
          </div>
          <div className="mt-3 h-1 w-full rounded-sm bg-white/10 overflow-hidden" aria-hidden="true">
            <div
              className={`h-full transition-all duration-300 ${SEVERITY_STYLE[evaluation.riverStatus].bar}`}
              style={{ width: `${riverPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-400 font-mono-tabular">
            Piso {company.floorElevationM.toFixed(1)} m · Crítico {thresholds.riverCriticalM.toFixed(1)} m
          </p>
        </div>

        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-400">Velocidade do Vento</span>
            <span className={`font-semibold ${SEVERITY_STYLE[evaluation.windStatus].text}`}>
              {SEVERITY_LABELS[evaluation.windStatus]}
            </span>
          </div>
          <div className="mt-1.5 text-[26px] font-bold tracking-tight text-white font-mono-tabular leading-none">
            {Math.round(weather.windKmh)} <span className="text-sm font-medium text-slate-400">km/h</span>
          </div>
          <div className="mt-3 h-1 w-full rounded-sm bg-white/10 overflow-hidden" aria-hidden="true">
            <div
              className={`h-full transition-all duration-300 ${SEVERITY_STYLE[evaluation.windStatus].bar}`}
              style={{ width: `${windPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-400 font-mono-tabular">
            Atenção {thresholds.windAttentionKmh} · Crítico {thresholds.windCriticalKmh} km/h
          </p>
        </div>

        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-400">Precipitação (Chuva)</span>
            <span className={`font-semibold ${SEVERITY_STYLE[evaluation.rainStatus].text}`}>
              {SEVERITY_LABELS[evaluation.rainStatus]}
            </span>
          </div>
          <div className="mt-1.5 text-[26px] font-bold tracking-tight text-white font-mono-tabular leading-none">
            {Math.round(weather.rainMmH)} <span className="text-sm font-medium text-slate-400">mm/h</span>
          </div>
          <div className="mt-3 h-1 w-full rounded-sm bg-white/10 overflow-hidden" aria-hidden="true">
            <div
              className={`h-full transition-all duration-300 ${SEVERITY_STYLE[evaluation.rainStatus].bar}`}
              style={{ width: `${rainPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-400 font-mono-tabular">
            Atenção {thresholds.rainAttentionMmH} · Crítico {thresholds.rainCriticalMmH} mm/h
          </p>
        </div>

        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-400">Granizo e Raios</span>
            <span className={`font-semibold ${SEVERITY_STYLE[evaluation.hailStatus].text}`}>
              {SEVERITY_LABELS[evaluation.hailStatus]}
            </span>
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight text-white leading-tight truncate">
            {HAIL_LABELS[weather.hailIntensity]}
          </div>
          <div className="mt-3.5 h-1 w-full rounded-sm bg-white/10 overflow-hidden" aria-hidden="true">
            <div
              className={`h-full transition-all duration-300 ${SEVERITY_STYLE[evaluation.hailStatus].bar}`}
              style={{ width: `${hailPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {weather.lightningActive ? 'Descargas elétricas no cenário' : 'Sem descargas elétricas no cenário'}
          </p>
        </div>
      </section>

      {/* Live Climate Event Monitor & Interactive Controls */}
      <section className="rounded-lg border border-white/12 bg-[#081221]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
              Controle e Simulação de Eventos Climáticos
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Selecione um evento ou ajuste os parâmetros abaixo. O plano preventivo abre quando o nível do cenário muda para atenção ou crítico.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Eventos climáticos predefinidos">
            {WEATHER_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onWeatherChange({ ...preset.conditions })}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-white/5 text-slate-200 border-white/12 hover:bg-white/10'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Unboxed Active Events Readout */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-3 text-xs">
          <button
            type="button"
            role="switch"
            aria-label="Animações climáticas"
            aria-checked={animationsEnabled}
            onClick={onToggleAnimations}
            className="inline-flex min-h-9 items-center gap-2 rounded-md border border-sky-400/35 bg-sky-500/10 px-3 py-2 font-semibold text-sky-100 hover:bg-sky-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 cursor-pointer"
          >
            Animações climáticas
            <span className="text-sky-300">{animationsEnabled ? 'Ativas' : 'Pausadas'}</span>
          </button>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-semibold text-slate-400">Eventos em exibição:</span>
            {activeEventsList.length === 0 ? (
              <span className="text-sky-300">Condições estáveis</span>
            ) : (
              activeEventsList.map((evt, idx) => (
                <React.Fragment key={evt}>
                  {idx > 0 && <span className="text-slate-600" aria-hidden="true">·</span>}
                  <span className={style.text}>{evt}</span>
                </React.Fragment>
              ))
            )}
          </div>
        </div>

        {/* Unobstructed Realistic Animated Climate Events Canvas */}
        <div className="mt-3.5">
          <WeatherEventMonitorCanvas
            weather={weather}
            severity={evaluation.severity}
            floorElevationM={company.floorElevationM}
            riverAttentionM={thresholds.riverAttentionM}
            riverCriticalM={thresholds.riverCriticalM}
            animationsEnabled={animationsEnabled}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-end">
          <label className="block">
            <div className="flex justify-between text-xs font-medium text-slate-200 mb-1.5">
              <span>Nível do rio</span>
              <span className="font-mono-tabular text-sky-300">{weather.riverLevelM.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={6}
              step={0.1}
              value={weather.riverLevelM}
              onChange={(e) => updateWeatherField('riverLevelM', Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
              aria-label="Nível do rio em metros"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs font-medium text-slate-200 mb-1.5">
              <span>Velocidade do vento</span>
              <span className="font-mono-tabular text-sky-300">{Math.round(weather.windKmh)} km/h</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={1}
              value={weather.windKmh}
              onChange={(e) => updateWeatherField('windKmh', Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
              aria-label="Velocidade do vento em km/h"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs font-medium text-slate-200 mb-1.5">
              <span>Volume de chuva</span>
              <span className="font-mono-tabular text-sky-300">{Math.round(weather.rainMmH)} mm/h</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={1}
              value={weather.rainMmH}
              onChange={(e) => updateWeatherField('rainMmH', Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
              aria-label="Volume de chuva em mm/h"
            />
          </label>

          <label className="block">
            <div className="flex justify-between gap-2 text-xs font-medium text-slate-200 mb-1.5 whitespace-nowrap">
              <span>Granizo</span>
              <span className="font-mono-tabular text-sky-300">{HAIL_LABELS[weather.hailIntensity]}</span>
            </div>
            <input
              type="range"
              min={0}
              max={3}
              step={1}
              value={weather.hailIntensity}
              onChange={(e) => updateWeatherField('hailIntensity', Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
              aria-label="Intensidade de granizo"
            />
          </label>

          <div className="flex items-center justify-between gap-2 rounded-md border border-white/12 bg-white/4 px-3 py-2">
            <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
              <CloudLightning className="w-4 h-4 text-amber-300" aria-hidden="true" />
              Tempestade elétrica
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={weather.lightningActive}
              onClick={() => updateWeatherField('lightningActive', !weather.lightningActive)}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                weather.lightningActive
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {weather.lightningActive ? 'Ativo' : 'Desligado'}
            </button>
          </div>
        </div>
      </section>

      {/* Executive Analytics Charts: Hydrological Curve & Asset Exposure Breakdown */}
      <ClimateChartsPanel
        weather={weather}
        thresholds={thresholds}
        severity={evaluation.severity}
        floorElevationM={company.floorElevationM}
        exposure={exposure}
      />

      {/* Daily Rotating Expert Asset-Resilience Tip */}
      <ExpertTipCard onAddTipToChecklist={onAddTipToChecklist} />

      {/* Clean Editorial Operations Grid (flat hairlines, zero nested card-in-card clutter) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Portfolio Exposure Column */}
        <section className="rounded-lg border border-white/12 bg-[#081221]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between pb-3 border-b border-white/10">
              <h2 className="text-sm font-bold text-white tracking-tight">Gestão de Bens</h2>
              <span className="text-xs font-mono-tabular text-slate-400">
                {exposure.totalCount} cadastros · {exposure.totalUnits} un.
              </span>
            </div>

            <div className="mt-4">
              <span className="text-xs text-slate-400">Patrimônio monitorado</span>
              <p className="mt-1 text-2xl font-bold text-white font-mono-tabular tracking-tight">
                {formatBrlFromCents(exposure.totalKnownValueCents)}
              </p>
            </div>

            <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 divide-x divide-white/10">
              <div className="pr-3">
                <span className="text-xs text-slate-400">Em risco agora</span>
                <p
                  className={`mt-1 text-xl font-bold font-mono-tabular ${
                    exposure.atRiskCount > 0 ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {exposure.atRiskCount}
                </p>
                <p className="text-[11px] text-slate-400 font-mono-tabular truncate">
                  {formatBrlFromCents(exposure.atRiskValueCents)}
                </p>
              </div>
              <div className="pl-4">
                <span className="text-xs text-slate-400">Protegidos</span>
                <p className="mt-1 text-xl font-bold text-emerald-300 font-mono-tabular">
                  {exposure.protectedCount}
                </p>
                <p className="text-[11px] text-slate-400">No cenário atual</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('assets')}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            Gerenciar bens e ativos
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>

        {/* Illuminated Active Alerts Column */}
        <section
          className={`rounded-lg border p-5 flex flex-col justify-between transition-shadow ${
            alerts.some((a) => a.severity === 'critical')
              ? 'border-rose-400/55 bg-[#120911]/92 eleva-glow-critical'
              : alerts.length > 0
                ? 'border-amber-400/50 bg-[#14100a]/92 eleva-glow-attention'
                : 'border-white/12 bg-[#081221]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
          }`}
        >
          <div>
            <div className="flex items-baseline justify-between pb-3 border-b border-white/10">
              <h2 className="text-sm font-bold text-white tracking-tight">Alertas Ativos</h2>
              <span className="text-xs font-mono-tabular text-slate-400">
                {alerts.length} {alerts.length === 1 ? 'ocorrência' : 'ocorrências'}
              </span>
            </div>

            <div className="mt-3">
              {alerts.length === 0 ? (
                <div className="py-3">
                  <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Nenhum alerta ativo no momento
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                    Todos os parâmetros ambientais e ativos monitorados estão dentro dos limites normais.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-white/10">
                  {alerts.slice(0, 3).map((alert) => {
                    const crit = alert.severity === 'critical';
                    return (
                      <li key={alert.id} className="py-2.5 first:pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenActionModal(alert.title)}
                          className="w-full text-left group cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`shrink-0 w-2 h-2 rounded-full ${
                                  crit
                                    ? 'bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.95)]'
                                    : 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.95)]'
                                }`}
                              />
                              <span className="text-xs font-semibold text-white group-hover:text-sky-200 transition-colors truncate">
                                {alert.title}
                              </span>
                            </span>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                crit ? 'text-rose-300' : 'text-amber-300'
                              }`}
                            >
                              {crit ? 'Crítico' : 'Atenção'}
                            </span>
                          </div>
                          <p className="mt-1 pl-4 text-[11px] text-slate-300 line-clamp-2">
                            {alert.description}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="mt-5 flex gap-2">
            {alerts.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenActionModal(evaluation.headline)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isCritical
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                Ver etapas
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md border border-white/14 bg-white/5 hover:bg-white/10 text-slate-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Central de alertas
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Prevention Checklist Column */}
        <section className="rounded-lg border border-white/12 bg-[#081221]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between pb-3 border-b border-white/10">
              <h2 className="text-sm font-bold text-white tracking-tight">Checklist Preventivo</h2>
              <span className="text-xs font-mono-tabular text-sky-300 font-semibold">
                {doneCount}/{checklist.length} ({checklistPct}%)
              </span>
            </div>

            <div className="mt-3 h-1.5 w-full rounded-sm bg-white/10 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${checklistPct}%` }}
              />
            </div>

            <div className="mt-3 divide-y divide-white/10">
              {priorityTasks.length === 0 ? (
                <p className="py-3 text-xs text-emerald-300">
                  Todas as tarefas preventivas cadastradas foram concluídas.
                </p>
              ) : (
                priorityTasks.map((task) => (
                  <label
                    key={task.id}
                    className="flex items-start gap-2.5 py-2.5 cursor-pointer group"
                  >
                    <input
                      type="checkbox"
                      checked={task.status === 'done'}
                      onChange={() => onToggleTaskDone(task.id)}
                      className="mt-0.5 w-4 h-4 accent-emerald-400 rounded cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-100 group-hover:text-white leading-snug">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {EVENT_TYPE_LABELS[task.eventType]} · {task.owner || 'Equipe'}
                      </p>
                    </div>
                  </label>
                ))
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('checklists')}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-white/14 bg-white/5 hover:bg-white/10 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
          >
            Gerenciar checklists
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      </div>
    </div>
  );
};
