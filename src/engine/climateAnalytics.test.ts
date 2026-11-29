import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssetCategoryBreakdown,
  buildHydroTrendSeries,
  buildImmediateActionSteps,
} from './climateAnalytics';
import { createExecutiveSeedState } from './seedData';
import { evaluateAssetExposure, evaluateWeatherSeverity } from './weatherEngine';

test('buildHydroTrendSeries anchors current reading and projects upward trend during heavy rain', () => {
  const seed = createExecutiveSeedState();
  const heavyWeather = {
    ...seed.weather,
    riverLevelM: 4.2,
    rainMmH: 80,
  };
  const series = buildHydroTrendSeries(heavyWeather, seed.thresholds);
  assert.equal(series.length, 6);
  const current = series.find((p) => p.isCurrent);
  assert.ok(current);
  assert.equal(current.riverM, 4.2);
  assert.equal(current.rainMmH, 80);

  const forecastEnd = series[series.length - 1];
  assert.equal(forecastEnd.isForecast, true);
  assert.ok(forecastEnd.riverM > current.riverM, 'Expected rising river projection under heavy rainfall');
});

test('buildAssetCategoryBreakdown sums monitored and at-risk capital accurately across categories', () => {
  const seed = createExecutiveSeedState();
  const stormWeather = {
    ...seed.weather,
    riverLevelM: 4.5,
    windKmh: 90,
    rainMmH: 85,
    hailIntensity: 3 as const,
    lightningActive: true,
  };
  const exposure = evaluateAssetExposure(seed.assets, stormWeather, seed.company, seed.thresholds);
  const slices = buildAssetCategoryBreakdown(exposure);

  assert.ok(slices.length >= 4);
  const summedTotal = slices.reduce((acc, s) => acc + s.totalValueCents, 0);
  const summedAtRisk = slices.reduce((acc, s) => acc + s.atRiskValueCents, 0);
  assert.equal(summedTotal, exposure.totalKnownValueCents);
  assert.equal(summedAtRisk, exposure.atRiskValueCents);
  assert.ok(summedAtRisk > 0);
});

test('buildImmediateActionSteps prioritizes active-event checklist tasks and adds exposed asset guidance', () => {
  const seed = createExecutiveSeedState();
  const criticalWeather = {
    ...seed.weather,
    riverLevelM: 4.6,
    windKmh: 85,
    rainMmH: 75,
    hailIntensity: 2 as const,
    lightningActive: true,
  };
  const evaluation = evaluateWeatherSeverity(
    criticalWeather,
    seed.thresholds,
    seed.company.floorElevationM,
  );
  const exposure = evaluateAssetExposure(
    seed.assets,
    criticalWeather,
    seed.company,
    seed.thresholds,
  );
  const steps = buildImmediateActionSteps(evaluation, seed.checklist, exposure);

  assert.ok(steps.length >= 3);
  assert.equal(steps[0].stepNumber, '01');
  assert.ok(steps.some((s) => s.taskId !== null), 'Expected linked real checklist tasks');
});
