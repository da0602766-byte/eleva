import { localDateIso } from './localDate.ts';
import type {
  AlertSeverity,
  AlertThresholds,
  AppState,
  AssetCategory,
  AssetRiskItem,
  ChecklistTask,
  ClimateAlert,
  CompanyAsset,
  CompanyProfile,
  HazardTag,
  PortfolioExposureSummary,
  ProtectionStatus,
  TaskPriority,
  TaskStatus,
  WeatherConditions,
  WeatherEvaluation,
  WeatherEventType,
  WeatherPreset,
} from '../types/climate';

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  equipamento: 'Equipamentos',
  estoque: 'Estoque',
  veiculo: 'Veículos',
  estrutura: 'Estrutura física',
  ti: 'TI e Dados',
  mobiliario: 'Mobiliário',
  documento: 'Documentos',
};

export const HAZARD_TAG_LABELS: Record<HazardTag, string> = {
  alagamento: 'Alagamento',
  vento: 'Vendaval',
  granizo: 'Granizo',
  energia: 'Queda de energia',
};

export const PROTECTION_STATUS_LABELS: Record<ProtectionStatus, string> = {
  protegido: 'Protegido',
  monitorar: 'Monitorar',
  vulneravel: 'Vulnerável',
};

export const EVENT_TYPE_LABELS: Record<WeatherEventType, string> = {
  estavel: 'Rotina preventiva',
  chuva_forte: 'Chuva forte',
  enchente: 'Enchente / Rio alto',
  vendaval: 'Vendaval',
  granizo: 'Granizo',
  tempestade: 'Tempestade severa',
};

export const SEVERITY_LABELS: Record<AlertSeverity, string> = {
  normal: 'Normal',
  attention: 'Atenção',
  critical: 'Crítico',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pendente',
  in_progress: 'Em andamento',
  done: 'Concluída',
};

export const HAIL_LABELS: Record<number, string> = {
  0: 'Sem granizo',
  1: 'Granizo leve',
  2: 'Granizo moderado',
  3: 'Granizo severo',
};

export const WEATHER_PRESETS: WeatherPreset[] = [
  {
    id: 'normal',
    label: 'Condição Normal',
    shortLabel: 'Normal',
    description: 'Céu limpo azul, rio em cota segura e ventos branda.',
    conditions: {
      riverLevelM: 1.4,
      windKmh: 16,
      rainMmH: 0,
      hailIntensity: 0,
      lightningActive: false,
      temperatureC: 24,
    },
  },
  {
    id: 'attention_rain_wind',
    label: 'Atenção: Chuva e Vento',
    shortLabel: 'Atenção',
    description: 'Rio em elevação, chuva moderada a forte e rajadas de vento.',
    conditions: {
      riverLevelM: 3.1,
      windKmh: 58,
      rainMmH: 38,
      hailIntensity: 0,
      lightningActive: false,
      temperatureC: 19,
    },
  },
  {
    id: 'hail_storm',
    label: 'Alerta de Granizo',
    shortLabel: 'Granizo',
    description: 'Queda de granizo intenso com ventos fortes e risco a telhados e veículos.',
    conditions: {
      riverLevelM: 2.8,
      windKmh: 76,
      rainMmH: 52,
      hailIntensity: 2,
      lightningActive: true,
      temperatureC: 14,
    },
  },
  {
    id: 'critical_flood',
    label: 'Crítico: Enchente Severa',
    shortLabel: 'Crítico',
    description: 'Transbordamento do rio, chuva torrencial, rajadas severas e raios.',
    conditions: {
      riverLevelM: 4.8,
      windKmh: 94,
      rainMmH: 88,
      hailIntensity: 3,
      lightningActive: true,
      temperatureC: 15,
    },
  },
];

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const SEVERITY_RANK: Record<AlertSeverity, number> = {
  normal: 0,
  attention: 1,
  critical: 2,
};

function maxSeverity(...levels: AlertSeverity[]): AlertSeverity {
  let highest: AlertSeverity = 'normal';
  for (const level of levels) {
    if (SEVERITY_RANK[level] > SEVERITY_RANK[highest]) {
      highest = level;
    }
  }
  return highest;
}

