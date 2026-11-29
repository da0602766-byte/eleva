import type {
  AlertSeverity, ChecklistTask, PortfolioExposureSummary, WeatherConditions,
  WeatherEvaluation, WeatherEventType,
} from '../types/climate';
import { RECOMMENDED_CHECKLIST_LIBRARY } from './weatherEngine.ts';

export const ASSISTANT_TOPICS = {
  scenario: 'Interpretar o cenário',
  assets: 'Priorizar os bens',
  checklist: 'Revisar o checklist',
} as const;

export type AssistantTopic = keyof typeof ASSISTANT_TOPICS;

export interface AssistantContext {
  event: WeatherEventType;
  severity: AlertSeverity;
  waterCm: number;
  windKmh: number;
  rainMmH: number;
  hail: number;
  lightning: boolean;
  assetCount: number;
  atRiskCount: number;
  pendingCount: number;
  existingActionIds: string[];
}

export interface AssistantRequest {
  topic: AssistantTopic;
  context: AssistantContext;
}

export interface AssistantAssessment {
  interpretation: string;
  actionIds: string[];
}

export function buildAssistantContext(
  weather: WeatherConditions,
  evaluation: WeatherEvaluation,
  exposure: PortfolioExposureSummary,
  tasks: ChecklistTask[],
): AssistantContext {
  return {
    event: evaluation.primaryEvent,
    severity: evaluation.severity,
    waterCm: evaluation.floodWaterCmOnFloor,
    windKmh: weather.windKmh,
    rainMmH: weather.rainMmH,
    hail: weather.hailIntensity,
    lightning: weather.lightningActive,
    assetCount: exposure.totalCount,
    atRiskCount: exposure.atRiskCount,
    pendingCount: tasks.filter(({ status }) => status !== 'done').length,
    existingActionIds: RECOMMENDED_CHECKLIST_LIBRARY
      .filter(({ key, title }) => tasks.some((task) =>
        task.recommendedKey === key || task.title.trim().toLowerCase() === title.toLowerCase()))
      .map(({ key }) => key),
  };
}

export function getAssistantActions(context: AssistantContext) {
  const events = new Set<WeatherEventType>([context.event, 'estavel']);
  if (context.waterCm > 0) events.add('enchente');
  if (context.hail > 0) events.add('granizo');
  if (context.lightning) events.add('tempestade');
  return RECOMMENDED_CHECKLIST_LIBRARY
    .filter(({ key, eventType }) => events.has(eventType) && !context.existingActionIds.includes(key))
    .sort((a, b) => Number(b.eventType === context.event) - Number(a.eventType === context.event));
}

export function assessLocally({ topic, context }: AssistantRequest, headline: string): AssistantAssessment {
  const notes = {
    scenario: context.waterCm > 0
      ? `A lâmina simulada alcança ${context.waterCm} cm acima do piso. Compare essa medida com a altura vulnerável de cada bem.`
      : 'A simulação está sem lâmina de água acima do piso. O inventário ainda pode indicar vulnerabilidade a outros fatores.',
    assets: context.assetCount === 0
      ? 'Cadastre bens com sua altura vulnerável e suas etiquetas de risco para avaliar a exposição.'
      : `${context.atRiskCount} de ${context.assetCount} registros apresentam exposição ou vulnerabilidade no cenário. A aba Bens detalha os motivos por registro.`,
    checklist: context.pendingCount > 0
      ? `O checklist tem ${context.pendingCount} tarefas pendentes. Revise os responsáveis e os prazos antes de acrescentar novas ações.`
      : 'O checklist está sem tarefas pendentes. Revise as sugestões de preparação para o cenário selecionado.',
  };
  return {
    interpretation: `${headline}. ${notes[topic]}`,
    actionIds: getAssistantActions(context).slice(0, 3).map(({ key }) => key),
  };
}

export function parseAssistantAssessment(
  value: unknown, allowedIds: readonly string[],
): AssistantAssessment | null {
  if (!value || typeof value !== 'object') return null;
  const { interpretation, actionIds } = value as Record<string, unknown>;
  if (typeof interpretation !== 'string' || !interpretation.trim() || interpretation.length > 700 ||
    !Array.isArray(actionIds) || actionIds.length > 3 ||
    actionIds.some((id) => typeof id !== 'string' || !allowedIds.includes(id)) ||
    new Set(actionIds).size !== actionIds.length) return null;
  return { interpretation: interpretation.trim(), actionIds };
}
