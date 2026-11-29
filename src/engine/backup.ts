import type { AppState } from '../types/climate';
import {
  ASSET_CATEGORY_LABELS,
  EVENT_TYPE_LABELS,
  HAZARD_TAG_LABELS,
  PRIORITY_LABELS,
  PROTECTION_STATUS_LABELS,
  TASK_STATUS_LABELS,
} from './weatherEngine';

const MAX_BACKUP_SIZE = 5 * 1024 * 1024;

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const textFields = (value: Record<string, unknown>, keys: string[]) =>
  keys.every((key) => typeof value[key] === 'string');
const nonBlank = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
const numberIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const owns = (labels: object, value: unknown): boolean =>
  typeof value === 'string' && Object.hasOwn(labels, value);
const timestamp = (value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
const calendarDate = (value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function validCompany(value: unknown): boolean {
  return record(value) && nonBlank(value.name) &&
    textFields(value, ['segment', 'unitName', 'city', 'state', 'contingencyLead']) &&
    numberIn(value.floorElevationM, 0.2, 12);
}

function validWeather(value: unknown): boolean {
  return record(value) &&
    numberIn(value.riverLevelM, 0.4, 6) && numberIn(value.windKmh, 0, 180) &&
    numberIn(value.rainMmH, 0, 200) && numberIn(value.hailIntensity, 0, 3) &&
    Number.isInteger(value.hailIntensity) && typeof value.lightningActive === 'boolean' &&
    numberIn(value.temperatureC, -90, 60);
}

function validThresholds(value: unknown): boolean {
  return record(value) &&
    numberIn(value.riverAttentionM, 0.5, 10) && numberIn(value.riverCriticalM, 0.6, 12) &&
    value.riverAttentionM < value.riverCriticalM &&
    numberIn(value.windAttentionKmh, 15, 140) && numberIn(value.windCriticalKmh, 20, 180) &&
    value.windAttentionKmh < value.windCriticalKmh &&
    numberIn(value.rainAttentionMmH, 5, 150) && numberIn(value.rainCriticalMmH, 10, 200) &&
    value.rainAttentionMmH < value.rainCriticalMmH &&
    typeof value.hailTriggersCritical === 'boolean' &&
    typeof value.autoNotifyOnSeverityChange === 'boolean';
}

function validAsset(value: unknown): boolean {
  if (!record(value) || !nonBlank(value.id) || !nonBlank(value.name) ||
    !numberIn(value.quantity, 1, Number.MAX_SAFE_INTEGER) || !Number.isSafeInteger(value.quantity)) return false;
  return owns(ASSET_CATEGORY_LABELS, value.category) &&
    textFields(value, ['location', 'owner', 'notes']) &&
    numberIn(value.vulnerableHeightCm, 0, 2000) &&
    (value.unitValueCents === null || (
      numberIn(value.unitValueCents, 0, Number.MAX_SAFE_INTEGER) &&
      Number.isSafeInteger(value.unitValueCents) &&
      Number.isSafeInteger(value.unitValueCents * value.quantity)
    )) &&
    Array.isArray(value.riskTags) && value.riskTags.every((tag) => owns(HAZARD_TAG_LABELS, tag)) &&
    owns(PROTECTION_STATUS_LABELS, value.protectionStatus) && timestamp(value.updatedAt);
}

function validTask(value: unknown): boolean {
  return record(value) && nonBlank(value.id) && nonBlank(value.title) &&
    textFields(value, ['description', 'owner']) && owns(EVENT_TYPE_LABELS, value.eventType) &&
    owns(PRIORITY_LABELS, value.priority) && owns(TASK_STATUS_LABELS, value.status) &&
    (value.dueDate === '' || calendarDate(value.dueDate)) &&
    (value.assetId === null || nonBlank(value.assetId)) &&
    (value.recommendedKey === undefined || nonBlank(value.recommendedKey));
}

function validNotification(value: unknown): boolean {
  return record(value) && nonBlank(value.id) && textFields(value, ['title', 'message']) &&
    (value.severity === 'critical' || value.severity === 'attention' || value.severity === 'info') &&
    timestamp(value.createdAt) && typeof value.read === 'boolean';
}

function uniqueRecords<T extends { id: string }>(
  value: unknown, validate: (item: unknown) => boolean,
): value is T[] {
  return Array.isArray(value) && value.every(validate) &&
    new Set(value.map((item: T) => item.id)).size === value.length;
}

export function validateImportedBackup(
  jsonText: string,
): { ok: true; state: AppState } | { ok: false; error: string } {
  if (jsonText.length > MAX_BACKUP_SIZE) return { ok: false, error: 'O backup excede 5 MB.' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, error: 'Arquivo JSON inválido ou corrompido.' };
  }
  if (!record(parsed) || (parsed.schemaVersion !== 2 && parsed.schemaVersion !== undefined) ||
    (parsed.updatedAt !== undefined && !timestamp(parsed.updatedAt)) ||
    !validCompany(parsed.company) || !validWeather(parsed.weather) ||
    !validThresholds(parsed.thresholds) || !uniqueRecords<AppState['assets'][number]>(parsed.assets, validAsset) ||
    !uniqueRecords<AppState['checklist'][number]>(parsed.checklist, validTask) ||
    (parsed.notifications !== undefined &&
      !uniqueRecords<AppState['notifications'][number]>(parsed.notifications, validNotification))) {
    return { ok: false, error: 'Estrutura incompatível. Selecione um backup exportado pelo ELEVA.' };
  }
  const assetIds = new Set(parsed.assets.map(({ id }) => id));
  return {
    ok: true,
    state: {
      schemaVersion: 2,
      updatedAt: (parsed.updatedAt as string | undefined) ?? new Date().toISOString(),
      company: parsed.company as AppState['company'],
      weather: parsed.weather as AppState['weather'],
      thresholds: parsed.thresholds as AppState['thresholds'],
      assets: parsed.assets,
      checklist: parsed.checklist.map((task) =>
        task.assetId !== null && !assetIds.has(task.assetId) ? { ...task, assetId: null } : task),
      notifications: ((parsed.notifications ?? []) as AppState['notifications']).slice(0, 40),
    },
  };
}
