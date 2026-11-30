import type { AlertSeverity, AlertThresholds, WeatherConditions, WeatherEvaluation } from '../types/climate';
import { evaluateWeatherSeverity } from './weatherEngine';

export const SIMULATION_SCENARIOS = [
  { id: 'stable', label: 'Tempo estável', intensity: 0 },
  { id: 'rain', label: 'Chuva forte', intensity: 0.64 },
  { id: 'storm', label: 'Tempestade', intensity: 1 },
] as const;

export type SimulationScenario = (typeof SIMULATION_SCENARIOS)[number]['id'];

export interface SimulationPoint {
  time: Date;
  weather: WeatherConditions;
  evaluation: WeatherEvaluation;
}

export interface SimulationDay {
  date: Date;
  lowC: number;
  highC: number;
  peakRainMmH: number;
  peakWindKmh: number;
  peakRiverM: number;
  representative: SimulationPoint;
}

const HOUR_MS = 3_600_000;
const SEVERITY_RANK: Record<AlertSeverity, number> = { normal: 0, attention: 1, critical: 2 };
const pulse = (hour: number, peak: number, width: number) => Math.exp(-0.5 * ((hour - peak) / width) ** 2);
const bounded = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

export function buildWeatherSimulation(
  now: Date,
  base: WeatherConditions,
  thresholds: AlertThresholds,
  floorElevationM: number,
  scenario: SimulationScenario,
  extended: boolean,
): { hours: SimulationPoint[]; days: SimulationDay[] } {
  const start = new Date(now.getTime() - now.getMinutes() * 60_000 - now.getSeconds() * 1_000 - now.getMilliseconds());
  const intensity = SIMULATION_SCENARIOS.find(({ id }) => id === scenario)!.intensity;
  const dailyCycle = (hour: number) => 3.5 * Math.cos((hour - 15) * Math.PI / 12);

  const sample = (time: Date): SimulationPoint => {
    const hour = Math.max(0, (time.getTime() - start.getTime()) / HOUR_MS);
    const baseline = Math.exp(-hour / 14);
    const rainFront = intensity * (pulse(hour, 9, 3.1) + 0.64 * pulse(hour, 30, 4.6) + 0.72 * pulse(hour, 82, 12) + 0.58 * pulse(hour, 179, 16) + 0.38 * pulse(hour, 275, 12));
    const riverResponse = intensity * (pulse(hour, 16, 6.2) + 0.72 * pulse(hour, 39, 8) + 0.64 * pulse(hour, 97, 16) + 0.45 * pulse(hour, 195, 19));
    const weather: WeatherConditions = {
      temperatureC: Math.round(bounded(base.temperatureC + dailyCycle(time.getHours()) - dailyCycle(start.getHours()) - rainFront * 4, -15, 55)),
      rainMmH: Math.round(bounded(base.rainMmH * baseline + rainFront * 70, 0, 120)),
      windKmh: Math.round(bounded(12 + (base.windKmh - 12) * baseline + rainFront * 81, 0, 130)),
      riverLevelM: Math.round(bounded(base.riverLevelM + riverResponse * 2.75, 0.4, 6) * 100) / 100,
      hailIntensity: Math.max(Math.round(base.hailIntensity * Math.exp(-hour / 2)), rainFront > 0.87 ? 2 : 0),
      lightningActive: (base.lightningActive && hour < 3) || rainFront > 0.72,
    };
    return { time, weather, evaluation: evaluateWeatherSeverity(weather, thresholds, floorElevationM) };
  };

  const hours = Array.from({ length: 48 }, (_, index) => sample(new Date(start.getTime() + (index + 1) * HOUR_MS)));
  const days = extended ? Array.from({ length: 15 }, (_, offset): SimulationDay => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const samples: SimulationPoint[] = [];
    for (let timestamp = Math.max(date.getTime(), start.getTime()); timestamp < end.getTime(); timestamp += HOUR_MS) {
      samples.push(sample(new Date(timestamp)));
    }
    const representative = samples.reduce((peak, point) => {
      const severity = SEVERITY_RANK[point.evaluation.severity] - SEVERITY_RANK[peak.evaluation.severity];
      const water = point.evaluation.floodWaterCmOnFloor - peak.evaluation.floodWaterCmOnFloor;
      const rain = point.weather.rainMmH - peak.weather.rainMmH;
      return (severity || water || rain) > 0 ? point : peak;
    });
    return {
      date,
      lowC: Math.min(...samples.map(({ weather }) => weather.temperatureC)),
      highC: Math.max(...samples.map(({ weather }) => weather.temperatureC)),
      peakRainMmH: Math.max(...samples.map(({ weather }) => weather.rainMmH)),
      peakWindKmh: Math.max(...samples.map(({ weather }) => weather.windKmh)),
      peakRiverM: Math.max(...samples.map(({ weather }) => weather.riverLevelM)),
      representative,
    };
  }) : [];

  return { hours, days };
}
