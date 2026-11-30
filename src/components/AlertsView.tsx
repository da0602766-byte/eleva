import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  Sliders,
  Trash2,
} from 'lucide-react';
import { SEVERITY_LABELS } from '../engine/weatherEngine';
import type {
  AlertThresholds,
  ClimateAlert,
  NavSection,
  NotificationEntry,
  WeatherEvaluation,
} from '../types/climate';

interface AlertsViewProps {
  evaluation: WeatherEvaluation;
  thresholds: AlertThresholds;
  alerts: ClimateAlert[];
  notifications: NotificationEntry[];
  onNavigate: (section: NavSection) => void;
  showOperationalActions: boolean;
  allowBrowserNotifications: boolean;
  onTriggerTestAlert: () => void;
  onMarkAllRead: () => void;
  onClearHistory: () => void;
  onMarkNotificationRead: (id: string) => void;
}

type SeverityFilter = 'all' | 'critical' | 'attention' | 'info';

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  evaluation,
  thresholds,
  alerts,
  notifications,
  onNavigate,
  showOperationalActions,
  allowBrowserNotifications,
  onTriggerTestAlert,
  onMarkAllRead,
  onClearHistory,
  onMarkNotificationRead,
}) => {
  const [filter, setFilter] = useState<SeverityFilter>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [browserPerm, setBrowserPerm] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission;
    }
    return 'unsupported';
  });

  const filteredAlerts = useMemo(
    () => (filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter)),
    [alerts, filter],
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const requestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPerm(result);
    } catch {
      setBrowserPerm('denied');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 sm:p-6 shadow-[0_12px_32px_rgba(3,9,20,0.42)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Nível no cenário: {SEVERITY_LABELS[evaluation.severity]}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white">
              Alertas e notificações da simulação
            </h1>
            <p className="mt-1 text-sm text-slate-300 max-w-2xl">
              Acompanhe os avisos gerados pelo cenário simulado e pelos limites definidos para sua unidade.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onTriggerTestAlert}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              <BellRing className="w-4 h-4" aria-hidden="true" />
              Disparar alerta de teste
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 text-sm font-medium text-slate-100 transition-colors cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-slate-300" aria-hidden="true" />
              Editar parâmetros de alerta
            </button>
          </div>
        </div>

        {/* Active Threshold Summary Line */}
        <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
            <span>
              Rio: atenção {thresholds.riverAttentionM.toFixed(1)} m / crítico {thresholds.riverCriticalM.toFixed(1)} m
            </span>
            <span className="text-slate-600">·</span>
            <span>
              Vento: atenção {thresholds.windAttentionKmh} / crítico {thresholds.windCriticalKmh} km/h
            </span>
            <span className="text-slate-600">·</span>
            <span>
              Chuva: atenção {thresholds.rainAttentionMmH} / crítico {thresholds.rainCriticalMmH} mm/h
            </span>
          </div>
          {!allowBrowserNotifications && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
              <Bell className="w-3.5 h-3.5" aria-hidden="true" /> Avisos dentro do ELEVA
            </span>
          )}
          {allowBrowserNotifications && browserPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={requestBrowserNotifications}
              disabled={browserPerm === 'granted' || browserPerm === 'denied'}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-sky-200 disabled:text-emerald-300 disabled:cursor-default cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              {browserPerm === 'granted'
                ? 'Notificações do navegador ativadas'
                : browserPerm === 'denied'
                  ? 'Notificações bloqueadas no navegador'
                  : 'Ativar notificações do navegador'}
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Live Active Alerts */}
        <section className="xl:col-span-7 rounded-xl border border-white/12 bg-[#091628]/90 p-5 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-white">
                Alertas Ativos ({filteredAlerts.length})
              </h2>
              <p className="text-xs text-slate-400">
                Atualizados instantaneamente conforme o clima e os bens cadastrados.
              </p>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap shrink-0 gap-1.5" role="group" aria-label="Filtrar alertas por gravidade">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'critical', label: 'Críticos' },
                  { id: 'attention', label: 'Atenção' },
                  { id: 'info', label: 'Info' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    filter === tab.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-white/6 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {filteredAlerts.length === 0 ? (
              <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 p-5 text-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-300 mx-auto" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-white">
                  Sem alertas neste filtro
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Não há alertas ativos correspondentes à categoria selecionada. Você pode simular outros cenários no Painel.
                </p>
              </div>
            ) : (
              filteredAlerts.map((alert) => {
                const isCrit = alert.severity === 'critical';
                const isAtt = alert.severity === 'attention';
                return (
                  <article
                    key={alert.id}
                    className={`rounded-lg border p-4 ${
                      isCrit
                        ? 'border-rose-400/35 bg-rose-950/35'
                        : isAtt
                          ? 'border-amber-400/30 bg-amber-950/30'
                          : 'border-sky-400/25 bg-sky-950/30'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 shrink-0 ${
                            isCrit ? 'text-rose-300' : isAtt ? 'text-amber-300' : 'text-sky-300'
                          }`}
                        >
                          {isCrit ? (
                            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                          ) : isAtt ? (
                            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            <Info className="w-5 h-5" aria-hidden="true" />
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-wide">
                            <span
                              className={
                                isCrit ? 'text-rose-300' : isAtt ? 'text-amber-300' : 'text-sky-300'
                              }
                            >
                              {isCrit ? 'Crítico' : isAtt ? 'Atenção' : 'Informativo'}
                            </span>
                            {alert.metricText && (
                              <>
                                <span className="text-slate-500">·</span>
                                <span className="font-mono-tabular text-slate-200">
                                  {alert.metricText}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-white">{alert.title}</h3>
                          <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                            {alert.description}
                          </p>
                        </div>
                      </div>

                      {showOperationalActions && <button
                        type="button"
                        onClick={() => onNavigate(alert.targetSection)}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        {alert.actionLabel}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* Recent Event & Notification History */}
        <section className="xl:col-span-5 rounded-xl border border-white/12 bg-[#091628]/90 p-5 shadow-[0_10px_28px_rgba(3,9,20,0.4)] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-300" aria-hidden="true" />
                Histórico Recente
              </h2>
              <p className="text-xs text-slate-400">
                {unreadCount > 0 ? `${unreadCount} não lida(s)` : 'Todas as notificações lidas'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/12 bg-white/6 hover:bg-white/12 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Ler todas
                </button>
              )}
              {notifications.length > 0 &&
                (confirmClear ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearHistory();
                        setConfirmClear(false);
                      }}
                      className="px-2.5 py-1 rounded-md bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2 py-1 rounded-md bg-white/10 text-slate-200 text-xs cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/12 bg-white/6 hover:bg-rose-500/20 text-xs font-medium text-slate-300 hover:text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Limpar
                  </button>
                ))}
            </div>
          </div>

          <div className="mt-4 space-y-2.5 flex-1 max-h-[540px] overflow-y-auto pr-1">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Nenhum evento registrado no histórico. Alterações no nível de alerta e testes aparecem aqui.
              </p>
            ) : (
              notifications.map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => !entry.read && onMarkNotificationRead(entry.id)}
                  className={`rounded-lg border p-3 transition-colors ${
                    entry.read
                      ? 'border-white/8 bg-white/4'
                      : 'border-sky-400/30 bg-sky-500/10 cursor-pointer hover:bg-sky-500/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`font-semibold uppercase ${
                        entry.severity === 'critical'
                          ? 'text-rose-300'
                          : entry.severity === 'attention'
                            ? 'text-amber-300'
                            : 'text-sky-300'
                      }`}
                    >
                      {entry.severity === 'critical'
                        ? 'Crítico'
                        : entry.severity === 'attention'
                          ? 'Atenção'
                          : 'Registro'}
                      {!entry.read ? ' · Nova' : ''}
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-white">{entry.title}</p>
                  <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">{entry.message}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
