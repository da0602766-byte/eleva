import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  Package,
  Settings,
  ShieldAlert,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { AlertActionModal } from './components/AlertActionModal';
import { AlertsView } from './components/AlertsView';
import { NotificationDrawer } from './components/NotificationDrawer';
import { useClimateAnimations } from './components/useClimateAnimations';
import { WeatherEventsBackdrop } from './components/WeatherEventsBackdrop';
import { WeatherEventsOverlay } from './components/WeatherEventsOverlay';
import type { ExpertTip } from './engine/expertTips';
import { buildAssistantContext } from './engine/assistant';
import { validateImportedBackup } from './engine/backup';
import { localDateIso } from './engine/localDate';
import { canOpenSection, loadDemoPlan, PLANS, saveDemoPlan, type PlanId } from './engine/plans';
import { createExecutiveSeedState } from './engine/seedData';
import {
  loadAppState,
  saveAppState,
  triggerFileDownload,
} from './engine/storage';
import {
  SEVERITY_LABELS,
  buildAssetsCsv,
  buildRecommendedTasksForEvent,
  createId,
  evaluateAssetExposure,
  evaluateWeatherSeverity,
  generateLiveAlerts,
} from './engine/weatherEngine';
import type {
  AlertSeverity,
  AlertThresholds,
  AppState,
  ChecklistTask,
  CompanyAsset,
  CompanyProfile,
  NavSection,
  NotificationEntry,
  WeatherConditions,
  WeatherEventType,
} from './types/climate';
import './product.css';

const DashboardView = lazy(() => import('./components/DashboardView').then(({ DashboardView }) => ({ default: DashboardView })));
const AssetsView = lazy(() => import('./components/AssetsView').then(({ AssetsView }) => ({ default: AssetsView })));
const AssistantView = lazy(() => import('./components/AssistantView').then(({ AssistantView }) => ({ default: AssistantView })));
const ChecklistsView = lazy(() => import('./components/ChecklistsView').then(({ ChecklistsView }) => ({ default: ChecklistsView })));
const SettingsView = lazy(() => import('./components/SettingsView').then(({ SettingsView }) => ({ default: SettingsView })));
const SimulationView = lazy(() => import('./components/SimulationView').then(({ SimulationView }) => ({ default: SimulationView })));
const PlansView = lazy(() => import('./components/PlansView').then(({ PlansView }) => ({ default: PlansView })));

interface ToastItem {
  id: string;
  severity: 'critical' | 'attention' | 'info';
  title: string;
  message: string;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Painel', mobileLabel: 'Painel', icon: LayoutDashboard },
  { id: 'simulation', label: 'Simulações', mobileLabel: 'Simulações', icon: CalendarDays },
  { id: 'alerts', label: 'Alertas', mobileLabel: 'Alertas', icon: AlertTriangle },
  { id: 'assistant', label: 'Assistente', mobileLabel: 'Assistente', icon: Sparkles },
  { id: 'checklists', label: 'Checklists', mobileLabel: 'Checklists', icon: ClipboardCheck },
  { id: 'assets', label: 'Bens', mobileLabel: 'Bens', icon: Package },
  { id: 'plans', label: 'Planos', mobileLabel: 'Planos', icon: CreditCard },
  { id: 'settings', label: 'Configurações', mobileLabel: 'Ajustes', icon: Settings },
];