export function evaluateWeatherSeverity(
  weather: WeatherConditions,
  thresholds: AlertThresholds,
  floorElevationM = 3.5,
): WeatherEvaluation {
  const floodWaterCmOnFloor = Math.max(
    0,
    Math.round((weather.riverLevelM - floorElevationM) * 100),
  );
  const riverStatus: AlertSeverity =
    floodWaterCmOnFloor > 0 || weather.riverLevelM >= thresholds.riverCriticalM
      ? 'critical'
      : weather.riverLevelM >= thresholds.riverAttentionM
        ? 'attention'
        : 'normal';

  const windStatus: AlertSeverity =
    weather.windKmh >= thresholds.windCriticalKmh
      ? 'critical'
      : weather.windKmh >= thresholds.windAttentionKmh
        ? 'attention'
        : 'normal';

  const rainStatus: AlertSeverity =
    weather.rainMmH >= thresholds.rainCriticalMmH
      ? 'critical'
      : weather.rainMmH >= thresholds.rainAttentionMmH
        ? 'attention'
        : 'normal';

  const hailStatus: AlertSeverity =
    weather.hailIntensity >= 2 || (weather.hailIntensity >= 1 && thresholds.hailTriggersCritical)
      ? 'critical'
      : weather.hailIntensity >= 1
        ? 'attention'
        : 'normal';

  const lightningStatus: AlertSeverity =
    weather.lightningActive && (rainStatus !== 'normal' || windStatus !== 'normal')
      ? 'critical'
      : weather.lightningActive
        ? 'attention'
        : 'normal';

  const severity = maxSeverity(riverStatus, windStatus, rainStatus, hailStatus, lightningStatus);

  const eventCandidates: [WeatherEventType, AlertSeverity][] = [
    ['enchente', riverStatus],
    ['granizo', hailStatus],
    ['tempestade', lightningStatus],
    ['vendaval', windStatus],
    ['chuva_forte', rainStatus],
  ];
  const primaryEvent = severity === 'normal'
    ? 'estavel'
    : eventCandidates.find(([, status]) => status === severity)?.[0] ?? 'estavel';

  let headline = 'Operação em condição climática estável';
  let summary = 'Nível do rio, ventos e precipitação dentro dos limites configurados para o cenário.';

  if (severity === 'critical') {
    headline =
      primaryEvent === 'enchente'
        ? `Estado crítico: cota do rio em ${weather.riverLevelM.toFixed(1)} m`
        : primaryEvent === 'granizo'
          ? 'Estado crítico: ocorrência de granizo com risco patrimonial'
          : primaryEvent === 'vendaval'
            ? `Estado crítico: rajadas de vento em ${Math.round(weather.windKmh)} km/h`
          : primaryEvent === 'chuva_forte'
            ? `Estado crítico: chuva intensa (${Math.round(weather.rainMmH)} mm/h)`
            : 'Estado crítico: tempestade com descargas elétricas';
    summary =
      floodWaterCmOnFloor > 0
        ? `Lâmina estimada de ${floodWaterCmOnFloor} cm acima da cota do piso. Priorize a segurança da equipe e acione o protocolo crítico.`
        : 'O cenário ultrapassou os limites críticos definidos. Revise o plano de prevenção em condições seguras.';
  } else if (severity === 'attention') {
    headline =
      primaryEvent === 'enchente'
        ? `Atenção: elevação do nível do rio (${weather.riverLevelM.toFixed(1)} m)`
        : primaryEvent === 'vendaval'
          ? `Atenção: ventos fortes (${Math.round(weather.windKmh)} km/h)`
          : primaryEvent === 'granizo'
            ? 'Atenção: registro de granizo na região'
            : primaryEvent === 'tempestade'
              ? 'Atenção: descargas elétricas no cenário'
              : `Atenção: chuva intensa (${Math.round(weather.rainMmH)} mm/h)`;
    summary = 'Revise as ações preventivas e programe sua execução com antecedência, em condições seguras.';
  }

  return {
    severity,
    primaryEvent,
    riverStatus,
    windStatus,
    rainStatus,
    hailStatus,
    floodWaterCmOnFloor,
    headline,
    summary,
  };
}

