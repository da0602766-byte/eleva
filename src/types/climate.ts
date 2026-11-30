export type AlertSeverity = 'normal' | 'attention' | 'critical';

export type WeatherEventType =
  | 'estavel'
  | 'chuva_forte'
  | 'enchente'
  | 'vendaval'
  | 'granizo'
  | 'tempestade';

export type NavSection = 'dashboard' | 'simulation' | 'assistant' | 'alerts' | 'checklists' | 'assets' | 'plans' | 'settings';

export type AssetCategory =
  | 'equipamento'
  | 'estoque'
  | 'veiculo'
  | 'estrutura'
  | 'ti'
  | 'mobiliario'
  | 'documento';

export type HazardTag = 'alagamento' | 'vento' | 'granizo' | 'energia';

export type ProtectionStatus = 'protegido' | 'monitorar' | 'vulneravel';

export type TaskPriority = 'high' | 'medium' | 'low';

export type TaskStatus = 'pending' | 'in_progress' | 'done';

export interface WeatherConditions {
  riverLevelM: number; // 0.4 - 6.0 m
  windKmh: number; // 0 - 130 km/h
  rainMmH: number; // 0 - 120 mm/h
  hailIntensity: number; // 0 (none) | 1 (light) | 2 (moderate) | 3 (severe)
  lightningActive: boolean;
  temperatureC: number;
}

export interface AlertThresholds {
  riverAttentionM: number;
  riverCriticalM: number;
  windAttentionKmh: number;
  windCriticalKmh: number;
  rainAttentionMmH: number;
  rainCriticalMmH: number;
  hailTriggersCritical: boolean;
  autoNotifyOnSeverityChange: boolean;
}

export interface CompanyProfile {
  name: string;
  segment: string;
  unitName: string;
  city: string;
  state: string;
  contingencyLead: string;
  floorElevationM: number; // Cota do piso em metros relativa ao rio
}

export interface CompanyAsset {
  id: string;
  name: string;
  category: AssetCategory;
  location: string;
  quantity: number;
  unitValueCents: number | null;
  vulnerableHeightCm: number; // Altura acima do piso interno (0 = no chão)
  riskTags: HazardTag[];
  protectionStatus: ProtectionStatus;
  owner: string;
  notes: string;
  updatedAt: string;
}

export interface ChecklistTask {
  id: string;
  title: string;
  description: string;
  eventType: WeatherEventType;
  priority: TaskPriority;
  status: TaskStatus;
  owner: string;
  dueDate: string;
  assetId: string | null;
  recommendedKey?: string;
}

export interface ClimateAlert {
  id: string;
  severity: 'critical' | 'attention' | 'info';
  source: 'rio' | 'vento' | 'chuva' | 'granizo' | 'raios' | 'patrimonio' | 'checklist';
  title: string;
  description: string;
  metricText?: string;
  targetSection: NavSection;
  actionLabel: string;
}

export interface NotificationEntry {
  id: string;
  severity: 'critical' | 'attention' | 'info';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface WeatherEvaluation {
  severity: AlertSeverity;
  primaryEvent: WeatherEventType;
  riverStatus: AlertSeverity;
  windStatus: AlertSeverity;
  rainStatus: AlertSeverity;
  hailStatus: AlertSeverity;
  floodWaterCmOnFloor: number;
  headline: string;
  summary: string;
}

export interface AssetRiskItem {
  asset: CompanyAsset;
  totalValueCents: number | null;
  atRisk: boolean;
  riskReasons: string[];
}

export interface PortfolioExposureSummary {
  items: AssetRiskItem[];
  totalCount: number;
  totalUnits: number;
  totalKnownValueCents: number;
  atRiskCount: number;
  atRiskValueCents: number;
  protectedCount: number;
  unknownValueCount: number;
}

export interface WeatherPreset {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  conditions: WeatherConditions;
}

export interface AppState {
  schemaVersion: number;
  updatedAt: string;
  company: CompanyProfile;
  weather: WeatherConditions;
  thresholds: AlertThresholds;
  assets: CompanyAsset[];
  checklist: ChecklistTask[];
  notifications: NotificationEntry[];
}