export default function App() {
  const { animationsEnabled, toggleAnimations } = useClimateAnimations();
  const initialLoad = useMemo(() => loadAppState(), []);
  const [state, setState] = useState<AppState>(initialLoad.state);
  const [plan, setPlan] = useState<PlanId>(loadDemoPlan);
  const homeSection = plan === 'basic' ? 'alerts' : 'dashboard';
  const [section, setSection] = useState<NavSection>(homeSection);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [actionModalTitle, setActionModalTitle] = useState<string | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingImport, setPendingImport] = useState<AppState | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(initialLoad.error ?? null);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const closeActionModal = useCallback(() => setActionModalOpen(false), []);
  const visibleNav = NAV_ITEMS.filter(({ id }) => canOpenSection(id, plan));
  const navigate = (next: NavSection) => setSection(canOpenSection(next, plan) ? next : 'plans');

  const evaluation = useMemo(
    () =>
      evaluateWeatherSeverity(
        state.weather,
        state.thresholds,
        state.company.floorElevationM,
      ),
    [state.weather, state.thresholds, state.company.floorElevationM],
  );

  const exposure = useMemo(
    () =>
      evaluateAssetExposure(
        state.assets,
        state.weather,
        state.company,
        state.thresholds,
      ),
    [state.assets, state.weather, state.company, state.thresholds],
  );

  const alerts = generateLiveAlerts(state);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications],
  );

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = createId('toast');
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 3));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const appendNotification = useCallback(
    (entry: Omit<NotificationEntry, 'id' | 'createdAt' | 'read'>) => {
      const full: NotificationEntry = {
        ...entry,
        id: createId('notif'),
        createdAt: new Date().toISOString(),
        read: false,
      };
      setState((prev) => ({
        ...prev,
        updatedAt: full.createdAt,
        notifications: [full, ...prev.notifications].slice(0, 40),
      }));
      pushToast({
        severity: entry.severity,
        title: entry.title,
        message: entry.message,
      });
      if (
        plan === 'operations' &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(`ELEVA · Simulação · ${entry.title}`, { body: entry.message });
        } catch {
          // Ignore browser notification errors inside sandboxed iframes
        }
      }
    },
    [plan, pushToast],
  );

  // Reset scroll to top when switching sections so mobile views start cleanly
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [section]);

  // Persist state automatically to localStorage
  useEffect(() => {
    if (state === initialLoad.state && initialLoad.error) return;
    const result = saveAppState(state);
    setStorageError(result.ok ? null : result.error ?? 'Armazenamento local indisponível.');
  }, [state, initialLoad]);

  // Trigger real-time notification AND centered entrepreneur action modal when an alert is emitted
  const prevSeverityRef = useRef<AlertSeverity>(evaluation.severity);
  const prevEventRef = useRef(evaluation.primaryEvent);
  useEffect(() => {
    const prevSev = prevSeverityRef.current;
    const prevEvt = prevEventRef.current;
    const severityChanged = prevSev !== evaluation.severity;
    const severeEventSwitched =
      evaluation.severity !== 'normal' && prevEvt !== evaluation.primaryEvent;

    if (severityChanged || severeEventSwitched) {
      prevSeverityRef.current = evaluation.severity;
      prevEventRef.current = evaluation.primaryEvent;

      if (plan !== 'basic' && (evaluation.severity === 'attention' || evaluation.severity === 'critical')) {
        setActionModalTitle(evaluation.headline);
        setActionModalOpen(true);
      }

      if (severityChanged && state.thresholds.autoNotifyOnSeverityChange) {
        const mappedSeverity: 'critical' | 'attention' | 'info' =
          evaluation.severity === 'critical'
            ? 'critical'
            : evaluation.severity === 'attention'
              ? 'attention'
              : 'info';
        appendNotification({
          severity: mappedSeverity,
          title: `Nível alterado para ${SEVERITY_LABELS[evaluation.severity]}`,
          message: evaluation.headline,
        });
      }
    }
  }, [
    evaluation.severity,
    evaluation.primaryEvent,
    evaluation.headline,
    plan,
    state.thresholds.autoNotifyOnSeverityChange,
    appendNotification,
  ]);

  // Handlers
  const handleWeatherChange = useCallback((nextWeather: WeatherConditions) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      weather: nextWeather,
    }));
  }, []);

  const handlePlanChange = (nextPlan: PlanId) => {
    const saved = saveDemoPlan(nextPlan);
    setPlan(nextPlan);
    const planName = PLANS.find(({ id }) => id === nextPlan)!.name;
    pushToast({
      severity: saved ? 'info' : 'attention',
      title: `Plano ${planName} ativado em demonstração`,
      message: saved ? 'Seu plano foi salvo neste navegador.' : 'O plano fica ativo durante esta sessão. O navegador bloqueou o armazenamento.',
    });
  };

  const handleSaveCompany = useCallback(
    (nextCompany: CompanyProfile) => {
      setState((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        company: nextCompany,
      }));
      pushToast({
        severity: 'info',
        title: 'Empresa atualizada',
        message: `${nextCompany.name} — ${nextCompany.unitName} salvo com sucesso.`,
      });
    },
    [pushToast],
  );

  const handleSaveThresholds = useCallback(
    (nextThresholds: AlertThresholds) => {
      setState((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        thresholds: nextThresholds,
      }));
      pushToast({
        severity: 'info',
        title: 'Parâmetros atualizados',
        message: 'Os novos limites de alerta já estão ativos no monitoramento.',
      });
    },
    [pushToast],
  );

  const handleAddAsset = useCallback((asset: CompanyAsset) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      assets: [asset, ...prev.assets],
    }));
  }, []);

  const handleUpdateAsset = useCallback((asset: CompanyAsset) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      assets: prev.assets.map((a) => (a.id === asset.id ? asset : a)),
    }));
  }, []);

  const handleDeleteAsset = useCallback((assetId: string) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      assets: prev.assets.filter((a) => a.id !== assetId),
      checklist: prev.checklist.map((t) =>
        t.assetId === assetId ? { ...t, assetId: null } : t,
      ),
    }));
  }, []);

  const handleAddTask = useCallback((task: ChecklistTask) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      checklist: [task, ...prev.checklist],
    }));
  }, []);

  const handleUpdateTask = useCallback((task: ChecklistTask) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      checklist: prev.checklist.map((t) => (t.id === task.id ? task : t)),
    }));
  }, []);

  const handleDeleteTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      checklist: prev.checklist.filter((t) => t.id !== taskId),
    }));
  }, []);

  const handleToggleTaskDone = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      checklist: prev.checklist.map((t) =>
        t.id === taskId
          ? { ...t, status: t.status === 'done' ? 'pending' : 'done' }
          : t,
      ),
    }));
  }, []);

  const handleLoadRecommended = useCallback(
    (eventType: WeatherEventType | 'all'): number => {
      const additions = buildRecommendedTasksForEvent(eventType, state.checklist);
      if (additions.length === 0) return 0;
      setState((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        checklist: [...additions, ...prev.checklist],
      }));
      return additions.length;
    },
    [state.checklist],
  );

  const handleAddTipToChecklist = useCallback(
    (tip: ExpertTip): boolean => {
      const tipKey = `expert_${tip.id}`;
      const alreadyExists = state.checklist.some(
        (t) =>
          t.recommendedKey === tipKey ||
          t.title.trim().toLowerCase() === tip.actionHint.trim().toLowerCase(),
      );
      if (alreadyExists) return false;

      const due = localDateIso(7);
      const newTask: ChecklistTask = {
        id: createId('chk'),
        title: tip.actionHint,
        description: tip.suggestion,
        eventType: tip.eventType,
        priority: 'medium',
        status: 'pending',
        owner: state.company.contingencyLead || 'Operações',
        dueDate: due,
        assetId: null,
        recommendedKey: tipKey,
      };
      setState((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        checklist: [newTask, ...prev.checklist],
      }));
      pushToast({
        severity: 'info',
        title: 'Dica salva no checklist',
        message: `"${tip.actionHint}" adicionada às ações preventivas.`,
      });
      return true;
    },
    [state.checklist, state.company.contingencyLead, pushToast],
  );

  const handleTriggerTestAlert = useCallback(() => {
    const title = 'Alerta de teste operacional';
    appendNotification({
      severity: evaluation.severity === 'critical' ? 'critical' : 'attention',
      title,
      message: `Verificação manual da unidade ${state.company.unitName}: rio em ${state.weather.riverLevelM.toFixed(1)} m e vento de ${Math.round(state.weather.windKmh)} km/h.`,
    });
    if (plan !== 'basic') {
      setActionModalTitle(title);
      setActionModalOpen(true);
    }
  }, [appendNotification, evaluation.severity, plan, state.company.unitName, state.weather]);

  const handleMarkAllRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const handleAddAssistantRecommendation = (key: string) => {
    const task = buildRecommendedTasksForEvent('all', state.checklist)
      .find(({ recommendedKey }) => recommendedKey === key);
    if (!task) return;
    setState((previous) => {
      if (previous.checklist.some(({ recommendedKey, title }) =>
        recommendedKey === key || title.trim().toLowerCase() === task.title.toLowerCase())) return previous;
      return { ...previous, checklist: [task, ...previous.checklist], updatedAt: new Date().toISOString() };
    });
    pushToast({ severity: 'info', title: 'Ação adicionada ao checklist', message: task.title });
  };

  const handleMarkNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const handleClearHistory = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: [],
    }));
  }, []);

  const handleExportJson = useCallback(() => {
    const filename = `eleva-backup-${localDateIso()}.json`;
    triggerFileDownload(filename, JSON.stringify(state, null, 2), 'application/json');
    pushToast({
      severity: 'info',
      title: 'Backup JSON exportado',
      message: `Arquivo ${filename} gerado com todos os registros.`,
    });
  }, [state, pushToast]);

  const handleExportCsv = useCallback(() => {
    const csv = buildAssetsCsv(state.assets);
    const filename = `eleva-bens-${localDateIso()}.csv`;
    triggerFileDownload(filename, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
    pushToast({
      severity: 'info',
      title: 'Planilha CSV exportada',
      message: `${state.assets.length} bem(ns) exportados para ${filename}.`,
    });
  }, [state.assets, pushToast]);

  const handleImportJsonFile = useCallback((fileText: string) => {
    const res = validateImportedBackup(fileText);
    if (!res.ok) {
      setImportError(res.error);
      setPendingImport(null);
      return;
    }
    setImportError(null);
    setPendingImport(res.state);
  }, []);

  const confirmImportBackup = () => {
    if (!pendingImport) return;
    setState(pendingImport);
    setPendingImport(null);
    pushToast({
      severity: 'info',
      title: 'Backup restaurado',
      message: 'Todos os bens, checklists e configurações foram importados.',
    });
  };

  const handleResetExecutiveDemo = useCallback(() => {
    const fresh = createExecutiveSeedState();
    setState(fresh);
    pushToast({
      severity: 'info',
      title: 'Cenário executivo restaurado',
      message: 'Os dados padrão de demonstração foram recarregados.',
    });
  }, [pushToast]);

  const handleClearAllData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      assets: [],
      checklist: [],
      notifications: [],
    }));
    pushToast({
      severity: 'info',
      title: 'Inventário e tarefas limpos',
      message: 'Você pode cadastrar novos bens e tarefas do zero.',
    });
  }, [pushToast]);

  const badgeCount = unreadCount + alerts.filter((a) => a.severity === 'critical').length;

  return (
    <div className="relative min-h-screen text-slate-100 overflow-x-clip">
      {/* Pure Atmospheric Climate Events Backdrop (no scenery/landscape) */}
      <div className="fixed inset-0 z-0">
        <WeatherEventsBackdrop
          weather={state.weather}
          severity={evaluation.severity}
          floorElevationM={state.company.floorElevationM}
          animationsEnabled={animationsEnabled}
        />
      </div>

      {/* Subtle Non-Blocking Foreground Weather Overlay (keeps rain/wind/hail visible at all screen sizes) */}
      {animationsEnabled && <WeatherEventsOverlay weather={state.weather} severity={evaluation.severity} />}

      {/* Strict 3-Zone Top Navigation Bar */}
      <header inert={drawerOpen || actionModalOpen} className="sticky top-0 z-30 border-b border-white/12 bg-[#071222]/92 shadow-[0_4px_20px_rgba(3,9,20,0.45)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            {/* Zone 1: Brand Mark */}
            <button
              type="button"
              onClick={() => navigate(homeSection)}
              className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-lg bg-sky-500 flex items-center justify-center text-slate-950 shadow-sm">
                <Waves className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="text-left">
                <span className="block text-base font-extrabold tracking-tight text-white leading-none">
                  ELEVA
                </span>
                <span className="hidden sm:block text-[11px] text-slate-400 leading-none mt-1">
                  NORDEN Sistemas
                </span>
              </div>
            </button>

            {/* Zone 2: Single-Line Top-Level Navigation (Desktop) */}
            <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-0.5 xl:gap-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 px-2 xl:px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/18 text-sky-200 border border-sky-400/30'
                        : 'text-slate-300 hover:text-white hover:bg-white/8 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Single Primary Action Button */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span>Notificações</span>
              {badgeCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded bg-slate-950 text-sky-300 text-xs font-bold font-mono-tabular">
                  {badgeCount}
                </span>
              )}
            </button>
          </div>

          {/* Mobile Single-Row Compact Navigation */}
          <nav
            aria-label="Navegação móvel"
            className="lg:hidden border-t border-white/10 px-2 py-1.5 flex flex-wrap justify-center gap-1 bg-[#060f1d]/96"
          >
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-[0_0_calc(25%-0.25rem)] sm:flex-[1_1_0%] flex-col items-center justify-center gap-0.5 min-h-9 px-1 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    active ? 'bg-sky-500/20 text-sky-200' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span className="leading-none">{item.mobileLabel}</span>
                </button>
              );
            })}
          </nav>
        </header>

      {/* Main Content Workspace */}
      <main inert={drawerOpen || actionModalOpen} className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-14">
          {section !== 'plans' && (
            <p className="mb-4 text-xs text-slate-300">
              <strong className="text-sky-200">Modo simulação.</strong> As condições climáticas, projeções e alertas são hipotéticos.
            </p>
          )}
          {storageError && (
            <p role="alert" className="mb-4 rounded-lg border border-amber-400/40 bg-[#1f160a] p-3 text-sm text-amber-100">
              {storageError}
            </p>
          )}
          {/* Import Confirmation or Error Banner */}
          {importError && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-400/40 bg-[#230b12]/95 px-4 py-3 text-sm text-rose-200">
              <span>{importError}</span>
              <button
                type="button"
                onClick={() => setImportError(null)}
                className="text-rose-300 hover:text-white cursor-pointer"
                aria-label="Fechar erro de importação"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {pendingImport && (
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-[#1f160a]/95 px-4 py-3.5 text-sm text-amber-100">
              <span>
                Importar backup de <strong>{pendingImport.company.name}</strong> ({pendingImport.assets.length} bens e {pendingImport.checklist.length} tarefas)? Isso substituirá os dados atuais.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={confirmImportBackup}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  Confirmar importação
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-slate-200 text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <Suspense fallback={<p role="status" className="text-sm text-slate-300">Carregando…</p>}>
          {section === 'dashboard' && (
            <DashboardView
              company={state.company}
              weather={state.weather}
              thresholds={state.thresholds}
              evaluation={evaluation}
              exposure={exposure}
              alerts={alerts}
              checklist={state.checklist}
              animationsEnabled={animationsEnabled}
              onToggleAnimations={toggleAnimations}
              onWeatherChange={handleWeatherChange}
              onNavigate={navigate}
              onToggleTaskDone={handleToggleTaskDone}
              onAddTipToChecklist={handleAddTipToChecklist}
              onOpenActionModal={(title) => {
                setActionModalTitle(title ?? evaluation.headline);
                setActionModalOpen(true);
              }}
            />
          )}

          {section === 'alerts' && (
            <AlertsView
              evaluation={evaluation}
              thresholds={state.thresholds}
              alerts={alerts}
              notifications={state.notifications}
              onNavigate={navigate}
              showOperationalActions={plan !== 'basic'}
              allowBrowserNotifications={plan === 'operations'}
              onTriggerTestAlert={handleTriggerTestAlert}
              onMarkAllRead={handleMarkAllRead}
              onClearHistory={handleClearHistory}
              onMarkNotificationRead={handleMarkNotificationRead}
            />
          )}

          {section === 'simulation' && (
            <SimulationView
              plan={plan}
              state={state}
              onOpenPlans={() => navigate('plans')}
              onApplyWeather={(nextWeather) => {
                handleWeatherChange(nextWeather);
                navigate('dashboard');
              }}
            />
          )}

          {section === 'plans' && (
            <PlansView activePlan={plan} onChangePlan={handlePlanChange} onOpenSimulation={() => navigate('simulation')} />
          )}

          {section === 'assistant' && (
            <AssistantView
              context={buildAssistantContext(state.weather, evaluation, exposure, state.checklist)}
              headline={evaluation.headline}
              exposedValueCents={exposure.atRiskValueCents}
              onAddRecommendation={handleAddAssistantRecommendation}
              onOpenChecklist={() => setSection('checklists')}
            />
          )}

          {section === 'checklists' && (
            <ChecklistsView
              tasks={state.checklist}
              assets={state.assets}
              activeWeatherEvent={evaluation.primaryEvent}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onToggleTaskDone={handleToggleTaskDone}
              onLoadRecommended={handleLoadRecommended}
            />
          )}

          {section === 'assets' && (
            <AssetsView
              exposure={exposure}
              severity={evaluation.severity}
              onAddAsset={handleAddAsset}
              onUpdateAsset={handleUpdateAsset}
              onDeleteAsset={handleDeleteAsset}
              onExportCsv={handleExportCsv}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              company={state.company}
              thresholds={state.thresholds}
              onSaveCompany={handleSaveCompany}
              onSaveThresholds={handleSaveThresholds}
              onExportJson={handleExportJson}
              onExportCsv={handleExportCsv}
              onImportJsonFile={handleImportJsonFile}
              onResetExecutiveDemo={handleResetExecutiveDemo}
              onClearAllData={handleClearAllData}
            />
          )}
          </Suspense>
        </main>

      {/* Centered Entrepreneur Action Protocol Modal (opens when alerts are emitted) */}
      <AlertActionModal
        open={actionModalOpen}
        company={state.company}
        weather={state.weather}
        evaluation={evaluation}
        exposure={exposure}
        alerts={alerts}
        checklist={state.checklist}
        triggerTitle={actionModalTitle}
        onClose={closeActionModal}
        onToggleTaskDone={handleToggleTaskDone}
        onNavigate={navigate}
      />

      {/* Quick Notification Drawer */}
      <NotificationDrawer
        open={drawerOpen}
        alerts={alerts}
        notifications={state.notifications}
        onClose={closeDrawer}
        onNavigate={navigate}
        onMarkAllRead={handleMarkAllRead}
      />

      {/* Live Toast Notifications Stack (hidden while centered AlertActionModal is open so mobile buttons stay clear) */}
      {!actionModalOpen && toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-2xl flex items-start gap-3 ${
                toast.severity === 'critical'
                  ? 'border-rose-400/50 bg-[#230910]/96 text-rose-100'
                  : toast.severity === 'attention'
                    ? 'border-amber-400/50 bg-[#221508]/96 text-amber-100'
                    : 'border-sky-400/45 bg-[#08172b]/96 text-slate-100'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {toast.severity === 'critical' ? (
                  <ShieldAlert className="w-4 h-4 text-rose-300" aria-hidden="true" />
                ) : toast.severity === 'attention' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-300" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-sky-300" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white">{toast.title}</p>
                <p className="mt-0.5 text-xs text-slate-200 leading-snug">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Dispensar notificação"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
