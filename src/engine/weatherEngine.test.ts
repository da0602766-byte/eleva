import test from 'node:test';
import assert from 'node:assert/strict';
import { validateImportedBackup } from './backup';
import {
  buildAssetsCsv,
  buildRecommendedTasksForEvent,
  evaluateAssetExposure,
  evaluateWeatherSeverity,
  formatBrlFromCents,
  generateLiveAlerts,
  parseBrlToCents,
} from './weatherEngine';
import { createExecutiveSeedState } from './seedData';

test('evaluateWeatherSeverity classifies normal, attention, and critical accurately with custom thresholds', () => {
  const seed = createExecutiveSeedState();

  const normalEval = evaluateWeatherSeverity(seed.weather, seed.thresholds, seed.company.floorElevationM);
  assert.equal(normalEval.severity, 'normal');
  assert.equal(normalEval.primaryEvent, 'estavel');
  assert.equal(normalEval.floodWaterCmOnFloor, 0);

  const attnEval = evaluateWeatherSeverity(
    { ...seed.weather, riverLevelM: 3.1, windKmh: 58, rainMmH: 36 },
    seed.thresholds,
    seed.company.floorElevationM,
  );
  assert.equal(attnEval.severity, 'attention');
  assert.equal(attnEval.riverStatus, 'attention');
  assert.equal(attnEval.windStatus, 'attention');

  const critEval = evaluateWeatherSeverity(
    { ...seed.weather, riverLevelM: 4.5, windKmh: 88, rainMmH: 72, hailIntensity: 2, lightningActive: true },
    seed.thresholds,
    seed.company.floorElevationM,
  );
  assert.equal(critEval.severity, 'critical');
  assert.equal(critEval.primaryEvent, 'enchente');
  assert.equal(critEval.floodWaterCmOnFloor, 90);

  // Lowering user threshold immediately elevates normal/moderate reading to critical
  const customThresholdEval = evaluateWeatherSeverity(
    { ...seed.weather, riverLevelM: 2.2 },
    { ...seed.thresholds, riverAttentionM: 1.5, riverCriticalM: 2.0 },
    seed.company.floorElevationM,
  );
  assert.equal(customThresholdEval.severity, 'critical');
});

test('evaluateAssetExposure calculates exposed corporate assets against flood, wind, and hail', () => {
  const seed = createExecutiveSeedState();

  // Normal: zero assets at risk
  const normalExp = evaluateAssetExposure(seed.assets, seed.weather, seed.company, seed.thresholds);
  assert.equal(normalExp.totalCount, 6);
  assert.equal(normalExp.atRiskCount, 0);

  // Critical flood (4.6m vs 3.6m floor -> 100 cm water on floor) + hail
  const severeWeather = {
    ...seed.weather,
    riverLevelM: 4.6,
    windKmh: 90,
    rainMmH: 80,
    hailIntensity: 2,
    lightningActive: true,
  };
  const critExp = evaluateAssetExposure(seed.assets, severeWeather, seed.company, seed.thresholds);
  assert.ok(critExp.atRiskCount >= 4);
  assert.ok(critExp.atRiskValueCents > 0);
});

test('generateLiveAlerts creates prioritized critical and attention alerts and buildRecommendedTasks avoids duplicates', () => {
  const seed = createExecutiveSeedState();
  seed.weather = {
    riverLevelM: 4.5,
    windKmh: 85,
    rainMmH: 70,
    hailIntensity: 2,
    lightningActive: true,
    temperatureC: 15,
  };
  const alerts = generateLiveAlerts(seed, '2026-11-29');
  assert.ok(alerts.some((a) => a.source === 'rio' && a.severity === 'critical'));
  assert.ok(alerts.some((a) => a.source === 'vento' && a.severity === 'critical'));
  assert.ok(alerts.some((a) => a.source === 'granizo' && a.severity === 'critical'));
  assert.ok(alerts.some((a) => a.source === 'patrimonio'));

  // Recommended tasks should not duplicate already-present recommended keys
  const addedFirst = buildRecommendedTasksForEvent('granizo', seed.checklist);
  assert.equal(addedFirst.length, 1); // Only claraboia missing; frota already in seed
  const addedSecond = buildRecommendedTasksForEvent('granizo', [...seed.checklist, ...addedFirst]);
  assert.equal(addedSecond.length, 0);
});

test('BRL currency parser, CSV formula-injection neutralization, and backup validator work reliably', () => {
  assert.equal(parseBrlToCents('1.250,50'), 125050);
  assert.equal(parseBrlToCents('R$ 89.000,00'), 8900000);
  assert.equal(parseBrlToCents('abc'), null);
  assert.equal(parseBrlToCents('1.2,00'), null);
  assert.equal(parseBrlToCents('99999999999999999'), null);
  assert.ok(formatBrlFromCents(4800000).includes('48.000,00'));

  const seed = createExecutiveSeedState();
  seed.assets[0].name = '=SUM(A1:A2)';
  seed.assets[0].notes = '   +1';
  const csv = buildAssetsCsv(seed.assets);
  assert.ok(csv.includes("'=SUM(A1:A2)"));
  assert.ok(csv.includes("'   +1"));

  const valid = validateImportedBackup(JSON.stringify(seed));
  assert.equal(valid.ok, true);

  const invalid = validateImportedBackup('{"foo": 123}');
  assert.equal(invalid.ok, false);
  assert.equal(validateImportedBackup(JSON.stringify({ ...seed, assets: [null] })).ok, false);
  assert.equal(validateImportedBackup(JSON.stringify({ ...seed, assets: [...seed.assets, seed.assets[0]] })).ok, false);
  const { notifications: _notifications, ...legacyBackup } = seed;
  const legacy = validateImportedBackup(JSON.stringify(legacyBackup));
  assert.ok(legacy.ok);
  assert.deepEqual(legacy.state.notifications, []);
});

test('flooding above the floor and lone lightning emit the appropriate simulated events', () => {
  const state = createExecutiveSeedState();
  state.company.floorElevationM = 1;
  const flooding = evaluateWeatherSeverity(state.weather, state.thresholds, 1);
  assert.equal(flooding.primaryEvent, 'enchente');
  assert.equal(flooding.severity, 'critical');
  state.company.floorElevationM = 3.6;
  state.weather.lightningActive = true;
  assert.ok(generateLiveAlerts(state).some((alert) => alert.source === 'raios'));
});
