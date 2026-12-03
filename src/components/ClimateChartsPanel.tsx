import React, { useId, useMemo, useState } from 'react';
import {
  buildAssetCategoryBreakdown,
  buildHydroTrendSeries,
} from '../engine/climateAnalytics';
import { formatBrlFromCents } from '../engine/weatherEngine';
import type {
  AlertSeverity,
  AlertThresholds,
  PortfolioExposureSummary,
  WeatherConditions,
} from '../types/climate';

export interface ClimateChartsPanelProps {
  weather: WeatherConditions;
  thresholds: AlertThresholds;
  severity: AlertSeverity;
  floorElevationM: number;
  exposure: PortfolioExposureSummary;
}

export const ClimateChartsPanel: React.FC<ClimateChartsPanelProps> = ({
  weather,
  thresholds,
  severity,
  floorElevationM,
  exposure,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const chartId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const series = useMemo(
    () => buildHydroTrendSeries(weather, thresholds),
    [weather, thresholds],
  );
  const categories = useMemo(
    () => buildAssetCategoryBreakdown(exposure),
    [exposure],
  );

  // SVG Chart 1 geometry (Hydrological Curve + Precipitation Bars)
  const W = 560;
  const H = 216;
  const padL = 40;
  const padR = 54;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxRiverScale = Math.ceil(Math.max(6, floorElevationM + 0.5, thresholds.riverCriticalM + 0.5, ...series.map(point => point.riverM)));
  const gridStep = maxRiverScale > 8 ? 2 : 1;
  const riverTicks = Array.from({ length: Math.floor(maxRiverScale / gridStep) }, (_, index) => (index + 1) * gridStep);

  const xAt = (idx: number) => padL + (idx / Math.max(1, series.length - 1)) * plotW;
  const yRiver = (m: number) => padT + plotH - (Math.min(maxRiverScale, Math.max(0, m)) / maxRiverScale) * plotH;

  const pts = series.map((pt, i) => ({
    ...pt,
    x: xAt(i),
    y: yRiver(pt.riverM),
  }));

  // Smooth cubic bezier path through data points
  const buildSmoothPath = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return '';
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const pastAndCurrentPts = pts.slice(0, 4);
  const forecastPts = pts.slice(3);
  const mainLinePath = buildSmoothPath(pastAndCurrentPts);
  const forecastLinePath = buildSmoothPath(forecastPts);
  const fullAreaPath = `${buildSmoothPath(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const strokeAccent =
    severity === 'critical' ? '#fb7185' : severity === 'attention' ? '#fbbf24' : '#38bdf8';
  const areaGradStart =
    severity === 'critical'
      ? 'rgba(244, 63, 94, 0.36)'
      : severity === 'attention'
        ? 'rgba(245, 158, 11, 0.32)'
        : 'rgba(56, 189, 248, 0.3)';

  const activePoint = hoveredIdx !== null ? pts[hoveredIdx] : pts[3];

  // SVG Chart 2 geometry (Financial Exposure Ring)
  const totalKnown = exposure.totalKnownValueCents;
  const riskRatio = totalKnown > 0 ? Math.min(1, exposure.atRiskValueCents / totalKnown) : 0;
  const safeRatio = totalKnown > 0 ? 1 - riskRatio : 0;
  const protectedPct = totalKnown > 0 ? `${Math.round(safeRatio * 100)}%` : '—';
  const ringR = 46;
  const ringC = 2 * Math.PI * ringR;
  const riskDash = ringC * riskRatio;
  const safeDash = ringC * safeRatio;

  return (
    <section
      aria-label="Análise gráfica de tendência hidrológica e exposição patrimonial"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      {/* Left: Hydrological Curve & Rainfall Projection Chart */}
      <div className="lg:col-span-7 glass glass-edge rounded-3xl  p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-white/10">
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">
              Curva hidrológica e chuva
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Série ilustrativa de −6 h a +4 h gerada a partir dos parâmetros do cenário.
            </p>
          </div>
          {activePoint && (
            <div className="text-xs font-mono-tabular text-slate-200 flex items-center gap-2">
              <span className="text-slate-400">{activePoint.label}</span>
              <span className="font-bold text-white">{activePoint.riverM.toFixed(1)} m</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-sky-300">{activePoint.rainMmH} mm/h</span>
            </div>
          )}
        </div>

        <div className="mt-3">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto select-none overflow-visible"
            role="img"
            aria-label={`Gráfico de tendência do nível do rio atualmente em ${weather.riverLevelM.toFixed(1)} metros e chuva em ${Math.round(weather.rainMmH)} milímetros por hora`}
          >
            <defs>
              <linearGradient id={`hydro-${chartId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={areaGradStart} />
                <stop offset="100%" stopColor="rgba(8, 18, 33, 0)" />
              </linearGradient>
              <linearGradient id={`rain-${chartId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(125, 211, 252, 0.45)" />
                <stop offset="100%" stopColor="rgba(56, 189, 248, 0.08)" />
              </linearGradient>
            </defs>

            {/* Horizontal Y-Axis Gridlines */}
            {riverTicks.map((m) => {
              const y = yRiver(m);
              return (
                <g key={m}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="10"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {m}m
                  </text>
                </g>
              );
            })}

            {/* Threshold Reference Lines: Attention, Floor Elevation, Critical */}
            {[
              { val: thresholds.riverAttentionM, label: 'Atenção', color: '#fbbf24' },
              { val: floorElevationM, label: 'Piso', color: '#38bdf8' },
              { val: thresholds.riverCriticalM, label: 'Crítico', color: '#fb7185' },
            ].map((refLine) => {
              const y = yRiver(refLine.val);
              return (
                <g key={refLine.label}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke={refLine.color}
                    strokeOpacity="0.48"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={W - padR + 6}
                    y={y + 3.5}
                    textAnchor="start"
                    fill={refLine.color}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {refLine.label}
                  </text>
                </g>
              );
            })}

            {/* Rainfall Volume Vertical Bars */}
            {pts.map((pt, i) => {
              const barH = Math.max(0, (pt.rainMmH / 200) * (plotH * 0.58));
              if (barH <= 1) return null;
              return (
                <rect
                  key={`rain_${i}`}
                  x={pt.x - 11}
                  y={padT + plotH - barH}
                  width={22}
                  height={barH}
                  rx={2}
                  fill={`url(#rain-${chartId})`}
                />
              );
            })}

            {/* River Curve Area Fill */}
            <path d={fullAreaPath} fill={`url(#hydro-${chartId})`} />

            {/* Solid Measured Curve (-6h to Agora) */}
            <path
              d={mainLinePath}
              fill="none"
              stroke={strokeAccent}
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Dashed Forecast Curve (Agora to +4h) */}
            <path
              d={forecastLinePath}
              fill="none"
              stroke={strokeAccent}
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeOpacity="0.82"
              strokeLinecap="round"
            />

            {/* Vertical Highlight Line on Active / Hovered Point */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={padT}
                x2={activePoint.x}
                y2={padT + plotH}
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
            )}

            {/* Data Points & X-Axis Labels */}
            {pts.map((pt, idx) => {
              const isSelected = activePoint?.label === pt.label;
              return (
                <g
                  key={pt.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  tabIndex={0}
                  role="img"
                  aria-label={`${pt.label}: rio em ${pt.riverM.toLocaleString('pt-BR')} m e chuva em ${pt.rainMmH} mm/h`}
                  className="cursor-pointer"
                >
                  {/* Generous invisible hit area */}
                  <rect
                    x={pt.x - 24}
                    y={padT}
                    width={48}
                    height={plotH + 22}
                    fill="transparent"
                  />
                  {pt.isCurrent && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={9}
                      fill={strokeAccent}
                      fillOpacity="0.22"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected || pt.isCurrent ? 4.5 : 3}
                    fill={pt.isCurrent ? '#ffffff' : '#0b1322'}
                    stroke={strokeAccent}
                    strokeWidth={pt.isCurrent ? 2.5 : 2}
                  />
                  <text
                    x={pt.x}
                    y={H - 8}
                    textAnchor="middle"
                    fill={pt.isCurrent ? '#ffffff' : '#94a3b8'}
                    fontWeight={pt.isCurrent ? '700' : '500'}
                    fontSize="10.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="mt-2 pt-2.5 border-t border-white/8 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5" style={{ backgroundColor: strokeAccent }} />
            Nível simulado (m)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3 h-0 border-t border-dashed"
              style={{ borderColor: strokeAccent }}
            />
            Projeção +4h
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-[1px] bg-sky-300/40" />
            Precipitação (mm/h)
          </span>
        </div>
      </div>

      {/* Right: Financial Capital Exposure Breakdown Chart */}
      <div className="lg:col-span-5 glass glass-edge rounded-3xl  p-5 flex flex-col justify-between">
        <div className="pb-3 border-b border-white/10">
          <h2 className="text-sm font-bold text-white tracking-tight">
            Exposição Patrimonial por Categoria
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Distribuição do capital protegido versus exposto ao evento atual.
          </p>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5 flex-1">
          {/* Executive Donut Ring */}
          <div className="relative shrink-0 w-28 h-28 flex items-center justify-center">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r={ringR}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r={ringR}
                fill="none"
                stroke="#34d399"
                strokeWidth="10"
                strokeDasharray={`${safeDash} ${ringC}`}
                strokeLinecap="butt"
              />
              {riskRatio > 0 && (
                <circle
                  cx="60"
                  cy="60"
                  r={ringR}
                  fill="none"
                  stroke="#fb7185"
                  strokeWidth="10"
                  strokeDasharray={`${riskDash} ${ringC}`}
                  strokeDashoffset={-safeDash}
                  strokeLinecap="butt"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`text-lg font-bold font-mono-tabular leading-none ${
                  exposure.atRiskCount > 0 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {protectedPct}
              </span>
              <span className="text-[10px] text-slate-400 mt-1">{totalKnown > 0 ? 'sem exposição' : 'sem valor informado'}</span>
            </div>
          </div>

          {/* Stacked Category Bars with Luminous Attention Emission when Exposed */}
          <div className="w-full space-y-2 flex-1 min-w-0">
            {categories.length === 0 ? (
              <p className="text-xs text-slate-400">
                Cadastre bens na aba Bens para visualizar a distribuição patrimonial.
              </p>
            ) : (
              categories.map((cat) => {
                const safePct = 100 - cat.riskPct;
                const isExposed = cat.atRiskCount > 0;
                const isCatCritical = isExposed && severity === 'critical';
                return (
                  <div
                    key={cat.category}
                    className={`rounded-md px-2.5 py-2 transition-all ${
                      isCatCritical
                        ? 'border border-rose-400/55 bg-rose-950/35 eleva-cat-glow-critical'
                        : isExposed
                          ? 'border border-amber-400/55 bg-amber-950/30 eleva-cat-glow-attention'
                          : 'border border-white/8 bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        {isExposed && (
                          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                            <span
                              className={`eleva-beacon-ring absolute inset-0 rounded-full ${
                                isCatCritical ? 'bg-rose-400' : 'bg-amber-300'
                              }`}
                            />
                            <span
                              className={`relative inline-flex h-2 w-2 rounded-full ${
                                isCatCritical
                                  ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.95)]'
                                  : 'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.95)]'
                              }`}
                            />
                          </span>
                        )}
                        <span
                          className={`font-medium truncate ${
                            isExposed ? 'text-white font-semibold' : 'text-slate-200'
                          }`}
                        >
                          {cat.label}
                        </span>
                      </span>
                      <span
                        className={`font-mono-tabular text-[11px] shrink-0 ${
                          isCatCritical
                            ? 'text-rose-200 font-semibold'
                            : isExposed
                              ? 'text-amber-200 font-semibold'
                              : 'text-slate-300'
                        }`}
                      >
                        {formatBrlFromCents(cat.totalValueCents)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-sm bg-white/10 overflow-hidden flex">
                      {safePct > 0 && (
                        <div
                          className="h-full bg-emerald-400/85 transition-all duration-300"
                          style={{ width: `${safePct}%` }}
                        />
                      )}
                      {cat.riskPct > 0 && (
                        <div
                          className={`h-full transition-all duration-300 ${
                            isCatCritical
                              ? 'bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.9)]'
                              : 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
                          }`}
                          style={{ width: `${cat.riskPct}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="mt-4 pt-2.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-slate-400">
          <span>
            Protegido:{' '}
            <strong className="text-emerald-300">
              {formatBrlFromCents(Math.max(0, exposure.totalKnownValueCents - exposure.atRiskValueCents))}
            </strong>
          </span>
          <span>
            Em risco:{' '}
            <strong className={exposure.atRiskValueCents > 0 ? 'text-rose-300' : 'text-slate-300'}>
              {formatBrlFromCents(exposure.atRiskValueCents)}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
};
