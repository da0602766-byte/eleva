import { useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, CloudDrizzle, CloudHail,
  CloudLightning, CloudRain, CloudSun, Download, Droplets, Info, LockKeyhole, MapPin, MoonStar,
  PackageCheck, Thermometer, Waves, Wind,
} from 'lucide-react';
import { localDateIso } from '../engine/localDate';
import { triggerFileDownload } from '../engine/storage';
import { evaluateAssetExposure, formatBrlFromCents, SEVERITY_LABELS } from '../engine/weatherEngine';
import { buildWeatherSimulation, SIMULATION_SCENARIOS, type SimulationPoint, type SimulationScenario } from '../engine/weatherSimulation';
import type { PlanId } from '../engine/plans';
import type { AppState, WeatherConditions } from '../types/climate';

const HOUR_FORMAT = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const DATE_FORMAT = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const WEEKDAY_FORMAT = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const RIVER_FORMAT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const HOURS_PER_PAGE = 8;
const DAYS_PER_PAGE = 5;

function isNight(time: Date): boolean {
  const hour = time.getHours();
  return hour < 6 || hour >= 19;
}

function getCondition(weather: WeatherConditions, time: Date) {
  if (weather.hailIntensity > 0) return { label: 'Granizo', icon: CloudHail };
  if (weather.lightningActive) return { label: 'Tempestade com raios', icon: CloudLightning };
  if (weather.rainMmH >= 30) return { label: 'Chuva forte', icon: CloudRain };
  if (weather.rainMmH > 0) return { label: 'Chuva', icon: CloudDrizzle };
  if (weather.windKmh >= 50) return { label: 'Vento forte', icon: Wind };
  return { label: 'Tempo estável', icon: isNight(time) ? MoonStar : CloudSun };
}

