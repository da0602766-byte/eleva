import { ASSET_CATEGORY_LABELS } from './weatherEngine';
import type {
  AlertThresholds,
  AssetCategory,
  ChecklistTask,
  PortfolioExposureSummary,
  WeatherConditions,
  WeatherEvaluation,
  WeatherEventType,
} from '../types/climate';

export interface HydroTrendPoint {
  label: string;
  riverM: number;
  rainMmH: number;
  isCurrent: boolean;
  isForecast: boolean;
}

export interface CategoryExposureSlice {
  category: AssetCategory;
  label: string;
  totalValueCents: number;
  atRiskValueCents: number;
  safeValueCents: number;
  totalCount: number;
  atRiskCount: number;
  sharePct: number;
  riskPct: number;
}

export interface ActionProtocolStep {
  id: string;
  stepNumber: string;
  title: string;
  guidance: string;
  owner: string;
  eventType: WeatherEventType;
  priority: 'high' | 'medium' | 'low';
  done: boolean;
  taskId: string | null;
}

/**
 * Builds an illustrative series from the selected scenario and configured rain threshold.
 */
export function buildHydroTrendSeries(
  weather: WeatherConditions,
  thresholds: AlertThresholds,
): HydroTrendPoint[] {
  const curRiver = weather.riverLevelM;
  const curRain = weather.rainMmH;
  const pressureFactor = Math.min(1.4, curRain / Math.max(thresholds.rainCriticalMmH, 40));

  // Past points smoothly lead into current reading
  const offsets: { label: string; riverDelta: number; rainFactor: number; isCurrent?: boolean; isForecast?: boolean }[] = [
    { label: '-6h', riverDelta: -(0.35 + pressureFactor * 0.85), rainFactor: 0.32 },
    { label: '-4h', riverDelta: -(0.22 + pressureFactor * 0.56), rainFactor: 0.55 },
    { label: '-2h', riverDelta: -(0.1 + pressureFactor * 0.26), rainFactor: 0.82 },
    { label: 'Agora', riverDelta: 0, rainFactor: 1, isCurrent: true },
    { label: '+2h', riverDelta: pressureFactor > 0.35 ? 0.14 + pressureFactor * 0.24 : -0.04, rainFactor: pressureFactor > 0.35 ? 0.92 : 0.7, isForecast: true },
    { label: '+4h', riverDelta: pressureFactor > 0.35 ? 0.22 + pressureFactor * 0.38 : -0.08, rainFactor: pressureFactor > 0.35 ? 0.78 : 0.45, isForecast: true },
  ];

  return offsets.map((pt) => {
    const riverM = pt.isCurrent ? curRiver : Math.max(0.4, Math.min(6, Number((curRiver + pt.riverDelta).toFixed(2))));
    const rainMmH = pt.isCurrent ? curRain : Math.max(0, Math.min(200, Math.round(curRain * pt.rainFactor)));
    return {
      label: pt.label,
      riverM,
      rainMmH,
      isCurrent: Boolean(pt.isCurrent),
      isForecast: Boolean(pt.isForecast),
    };
  });
}

/**
 * Groups monitored and at-risk financial exposure by corporate asset category.
 */
export function buildAssetCategoryBreakdown(
  exposure: PortfolioExposureSummary,
): CategoryExposureSlice[] {
  const map = new Map<
    AssetCategory,
    { totalValueCents: number; atRiskValueCents: number; totalCount: number; atRiskCount: number }
  >();

  for (const item of exposure.items) {
    const cat = item.asset.category;
    const prev = map.get(cat) ?? {
      totalValueCents: 0,
      atRiskValueCents: 0,
      totalCount: 0,
      atRiskCount: 0,
    };
    const itemValue = item.totalValueCents ?? 0;
    prev.totalValueCents += itemValue;
    prev.totalCount += 1;
    if (item.atRisk) {
      prev.atRiskValueCents += itemValue;
      prev.atRiskCount += 1;
    }
    map.set(cat, prev);
  }

  const grandTotal = Math.max(1, exposure.totalKnownValueCents);

  return Array.from(map.entries())
    .map(([category, stats]) => ({
      category,
      label: ASSET_CATEGORY_LABELS[category],
      totalValueCents: stats.totalValueCents,
      atRiskValueCents: stats.atRiskValueCents,
      safeValueCents: Math.max(0, stats.totalValueCents - stats.atRiskValueCents),
      totalCount: stats.totalCount,
      atRiskCount: stats.atRiskCount,
      sharePct: Math.round((stats.totalValueCents / grandTotal) * 100),
      riskPct:
        stats.totalValueCents > 0
          ? Math.round((stats.atRiskValueCents / stats.totalValueCents) * 100)
          : 0,
    }))
    .sort((a, b) => b.totalValueCents - a.totalValueCents);
}