export function evaluateAssetExposure(
  assets: CompanyAsset[],
  weather: WeatherConditions,
  company: CompanyProfile,
  thresholds: AlertThresholds,
): PortfolioExposureSummary {
  const evalWeather = evaluateWeatherSeverity(weather, thresholds, company.floorElevationM);

  const items: AssetRiskItem[] = assets.map((asset) => {
    const totalValueCents =
      asset.unitValueCents !== null ? asset.unitValueCents * asset.quantity : null;
    const riskReasons: string[] = [];

    // River/flood height exposure
    if (
      evalWeather.floodWaterCmOnFloor > 0 &&
      asset.vulnerableHeightCm <= evalWeather.floodWaterCmOnFloor
    ) {
      riskReasons.push(
        `Água estimada (${evalWeather.floodWaterCmOnFloor} cm) alcança cota vulnerável (${asset.vulnerableHeightCm} cm)`,
      );
    } else if (
      evalWeather.riverStatus !== 'normal' &&
      asset.riskTags.includes('alagamento') &&
      asset.vulnerableHeightCm <= 60
    ) {
      riskReasons.push('Rio em alerta e bem próximo ao piso');
    }

    if (evalWeather.windStatus !== 'normal' && asset.riskTags.includes('vento')) {
      riskReasons.push(`Exposto a rajadas de ${Math.round(weather.windKmh)} km/h`);
    }

    if (weather.hailIntensity > 0 && asset.riskTags.includes('granizo')) {
      riskReasons.push(`Exposto a ${HAIL_LABELS[weather.hailIntensity].toLowerCase()}`);
    }

    if (
      (weather.lightningActive || evalWeather.windStatus === 'critical') &&
      asset.riskTags.includes('energia')
    ) {
      riskReasons.push('Sensível a oscilação ou queda de energia');
    }

    if (asset.protectionStatus === 'vulneravel') riskReasons.push('Marcado como vulnerável no inventário');
    const atRisk = riskReasons.length > 0;

    return {
      asset,
      totalValueCents,
      atRisk,
      riskReasons,
    };
  });

  let totalUnits = 0;
  let totalKnownValueCents = 0;
  let atRiskCount = 0;
  let atRiskValueCents = 0;
  let protectedCount = 0;
  let unknownValueCount = 0;

  for (const item of items) {
    totalUnits += item.asset.quantity;
    if (item.totalValueCents !== null) {
      totalKnownValueCents += item.totalValueCents;
    } else {
      unknownValueCount += 1;
    }
    if (item.atRisk) {
      atRiskCount += 1;
      if (item.totalValueCents !== null) {
        atRiskValueCents += item.totalValueCents;
      }
    } else {
      protectedCount += 1;
    }
  }

  return {
    items,
    totalCount: items.length,
    totalUnits,
    totalKnownValueCents,
    atRiskCount,
    atRiskValueCents,
    protectedCount,
    unknownValueCount,
  };
}

