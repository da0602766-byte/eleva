import { motion } from "motion/react";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  Crown,
  LayoutDashboard,
  Package,
  Settings,
  Sparkles,
} from "lucide-react";
import { PLANS, canOpenSection, type PlanId } from "../engine/plans";
import type { AlertSeverity, NavSection } from "../types/climate";
import { SeverityPill, WaveMark } from "./DesignSystem";

const NAV_ITEMS = [
  { id: "dashboard", label: "Painel", icon: LayoutDashboard },
  { id: "simulation", label: "Simulações", icon: CalendarDays },
  { id: "alerts", label: "Alertas", icon: AlertTriangle },
  { id: "assistant", label: "Assistente", icon: Sparkles },
  { id: "checklists", label: "Checklists", icon: ClipboardCheck },
  { id: "assets", label: "Bens", icon: Package },
  { id: "plans", label: "Planos", icon: CreditCard },
  { id: "settings", label: "Ajustes", icon: Settings },
] satisfies { id: NavSection; label: string; icon: typeof Bell }[];

interface NavigationProps {
  plan: PlanId;
  section: NavSection;
  severity: AlertSeverity;
  unreadCount: number;
  inert: boolean;
  onNavigate: (section: NavSection) => void;
  onOpenNotifications: () => void;
}

export function Navigation({
  plan,
  section,
  severity,
  unreadCount,
  inert,
  onNavigate,
  onOpenNotifications,
}: NavigationProps) {
  return (
    <header inert={inert} className="design-header no-print">
      <div className="glass glass-edge design-header-inner">
        <button
          type="button"
          className="design-brand"
          onClick={() => onNavigate(plan === "basic" ? "alerts" : "dashboard")}
          aria-label="ELEVA, NORDEN Sistemas. Ir para a tela inicial"
        >
          <WaveMark />
          <span>
            <span className="block text-[15px] font-semibold tracking-[0.18em] text-white">
              ELEVA
            </span>
            <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-slate-400">
              NORDEN Sistemas
            </span>
          </span>
        </button>
        <nav aria-label="Navegação principal" className="design-nav">
          {NAV_ITEMS.filter((item) => canOpenSection(item.id, plan)).map(
            ({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="design-nav-item"
                aria-current={section === id ? "page" : undefined}
                onClick={() => onNavigate(id)}
              >
                {section === id && (
                  <motion.span
                    layoutId="nav-active"
                    className="design-nav-highlight"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
                <Icon
                  className="relative h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span className="relative">{label}</span>
              </button>
            ),
          )}
        </nav>
        <div className="design-header-actions">
          {plan !== "basic" && (
            <span className="design-header-severity">
              <SeverityPill severity={severity} />
            </span>
          )}
          <button
            type="button"
            onClick={() => onNavigate("plans")}
            className="design-plan-button"
            aria-label={`Plano ${PLANS.find((item) => item.id === plan)?.name}. Ver planos`}
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{PLANS.find((item) => item.id === plan)?.name}</span>
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="design-bell"
            aria-label={`Abrir notificações (${unreadCount} não lidas)`}
            aria-haspopup="dialog"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="design-notification-count" aria-hidden="true">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
