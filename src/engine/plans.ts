import type { NavSection } from '../types/climate';

export const PLANS = [
  {
    id: 'basic',
    name: 'Básico',
    monthlyPrice: 0,
    description: 'Para acompanhar os avisos da sua unidade.',
    features: ['Avisos dentro do ELEVA', 'Central e histórico de alertas'],
  },
  {
    id: 'prevention',
    name: 'Prevenção',
    monthlyPrice: 49,
    description: 'Para preparar sua equipe e proteger seu patrimônio.',
    features: ['Todos os recursos do Básico', 'Simulação climática de 48 horas', 'Simulador ajustável e análise de bens expostos', 'Inventário e checklists preventivos'],
  },
  {
    id: 'operations',
    name: 'Operação',
    monthlyPrice: 119,
    description: 'Para planejar a operação com mais antecedência.',
    features: ['Todos os recursos do Prevenção', 'Simulação diária de 15 dias', 'Assistente de ações preventivas', 'Exportação CSV da linha do tempo', 'Avisos no navegador com o ELEVA aberto'],
  },
] as const;

export type PlanId = (typeof PLANS)[number]['id'];

const PLAN_STORAGE_KEY = 'eleva_demo_plan_v1';

export function loadDemoPlan(): PlanId {
  try {
    const planId = window.localStorage.getItem(PLAN_STORAGE_KEY);
    return PLANS.find(({ id }) => id === planId)?.id ?? 'basic';
  } catch {
    return 'basic';
  }
}

export function saveDemoPlan(plan: PlanId): boolean {
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, plan);
    return true;
  } catch {
    return false;
  }
}

export function canOpenSection(section: NavSection, plan: PlanId): boolean {
  if (section === 'assistant') return plan === 'operations';
  if (section === 'dashboard' || section === 'checklists' || section === 'assets') return plan !== 'basic';
  return true;
}