export function generateLiveAlerts(
  state: AppState,
  todayIso: string = localDateIso(),
): ClimateAlert[] {
  const alerts: ClimateAlert[] = [];
  const wEval = evaluateWeatherSeverity(
    state.weather,
    state.thresholds,
    state.company.floorElevationM,
  );
  const exposure = evaluateAssetExposure(
    state.assets,
    state.weather,
    state.company,
    state.thresholds,
  );

  // 1. River Alert
  if (wEval.riverStatus !== 'normal') {
    alerts.push({
      id: `river_${wEval.riverStatus}_${state.weather.riverLevelM.toFixed(1)}`,
      severity: wEval.riverStatus === 'critical' ? 'critical' : 'attention',
      source: 'rio',
      title:
        wEval.riverStatus === 'critical'
          ? `Nível do rio em estado crítico (${state.weather.riverLevelM.toFixed(1)} m)`
          : `Elevação do nível do rio (${state.weather.riverLevelM.toFixed(1)} m)`,
      description:
        wEval.floodWaterCmOnFloor > 0
          ? `Acima da cota do piso da unidade (${state.company.floorElevationM.toFixed(1)} m). Lâmina estimada: ${wEval.floodWaterCmOnFloor} cm.`
          : `Aproximando-se da cota do piso (${state.company.floorElevationM.toFixed(1)} m). Limite crítico configurado em ${state.thresholds.riverCriticalM.toFixed(1)} m.`,
      metricText: `${state.weather.riverLevelM.toFixed(1)} m`,
      targetSection: 'checklists',
      actionLabel: 'Abrir checklist de enchente',
    });
  }

  // 2. Wind Alert
  if (wEval.windStatus !== 'normal') {
    alerts.push({
      id: `wind_${wEval.windStatus}_${Math.round(state.weather.windKmh)}`,
      severity: wEval.windStatus === 'critical' ? 'critical' : 'attention',
      source: 'vento',
      title:
        wEval.windStatus === 'critical'
          ? `Vendaval crítico detectado (${Math.round(state.weather.windKmh)} km/h)`
          : `Rajadas de vento em atenção (${Math.round(state.weather.windKmh)} km/h)`,
      description: `Velocidade acima do limite de ${wEval.windStatus === 'critical' ? state.thresholds.windCriticalKmh : state.thresholds.windAttentionKmh} km/h. Verifique coberturas, portões e cargas externas.`,
      metricText: `${Math.round(state.weather.windKmh)} km/h`,
      targetSection: 'checklists',
      actionLabel: 'Ver prevenção contra vendaval',
    });
  }

  // 3. Rain Alert
  if (wEval.rainStatus !== 'normal') {
    alerts.push({
      id: `rain_${wEval.rainStatus}_${Math.round(state.weather.rainMmH)}`,
      severity: wEval.rainStatus === 'critical' ? 'critical' : 'attention',
      source: 'chuva',
      title:
        wEval.rainStatus === 'critical'
          ? `Chuva torrencial (${Math.round(state.weather.rainMmH)} mm/h)`
          : `Chuva intensa (${Math.round(state.weather.rainMmH)} mm/h)`,
      description: `Precipitação acima do parâmetro configurado. Monitore calhas, drenagem pluvial e vedações de acesso.`,
      metricText: `${Math.round(state.weather.rainMmH)} mm/h`,
      targetSection: 'checklists',
      actionLabel: 'Checklist de drenagem',
    });
  }

  // 4. Hail & Lightning Alert
  if (state.weather.hailIntensity > 0) {
    alerts.push({
      id: `hail_${state.weather.hailIntensity}`,
      severity: wEval.hailStatus === 'critical' ? 'critical' : 'attention',
      source: 'granizo',
      title: `${HAIL_LABELS[state.weather.hailIntensity]} em curso`,
      description:
        'Frota descoberta, claraboias, painéis solares e telhados metálicos têm exposição no cenário. Planeje proteção com antecedência.',
      metricText: HAIL_LABELS[state.weather.hailIntensity],
      targetSection: 'assets',
      actionLabel: 'Revisar bens expostos',
    });
  }

  if (state.weather.lightningActive) {
    alerts.push({
      id: 'lightning_simulated',
      severity: wEval.windStatus !== 'normal' || wEval.rainStatus !== 'normal' ? 'critical' : 'attention',
      source: 'raios',
      title: 'Descargas elétricas no cenário',
      description: 'Inclua no plano rotinas de abrigo e revisão preventiva da proteção elétrica com profissionais habilitados.',
      targetSection: 'checklists',
      actionLabel: 'Abrir checklist',
    });
  }

  // 5. Asset Exposure Alert
  if (exposure.atRiskCount > 0) {
    alerts.push({
      id: `assets_risk_${exposure.atRiskCount}_${exposure.atRiskValueCents}`,
      severity: wEval.severity === 'critical' ? 'critical' : 'attention',
      source: 'patrimonio',
      title: `${exposure.atRiskCount} bem(ns) corporativo(s) sob risco no cenário atual`,
      description:
        exposure.atRiskValueCents > 0
          ? `Valor estimado em exposição: ${formatBrlFromCents(exposure.atRiskValueCents)}. Priorize a proteção ou relocação preventiva.`
          : 'Revise a proteção dos bens marcados como vulneráveis ou expostos ao evento atual.',
      metricText: `${exposure.atRiskCount} itens`,
      targetSection: 'assets',
      actionLabel: 'Gerenciar bens',
    });
  }

  // 6. Overdue or Pending Checklist Tasks
  const overdueTasks = state.checklist.filter(
    (t) => t.status !== 'done' && t.dueDate && t.dueDate < todayIso,
  );
  const pendingEventTasks = state.checklist.filter(
    (t) => t.status !== 'done' && t.eventType === wEval.primaryEvent,
  );

  if (overdueTasks.length > 0) {
    alerts.push({
      id: `checklist_overdue_${overdueTasks.length}`,
      severity: 'attention',
      source: 'checklist',
      title: `${overdueTasks.length} tarefa(s) de prevenção com prazo vencido`,
      description: `Ex.: "${overdueTasks[0].title}". Atualize o status ou reagende com o responsável.`,
      metricText: `${overdueTasks.length} atrasadas`,
      targetSection: 'checklists',
      actionLabel: 'Atualizar checklist',
    });
  } else if (wEval.severity !== 'normal' && pendingEventTasks.length > 0) {
    alerts.push({
      id: `checklist_event_${wEval.primaryEvent}_${pendingEventTasks.length}`,
      severity: 'info',
      source: 'checklist',
      title: `${pendingEventTasks.length} ação(ões) pendente(s) para ${EVENT_TYPE_LABELS[wEval.primaryEvent]}`,
      description: 'Execute e marque as etapas preventivas concluídas no checklist da empresa.',
      metricText: `${pendingEventTasks.length} pendentes`,
      targetSection: 'checklists',
      actionLabel: 'Abrir checklist',
    });
  }

  const order = { critical: 0, attention: 1, info: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

export interface RecommendedTaskTemplate {
  key: string;
  title: string;
  description: string;
  eventType: WeatherEventType;
  priority: TaskPriority;
  owner: string;
}

export const RECOMMENDED_CHECKLIST_LIBRARY: RecommendedTaskTemplate[] = [
  {
    key: 'rec_enchente_barreira',
    title: 'Instalar comportas e barreiras móveis nas docas e acessos térreos',
    description: 'Verificar vedação das borrachas e travamento antes que a cota do rio atinja o nível de alerta.',
    eventType: 'enchente',
    priority: 'high',
    owner: 'Manutenção',
  },
  {
    key: 'rec_enchente_elevar_estoque',
    title: 'Planejar armazenamento elevado para estoque e equipamentos móveis',
    description: 'Avaliar a altura vulnerável e a capacidade das estruturas. Programar a mudança antes do evento, em condições seguras.',
    eventType: 'enchente',
    priority: 'high',
    owner: 'Logística',
  },
  {
    key: 'rec_enchente_energia',
    title: 'Mapear e sinalizar disjuntores do pavimento térreo para desligamento seguro',
    description: 'Evitar energização em áreas com risco de alagamento; acionar equipe elétrica habilitada.',
    eventType: 'enchente',
    priority: 'high',
    owner: 'Engenharia / Elétrica',
  },
  {
    key: 'rec_vendaval_portoes',
    title: 'Travar portões seccionados, toldos, placas externas e cargas no pátio',
    description: 'Recolher materiais soltos que possam ser projetados contra fachadas ou veículos.',
    eventType: 'vendaval',
    priority: 'high',
    owner: 'Operações',
  },
  {
    key: 'rec_vendaval_telhado',
    title: 'Inspecionar fixação de telhas metálicas, rufos e exaustores de cobertura',
    description: 'Checar pontos de vibração ou folga estrutural antes de rajadas acima de 60 km/h.',
    eventType: 'vendaval',
    priority: 'medium',
    owner: 'Manutenção',
  },
  {
    key: 'rec_granizo_frota',
    title: 'Recolher veículos da frota para área coberta ou galpão protegido',
    description: 'Priorizar veículos operacionais, utilitários e equipamentos expostos no pátio aberto.',
    eventType: 'granizo',
    priority: 'high',
    owner: 'Frota',
  },
  {
    key: 'rec_granizo_claraboia',
    title: 'Verificar telas de proteção sobre claraboias, vidraças e painéis solares',
    description: 'Isolar áreas internas sob coberturas translúcidas durante queda intensa de granizo.',
    eventType: 'granizo',
    priority: 'high',
    owner: 'Segurança Patrimonial',
  },
  {
    key: 'rec_chuva_calhas',
    title: 'Desobstruir calhas, ralos, grelhas de pátio e caixas de drenagem',
    description: 'Remover folhas e resíduos para garantir vazão máxima em chuvas fortes.',
    eventType: 'chuva_forte',
    priority: 'high',
    owner: 'Facilities',
  },
  {
    key: 'rec_chuva_vedacao',
    title: 'Testar bombas de recalque e verificar vedações de janelas e docas',
    description: 'Confirmar funcionamento automático das boias e integridade da vedação perimetral.',
    eventType: 'chuva_forte',
    priority: 'medium',
    owner: 'Manutenção',
  },
  {
    key: 'rec_tempestade_nobreak',
    title: 'Validar autonomia de nobreaks, gerador e backup off-site de servidores',
    description: 'Garantir continuidade operacional e proteção contra surtos elétricos e descargas atmosféricas.',
    eventType: 'tempestade',
    priority: 'high',
    owner: 'TI e Infraestrutura',
  },
  {
    key: 'rec_estavel_contatos',
    title: 'Manter atualizada lista de emergência (Defesa Civil 199, Bombeiros 193) e plano de evacuação',
    description: 'Revisar trimestralmente com lideranças de turno para garantir prioridade à vida.',
    eventType: 'estavel',
    priority: 'medium',
    owner: 'RH / Segurança',
  },
];

export function buildRecommendedTasksForEvent(
  eventType: WeatherEventType | 'all',
  existingTasks: ChecklistTask[],
): ChecklistTask[] {
  const existingKeys = new Set(existingTasks.map((t) => t.recommendedKey).filter(Boolean));
  const existingTitles = new Set(existingTasks.map((t) => t.title.trim().toLowerCase()));

  const candidates =
    eventType === 'all'
      ? RECOMMENDED_CHECKLIST_LIBRARY
      : RECOMMENDED_CHECKLIST_LIBRARY.filter((tpl) => tpl.eventType === eventType);

  const due = localDateIso(7);

  return candidates
    .filter(
      (tpl) =>
        !existingKeys.has(tpl.key) && !existingTitles.has(tpl.title.trim().toLowerCase()),
    )
    .map((tpl) => ({
      id: createId('task'),
      title: tpl.title,
      description: tpl.description,
      eventType: tpl.eventType,
      priority: tpl.priority,
      status: 'pending' as const,
      owner: tpl.owner,
      dueDate: due,
      assetId: null,
      recommendedKey: tpl.key,
    }));
}

export function formatBrlFromCents(cents: number): string {
  const value = cents / 100;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCentsForInput(cents: number | null): string {
  if (cents === null) return '';
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parseBrlToCents(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/^R\$\s*/i, '')
    .replace(/\s+/g, '');
  if (!cleaned) return null;

  let normalized = cleaned;
  const hasComma = normalized.includes(',');
  const hasDot = normalized.includes('.');

  if (hasComma && hasDot && /^\d{1,3}(\.\d{3})+,\d{1,4}$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    normalized = normalized.replace(',', '.');
  } else if (hasDot) {
    if (/^\d{1,3}(\.\d{3})+$/.test(normalized)) {
      normalized = normalized.replace(/\./g, '');
    }
  }

  if (!/^-?\d+(\.\d{1,4})?$/.test(normalized)) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return null;
  const cents = Math.round(num * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

function escapeCsvCell(value: string): string {
  const safe = /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(value) ? `'${value}` : value;
  if (/[;"\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildAssetsCsv(assets: CompanyAsset[]): string {
  const headers = [
    'Bem',
    'Categoria',
    'Localização',
    'Quantidade',
    'Valor unitário (R$)',
    'Valor total (R$)',
    'Altura vulnerável (cm)',
    'Riscos',
    'Status',
    'Responsável',
    'Observações',
  ];
  const rows = assets.map((a) => [
    a.name,
    ASSET_CATEGORY_LABELS[a.category],
    a.location,
    String(a.quantity),
    a.unitValueCents !== null ? (a.unitValueCents / 100).toFixed(2).replace('.', ',') : 'Não informado',
    a.unitValueCents !== null
      ? ((a.unitValueCents * a.quantity) / 100).toFixed(2).replace('.', ',')
      : 'Não informado',
    String(a.vulnerableHeightCm),
    a.riskTags.map((t) => HAZARD_TAG_LABELS[t]).join(', '),
    PROTECTION_STATUS_LABELS[a.protectionStatus],
    a.owner,
    a.notes,
  ]);

  return [headers, ...rows]
    .map((row) => row.map((c) => escapeCsvCell(c)).join(';'))
    .join('\r\n');
}