const FALLBACK_EMERGENCY_STEPS: Record<WeatherEventType, { title: string; guidance: string; owner: string }[]> = {
  enchente: [
    {
      title: 'Planejar barreiras de contenção nos acessos',
      guidance: 'Em condições seguras, avalie a vedação e o acionamento das barreiras antes da temporada de chuvas.',
      owner: 'Manutenção Predial',
    },
    {
      title: 'Planejar armazenamento elevado para itens móveis',
      guidance: 'Compare a altura vulnerável dos itens com cenários de água e confirme a capacidade das estruturas com um profissional.',
      owner: 'Logística',
    },
    {
      title: 'Revisar o plano de segurança elétrica',
      guidance: 'Planeje medidas preventivas com profissionais habilitados antes de qualquer evento.',
      owner: 'Engenharia / TI',
    },
  ],
  vendaval: [
    {
      title: 'Fechar e travar todos os portões seccionados e docas',
      guidance: 'Portões parcialmente abertos sofrem pressão aerodinâmica severa sob rajadas.',
      owner: 'Operações',
    },
    {
      title: 'Recolher ou amarrar materiais soltos no pátio externo',
      guidance: 'Evite projeção de paletes, lonas e estruturas leves contra veículos e fachadas.',
      owner: 'Logística',
    },
  ],
  granizo: [
    {
      title: 'Planejar abrigo coberto para a frota',
      guidance: 'Defina com antecedência onde a frota ficará estacionada durante períodos de risco.',
      owner: 'Gestão de Frota',
    },
    {
      title: 'Proteger claraboias e suspender movimentação externa',
      guidance: 'Mantenha a equipe abrigada sob estrutura rígida até cessar a queda de granizo.',
      owner: 'Segurança do Trabalho',
    },
  ],
  chuva_forte: [
    {
      title: 'Verificar calhas, ralos e bombas de drenagem em operação',
      guidance: 'Garanta escoamento pluvial livre para evitar refluxo e alagamento interno.',
      owner: 'Facilities',
    },
    {
      title: 'Afastar mercadorias de paredes externas e áreas de carga',
      guidance: 'Proteja caixas e insumos próximos a portões contra infiltração lateral.',
      owner: 'Almoxarifado',
    },
  ],
  tempestade: [
    {
      title: 'Validar nobreaks, gerador e proteção contra surtos elétricos',
      guidance: 'Garanta backup ativo para servidores e sistemas críticos diante de quedas de energia.',
      owner: 'TI e Infraestrutura',
    },
    {
      title: 'Planejar a revisão da proteção elétrica',
      guidance: 'Combine a avaliação de surtos e a proteção de equipamentos com pessoal habilitado.',
      owner: 'Manutenção',
    },
  ],
  estavel: [
    {
      title: 'Revisar plano de contingência e contatos da brigada interna',
      guidance: 'Mantenha a equipe alinhada para resposta rápida caso o cenário evolua.',
      owner: 'Operações',
    },
  ],
};

/**
 * Builds the prioritized entrepreneur step-by-step action protocol shown inside the
 * centered alert modal, linking real checklist tasks so check-offs sync with app state.
 */
export function buildImmediateActionSteps(
  evaluation: WeatherEvaluation,
  checklist: ChecklistTask[],
  exposure: PortfolioExposureSummary,
): ActionProtocolStep[] {
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const activeEvents = new Set<WeatherEventType>([evaluation.primaryEvent]);
  if (evaluation.riverStatus !== 'normal') activeEvents.add('enchente');
  if (evaluation.windStatus !== 'normal') activeEvents.add('vendaval');
  if (evaluation.rainStatus !== 'normal') activeEvents.add('chuva_forte');
  if (evaluation.hailStatus !== 'normal') activeEvents.add('granizo');

  // Prefer tasks matching any currently active climate event (stable order so check-offs stay in place)
  const matchingTasks = checklist
    .filter((t) => activeEvents.has(t.eventType))
    .sort((a, b) => {
      const aPrimary = a.eventType === evaluation.primaryEvent ? 0 : 1;
      const bPrimary = b.eventType === evaluation.primaryEvent ? 0 : 1;
      if (aPrimary !== bPrimary) return aPrimary - bPrimary;
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

  const steps: ActionProtocolStep[] = matchingTasks.slice(0, 5).map((task, idx) => ({
    id: task.id,
    stepNumber: String(idx + 1).padStart(2, '0'),
    title: task.title,
    guidance: task.description || 'Revise esta etapa de preparação em condições seguras.',
    owner: task.owner || 'Equipe Operacional',
    eventType: task.eventType,
    priority: task.priority,
    done: task.status === 'done',
    taskId: task.id,
  }));

  // If fewer than 3 concrete steps exist for this event, append domain guidance steps
  if (steps.length < 3) {
    const fallbacks = FALLBACK_EMERGENCY_STEPS[evaluation.primaryEvent] ?? FALLBACK_EMERGENCY_STEPS.estavel;
    for (const fb of fallbacks) {
      if (steps.length >= 4) break;
      const dup = steps.some((s) => s.title.toLowerCase() === fb.title.toLowerCase());
      if (dup) continue;
      steps.push({
        id: `guide_${evaluation.primaryEvent}_${steps.length}`,
        stepNumber: String(steps.length + 1).padStart(2, '0'),
        title: fb.title,
        guidance: fb.guidance,
        owner: fb.owner,
        eventType: evaluation.primaryEvent,
        priority: 'high',
        done: false,
        taskId: null,
      });
    }
  }

  // If specific assets are exposed right now, make sure protection step mentions count
  if (exposure.atRiskCount > 0 && steps.length < 5) {
    const topExposed = exposure.items
      .filter((i) => i.atRisk)
      .slice(0, 2)
      .map((i) => i.asset.name)
      .join(' e ');
    const alreadyMentions = steps.some((s) => s.id === 'guide_exposed_assets');
    if (!alreadyMentions && topExposed) {
      steps.push({
        id: 'guide_exposed_assets',
        stepNumber: String(steps.length + 1).padStart(2, '0'),
        title: `Revisar proteção de ${exposure.atRiskCount} bem(ns) no cenário`,
        guidance: `Comece o planejamento por: ${topExposed}. Avalie opções de proteção com antecedência.`,
        owner: 'Gestão Patrimonial',
        eventType: evaluation.primaryEvent,
        priority: 'high',
        done: false,
        taskId: null,
      });
    }
  }

  return steps;
}
