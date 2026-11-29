import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCheck,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ClimateAlert, NavSection, NotificationEntry } from '../types/climate';
import { useDialogFocus } from './useDialogFocus';

interface NotificationDrawerProps {
  open: boolean;
  alerts: ClimateAlert[];
  notifications: NotificationEntry[];
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
  onMarkAllRead: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  open,
  alerts,
  notifications,
  onClose,
  onNavigate,
  onMarkAllRead,
}) => {
  const dialogRef = useDialogFocus(open, onClose);
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-label="Painel rápido de notificações"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#081324] border-l border-white/15 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-sky-300" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">Notificações</h2>
            {unreadCount > 0 && (
              <span className="text-xs font-mono-tabular font-semibold text-sky-300">
                ({unreadCount} novas)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/8 hover:bg-white/14 text-xs text-slate-200 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Ler todas
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              data-dialog-initial-focus
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Fechar painel de notificações"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Alertas do cenário ({alerts.length})
            </h3>
            {alerts.length === 0 ? (
              <p className="rounded-lg border border-white/10 bg-white/5 p-3.5 text-xs text-slate-300">
                Condições climáticas e patrimoniais dentro dos parâmetros normais.
              </p>
            ) : (
              <div className="space-y-2">
                {alerts.slice(0, 4).map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-lg border border-white/12 bg-white/6 p-3"
                  >
                    <div className="flex items-start gap-2">
                      {alert.severity === 'critical' ? (
                        <ShieldAlert className="w-4 h-4 text-rose-300 mt-0.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-300 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{alert.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-300">{alert.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Histórico recente
            </h3>
            <div className="space-y-2">
              {notifications.slice(0, 8).map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-3 ${
                    n.read ? 'border-white/8 bg-white/4' : 'border-sky-400/30 bg-sky-500/10'
                  }`}
                >
                  <p className="text-xs font-semibold text-white">{n.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('alerts');
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
          >
            Ver central completa de alertas
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