function HourTimeline({ points, selected, onSelect }: {
  points: SimulationPoint[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const temperatures = points.map(({ weather }) => weather.temperatureC);
  const minTemperature = Math.min(...temperatures);
  const maxTemperature = Math.max(...temperatures);
  const x = (index: number) => (index + 0.5) * 100;
  const y = (temperature: number) => 46 - ((temperature - minTemperature) / Math.max(3, maxTemperature - minTemperature)) * 36;
  const maxRain = Math.max(1, ...points.map(({ weather }) => weather.rainMmH));

  return (
    <div className="eleva-timeline-scroll">
      <div className="eleva-timeline">
        <svg className="eleva-temperature-line" viewBox="0 0 800 56" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={temperatures.map((temperature, index) => `${x(index)},${y(temperature)}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          {temperatures.map((temperature, index) => <circle key={points[index].time.getTime()} cx={x(index)} cy={y(temperature)} r={index === selected ? 5 : 3} fill="currentColor" />)}
        </svg>
        <div className="eleva-hour-grid" role="group" aria-label="Selecionar hora simulada">
          {points.map(({ time, weather, evaluation }, index) => {
            const condition = getCondition(weather, time);
            const Icon = condition.icon;
            return (
              <button
                type="button" key={time.getTime()} className="eleva-hour" aria-pressed={selected === index}
                aria-label={`${DATE_FORMAT.format(time)}, ${HOUR_FORMAT.format(time)}, ${condition.label}, ${weather.temperatureC} graus, ${weather.rainMmH} milímetros por hora, risco ${SEVERITY_LABELS[evaluation.severity]}`}
                onClick={() => onSelect(index)}
              >
                <span className="eleva-hour-time">{HOUR_FORMAT.format(time)}</span>
                <Icon className="size-5" aria-hidden="true" />
                <strong>{weather.temperatureC}°</strong>
                <span className="eleva-rain-bar" aria-hidden="true" style={{ '--rain': `${(weather.rainMmH / maxRain) * 100}%` } as CSSProperties} />
                <span className="eleva-hour-rain">{weather.rainMmH}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface SimulationViewProps {
  plan: PlanId;
  state: AppState;
  onOpenPlans: () => void;
  onApplyWeather: (weather: WeatherConditions) => void;
}

export function SimulationView({ plan, state, onOpenPlans, onApplyWeather }: SimulationViewProps) {
  const { company, weather, thresholds, assets } = state;
  const [start] = useState(() => new Date());
  const [scenario, setScenario] = useState<SimulationScenario>('rain');
  const [horizon, setHorizon] = useState<'hours' | 'days'>('hours');
  const [hourIndex, setHourIndex] = useState(3);
  const [dayIndex, setDayIndex] = useState(0);
  const extended = plan === 'operations';
  const isDaily = extended && horizon === 'days';
  const simulation = useMemo(() => plan === 'basic' ? null : buildWeatherSimulation(
    start, weather, thresholds, company.floorElevationM, scenario, extended,
  ), [plan, start, weather, thresholds, company.floorElevationM, scenario, extended]);
  const day = isDaily ? simulation?.days[dayIndex] : undefined;
  const point = day?.representative ?? simulation?.hours[hourIndex];
  const exposure = useMemo(() => point && evaluateAssetExposure(assets, point.weather, company, thresholds), [assets, point, company, thresholds]);

  if (!simulation || !point || !exposure) {
    return (
      <div className="eleva-product space-y-5">
        <header className="eleva-product-heading"><div><h1>Simulações futuras</h1><p>Explore como as condições podem afetar a sua unidade nas próximas horas e nos próximos dias.</p></div></header>
        <section className="eleva-weather-hero eleva-weather-locked" data-weather="rain">
          <div className="max-w-md">
            <span className="eleva-pill"><LockKeyhole className="size-4" aria-hidden="true" /> A partir do plano Prevenção</span>
            <h2 className="mt-4 text-2xl font-bold text-white">Planeje antes que o cenário mude</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">Teste chuva, tempestade e tempo estável em uma linha do tempo. Veja a exposição dos bens e leve um período ao painel para revisar as ações preventivas.</p>
            <button type="button" className="eleva-product-button eleva-product-button-primary mt-5" onClick={onOpenPlans}>Comparar planos <ArrowRight className="size-4" aria-hidden="true" /></button>
          </div>
        </section>
      </div>
    );
  }

  const index = isDaily ? dayIndex : hourIndex;
  const setIndex = isDaily ? setDayIndex : setHourIndex;
  const pageSize = isDaily ? DAYS_PER_PAGE : HOURS_PER_PAGE;
  const periodCount = isDaily ? simulation.days.length : simulation.hours.length;
  const pageStart = Math.floor(index / pageSize) * pageSize;
  const pageEnd = Math.min(pageStart + pageSize, periodCount);
  const condition = getCondition(point.weather, point.time);
  const WeatherIcon = condition.icon;

  const exportSimulation = () => {
    const periods = isDaily ? simulation.days.map(({ representative }) => representative) : simulation.hours;
    const rows = periods.map((entry, position) => {
      const { weather: sample, evaluation, time } = entry;
      const risk = evaluateAssetExposure(assets, sample, company, thresholds);
      const summary = isDaily ? simulation.days[position] : undefined;
      return [localDateIso(0, time), HOUR_FORMAT.format(time), sample.temperatureC, sample.rainMmH, sample.windKmh,
        RIVER_FORMAT.format(sample.riverLevelM), SEVERITY_LABELS[evaluation.severity], risk.atRiskCount,
        (risk.atRiskValueCents / 100).toFixed(2).replace('.', ','),
        ...(summary ? [summary.lowC, summary.highC, summary.peakRainMmH, summary.peakWindKmh, RIVER_FORMAT.format(summary.peakRiverM)] : []),
      ].join(';');
    });
    const headings = 'Data simulada;Hora;Temperatura (°C);Chuva (mm/h);Vento (km/h);Rio (m);Nível de risco;Bens expostos;Valor conhecido em risco (R$)' +
      (isDaily ? ';Mínima (°C);Máxima (°C);Pico de chuva (mm/h);Pico de vento (km/h);Pico do rio (m)' : '');
    triggerFileDownload(`eleva-simulacao-${isDaily ? '15-dias' : '48-horas'}-${localDateIso(0, start)}.csv`, `\uFEFF${[headings, ...rows].join('\r\n')}`, 'text/csv;charset=utf-8');
  };

  return (
    <div className="eleva-product space-y-5">
      <header className="eleva-product-heading">
        <div><h1>Simulações futuras</h1><p>Teste cenários e veja quando sua unidade pode ficar exposta.</p></div>
        <div className="eleva-segment" role="group" aria-label="Horizonte da simulação">
          <button type="button" aria-pressed={!isDaily} onClick={() => setHorizon('hours')}><Clock3 className="size-4" aria-hidden="true" /> 48 horas</button>
          {extended ? (
            <button type="button" aria-pressed={isDaily} onClick={() => setHorizon('days')}><CalendarDays className="size-4" aria-hidden="true" /> 15 dias</button>
          ) : (
            <button type="button" onClick={onOpenPlans} aria-label="15 dias no plano Operação"><LockKeyhole className="size-4" aria-hidden="true" /> 15 dias</button>
          )}
        </div>
      </header>

      <div className="eleva-weather-workspace">
        <section className="eleva-weather-hero" data-weather={point.weather.rainMmH > 0 || point.weather.lightningActive || point.weather.hailIntensity > 0 ? 'rain' : 'calm'} data-night={isNight(point.time)} aria-label="Condições do período selecionado">
          <div className="eleva-weather-location">
            <p className="flex items-center gap-2 font-semibold text-white"><MapPin className="size-4 text-sky-200" aria-hidden="true" /> {company.city}, {company.state}</p>
            <span className="eleva-pill eleva-hero-time">{DATE_FORMAT.format(point.time)} · {HOUR_FORMAT.format(point.time)}</span>
          </div>
          <div className="eleva-weather-reading">
            <div className="flex items-center gap-3 text-white"><strong>{point.weather.temperatureC}°</strong><WeatherIcon className="size-10 sm:size-12 text-sky-100" aria-hidden="true" /></div>
            <h2>{condition.label}</h2>
            <p>{day ? `Horário de maior risco · mínima ${day.lowC}° / máxima ${day.highC}°` : company.unitName}</p>
          </div>
          <dl className="eleva-weather-metrics">
            <div><dt><Droplets aria-hidden="true" /> Chuva</dt><dd>{point.weather.rainMmH} <small>mm/h</small></dd></div>
            <div><dt><Wind aria-hidden="true" /> Vento</dt><dd>{point.weather.windKmh} <small>km/h</small></dd></div>
            <div><dt><Waves aria-hidden="true" /> Rio</dt><dd>{RIVER_FORMAT.format(point.weather.riverLevelM)} <small>m</small></dd></div>
          </dl>
        </section>

        <section className="eleva-surface eleva-impact" aria-labelledby="simulation-impact">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="simulation-impact" className="flex items-center gap-2"><PackageCheck className="size-5 text-sky-300" aria-hidden="true" /> Impacto na unidade</h2>
            <span className="eleva-severity" data-severity={point.evaluation.severity}>{SEVERITY_LABELS[point.evaluation.severity]}</span>
          </div>
          <p className="eleva-impact-summary">{point.evaluation.headline}</p>
          <dl className="eleva-impact-metrics">
            <div><dt>Bens em risco</dt><dd>{exposure.atRiskCount} <span>de {exposure.totalCount}</span></dd></div>
            <div><dt>Água acima do piso</dt><dd>{point.evaluation.floodWaterCmOnFloor} <span>cm</span></dd></div>
          </dl>
          {exposure.atRiskValueCents > 0 && <p className="eleva-impact-value">{formatBrlFromCents(exposure.atRiskValueCents)} em bens expostos com valor cadastrado</p>}
          <button type="button" className="eleva-product-button mt-auto" onClick={() => onApplyWeather(point.weather)}>
            Aplicar no painel <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </section>
      </div>

      <section className="eleva-surface eleva-simulation-detail" aria-labelledby="simulation-timeline">
        <div className="eleva-timeline-heading">
          <div>
            <h2 id="simulation-timeline">{isDaily ? 'Simulação dos próximos 15 dias' : 'Linha do tempo por hora'}</h2>
            <p>{isDaily ? 'Selecione um dia para ver o horário de maior risco simulado.' : 'Selecione uma hora para consultar condições e riscos.'}</p>
          </div>
          {extended && <button type="button" className="eleva-product-button" onClick={exportSimulation}><Download className="size-4" aria-hidden="true" /> Exportar CSV</button>}
        </div>
        <div className="eleva-timeline-controls">
          <div className="eleva-segment" role="group" aria-label="Cenário da simulação">
            {SIMULATION_SCENARIOS.map(({ id, label }) => <button type="button" key={id} aria-pressed={scenario === id} onClick={() => setScenario(id)}>{label}</button>)}
          </div>
          <div className="eleva-pagination">
            <button type="button" className="eleva-icon-button" aria-label="Período anterior" disabled={pageStart === 0} onClick={() => setIndex(pageStart - pageSize)}><ChevronLeft className="size-5" aria-hidden="true" /></button>
            <span>{pageStart + 1}–{pageEnd} de {periodCount} {isDaily ? 'dias' : 'horas'}</span>
            <button type="button" className="eleva-icon-button" aria-label="Próximo período" disabled={pageEnd === periodCount} onClick={() => setIndex(pageEnd)}><ChevronRight className="size-5" aria-hidden="true" /></button>
          </div>
        </div>
        {isDaily ? (
          <div className="eleva-daily-list" role="group" aria-label="Selecionar dia simulado">
            <div className="eleva-daily-row eleva-daily-labels" aria-hidden="true"><span>Dia</span><span>Condição</span><span>Pico de chuva</span><span>Mín. / Máx.</span><span>Risco</span></div>
            {simulation.days.slice(pageStart, pageEnd).map((entry, offset) => {
              const itemCondition = getCondition(entry.representative.weather, entry.representative.time);
              const Icon = itemCondition.icon;
              const entrySeverity = entry.representative.evaluation.severity;
              const entryIndex = pageStart + offset;
              return (
                <button key={entry.date.getTime()} type="button" className="eleva-daily-row" aria-pressed={dayIndex === entryIndex} onClick={() => setDayIndex(entryIndex)}>
                  <span className="eleva-day-label"><strong>{entryIndex === 0 ? 'Hoje' : entryIndex === 1 ? 'Amanhã' : WEEKDAY_FORMAT.format(entry.date)}</strong> {DATE_FORMAT.format(entry.date)}</span>
                  <span className="eleva-day-condition"><Icon className="size-5 shrink-0 text-sky-200" aria-hidden="true" /> <span>{itemCondition.label}</span></span>
                  <span className="eleva-day-rain"><Droplets className="size-3.5 text-sky-300" aria-hidden="true" /> {entry.peakRainMmH} mm/h</span>
                  <span className="eleva-day-temperatures"><span>{entry.lowC}°</span> / <strong>{entry.highC}°</strong></span>
                  <span className="eleva-severity" data-severity={entrySeverity}>{SEVERITY_LABELS[entrySeverity]}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <HourTimeline points={simulation.hours.slice(pageStart, pageEnd)} selected={hourIndex - pageStart} onSelect={(offset) => setHourIndex(pageStart + offset)} />
            <div className="eleva-timeline-legend">
              <span>{DATE_FORMAT.format(simulation.hours[pageStart].time)} · {HOUR_FORMAT.format(simulation.hours[pageStart].time)} a {DATE_FORMAT.format(simulation.hours[pageEnd - 1].time)} · {HOUR_FORMAT.format(simulation.hours[pageEnd - 1].time)}</span>
              <div><span><Thermometer className="size-3.5 text-amber-300" aria-hidden="true" /> Temperatura (°C)</span><span><Droplets className="size-3.5 text-sky-300" aria-hidden="true" /> Chuva (mm/h)</span></div>
            </div>
          </>
        )}
      </section>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-300"><Info className="mt-0.5 size-3.5 shrink-0 text-sky-300" aria-hidden="true" /> Os dados são hipotéticos e seguem o horário do navegador. A simulação usa as condições e os limites configurados no ELEVA.</p>
    </div>
  );
}
