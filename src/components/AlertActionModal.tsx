import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  X,
} from 'lucide-react';
import { buildImmediateActionSteps } from '../engine/climateAnalytics';
import { useDialogFocus } from './useDialogFocus';
import {
  EVENT_TYPE_LABELS,
  HAIL_LABELS,
  SEVERITY_LABELS,
  formatBrlFromCents,
} from '../engine/weatherEngine';
import type {
  ChecklistTask,
  ClimateAlert,
  CompanyProfile,
  NavSection,
  PortfolioExposureSummary,
  WeatherConditions,
  WeatherEvaluation,
} from '../types/climate';

export interface AlertActionModalProps {
  open: boolean;
  company: CompanyProfile;
  weather: WeatherConditions;
  evaluation: WeatherEvaluation;
  exposure: PortfolioExposureSummary;
  alerts: ClimateAlert[];
  checklist: ChecklistTask[];
  triggerTitle?: string;
  onClose: () => void;
  onToggleTaskDone: (taskId: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const AlertActionModal: React.FC<AlertActionModalProps> = ({
  open,
  company,
  weather,
  evaluation,
  exposure,
  alerts,
  checklist,
  triggerTitle,
  onClose,
  onToggleTaskDone,
  onNavigate,
}) => {
  const [localDoneIds, setLocalDoneIds] = useState<Record<string, boolean>>({});
  const prefersReducedMotion = useReducedMotion();

  const dialogRef = useDialogFocus(open, onClose);

  const steps = useMemo(
    () => buildImmediateActionSteps(evaluation, checklist, exposure),
    [evaluation, checklist, exposure],
  );

  const isCritical = evaluation.severity === 'critical' || alerts.some((a) => a.severity === 'critical');

  const resolvedSteps = steps.map((step) => ({
    ...step,
    completed: step.taskId ? step.done : Boolean(localDoneIds[step.id]),
  }));

  const completedCount = resolvedSteps.filter((s) => s.completed).length;
  const totalCount = resolvedSteps.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleStepToggle = (stepId: string, taskId: string | null) => {
    if (taskId) {
      onToggleTaskDone(taskId);
    } else {
      setLocalDoneIds((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
    }
  };

  const handleCompleteAllRemaining = () => {
    for (const step of resolvedSteps) {
      if (!step.completed) {
        if (step.taskId) {
          onToggleTaskDone(step.taskId);
        } else {
          setLocalDoneIds((prev) => ({ ...prev, [step.id]: true }));
        }
      }
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="alert-action-overlay"
          ref={dialogRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.14 : 0.24, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-6 bg-[#02060f]/80 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="alert-action-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key={`${evaluation.severity}-${evaluation.primaryEvent}`}
            data-testid="alert-action-modal"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: '36vh', scale: 0.96 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 72, scale: 0.97, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.16 }
                : {
                    type: 'spring',
                    stiffness: 255,
                    damping: 26,
                    mass: 0.95,
                  }
            }
            className={`relative w-full max-w-2xl max-h-[88dvh] sm:max-h-[90vh] overflow-hidden rounded-lg border flex flex-col bg-[#080f1d] will-change-transform ${
              isCritical
                ? 'border-rose-400/70 eleva-glow-critical'
                : 'border-amber-400/65 eleva-glow-attention'
            }`}
          >
        {/* Top Luminous Warning Light Bar with Sweeping Illumination */}
        <div
          aria-hidden="true"
          className={`relative h-1.5 w-full shrink-0 overflow-hidden ${
            isCritical ? 'bg-rose-600/80' : 'bg-amber-500/80'
          }`}
        >
          <div
            className={`eleva-light-sweep absolute inset-y-0 w-1/2 ${
              isCritical
                ? 'bg-gradient-to-r from-transparent via-rose-200 to-transparent'
                : 'bg-gradient-to-r from-transparent via-amber-100 to-transparent'
            }`}
          />
        </div>

        {/* Compact Fixed Emergency Header (leaves generous vertical space for checklist on mobile) */}
        <div
          className={`relative shrink-0 px-4 sm:px-6 py-3 sm:pt-4 sm:pb-3.5 border-b ${
            isCritical
              ? 'border-rose-500/30 bg-gradient-to-r from-rose-950/85 via-[#1b0a12] to-[#0a1222]'
              : 'border-amber-500/30 bg-gradient-to-r from-amber-950/75 via-[#1a1309] to-[#0a1222]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
              {/* Emitting Light Beacon Lamp */}
              <div className="relative shrink-0 mt-0.5 flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11">
                <span
                  aria-hidden="true"
                  className={`eleva-beacon-ring absolute inset-0 rounded-full ${
                    isCritical ? 'bg-rose-500/45' : 'bg-amber-400/45'
                  }`}
                />
                <div
                  className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center border ${
                    isCritical
                      ? 'bg-rose-500 text-white border-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.9)]'
                      : 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.85)]'
                  }`}
                >
                  {isCritical ? (
                    <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold tracking-wide">
                  <span className={isCritical ? 'text-rose-300' : 'text-amber-300'}>
                    Cenário {SEVERITY_LABELS[evaluation.severity]}
                  </span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-slate-300">
                    {EVENT_TYPE_LABELS[evaluation.primaryEvent]}
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline text-slate-500">
                    ·
                  </span>
                  <span className="hidden sm:inline text-slate-400">{company.unitName}</span>
                </div>
                <h2
                  id="alert-action-modal-title"
                  className="mt-0.5 text-base sm:text-xl font-bold text-white tracking-tight leading-snug"
                >
                  {triggerTitle || evaluation.headline}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              data-dialog-initial-focus
              aria-label="Fechar plano de ação do alerta"
              className="shrink-0 p-1.5 sm:p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content: Impact Context + Step-by-Step Entrepreneur Checklist */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
          {/* Compact Summary & Flat Impact Strip (scrolls smoothly with checklist on phones) */}
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {evaluation.summary}
          </p>
          <p className="mt-2 text-xs sm:text-sm text-amber-200">
            Planejamento simulado. Em uma emergência real, siga as autoridades e deixe os bens onde estão.
            Defesa Civil 199 · Bombeiros 193.
          </p>

          <div className="mt-3 pb-3.5 border-b border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2.5 text-xs">
            <div className="min-w-0">
              <span className="text-slate-400 block text-[11px]">Nível do rio</span>
              <span className="mt-0.5 block text-xs sm:text-sm font-bold text-white font-mono-tabular">
                {weather.riverLevelM.toFixed(1)} m
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-slate-400 block text-[11px]">Vento / Chuva</span>
              <span className="mt-0.5 block text-xs sm:text-sm font-bold text-white font-mono-tabular">
                {Math.round(weather.windKmh)} km/h · {Math.round(weather.rainMmH)} mm/h
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-slate-400 block text-[11px]">Granizo / Raios</span>
              <span className="mt-0.5 block text-xs sm:text-sm font-bold text-white leading-snug">
                {HAIL_LABELS[weather.hailIntensity]}
              </span>
              {weather.lightningActive && (
                <span className="block text-[11px] font-medium text-amber-300">
                  Raios ativos
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-slate-400 block text-[11px]">Patrimônio em risco</span>
              <span
                className={`mt-0.5 block text-xs sm:text-sm font-bold font-mono-tabular leading-snug break-words ${
                  exposure.atRiskCount > 0 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {formatBrlFromCents(exposure.atRiskValueCents)}
              </span>
              <span className="block text-[11px] text-slate-400">
                {exposure.atRiskCount} {exposure.atRiskCount === 1 ? 'bem exposto' : 'bens expostos'}
              </span>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div>
              <h3 className="text-sm font-bold text-white">
                Próximas etapas para proteção do empreendimento
              </h3>
              <p className="text-xs text-slate-400">
                Marque cada medida conforme for executada. O progresso sincroniza com seus checklists.
              </p>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-slate-200">
              {completedCount}/{totalCount} concluídas ({progressPct}%)
            </span>
          </div>

          {/* Crisp Progress Hairline */}
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden mb-3">
            <div
              className={`h-full transition-all duration-300 ${
                progressPct === 100
                  ? 'bg-emerald-400'
                  : isCritical
                    ? 'bg-rose-400'
                    : 'bg-amber-400'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <ol className="divide-y divide-white/10 border-y border-white/10">
            {resolvedSteps.map((step, index) => (
              <motion.li
                key={step.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.01 }
                    : { duration: 0.26, delay: 0.09 + index * 0.04, ease: [0.22, 1, 0.36, 1] }
                }
                className="py-1.5 first:pt-1 last:pb-1"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={step.completed}
                  aria-label={`Etapa ${step.stepNumber}: ${step.title}`}
                  onClick={() => handleStepToggle(step.id, step.taskId)}
                  className="w-full text-left py-2 px-1 -mx-1 rounded-md flex items-start gap-3 cursor-pointer group hover:bg-white/[0.03] transition-colors"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 shrink-0 w-5 h-5 rounded flex items-center justify-center border transition-colors ${
                      step.completed
                        ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                        : isCritical
                          ? 'border-rose-400/60 bg-rose-500/10 text-transparent group-hover:border-rose-300'
                          : 'border-amber-400/60 bg-amber-500/10 text-transparent group-hover:border-amber-300'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>

                  <span className="min-w-0 flex-1 block">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                      <span
                        className={`text-xs sm:text-sm font-semibold leading-snug transition-colors ${
                          step.completed ? 'line-through text-slate-400' : 'text-white'
                        }`}
                      >
                        <span className="font-mono-tabular text-[11px] sm:text-xs text-slate-400 mr-1.5">
                          {step.stepNumber}.
                        </span>
                        {step.title}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0 whitespace-nowrap">
                        {step.owner}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-slate-300 leading-relaxed">
                      {step.guidance}
                    </span>
                  </span>
                </button>
              </motion.li>
            ))}
          </ol>

          {progressPct === 100 && (
            <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Todas as etapas deste plano foram concluídas.
            </div>
          )}
        </div>

        {/* Compact Fixed Footer Controls */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 sm:py-3.5 border-t border-white/10 bg-[#060c18] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {completedCount < totalCount && (
              <button
                type="button"
                onClick={handleCompleteAllRemaining}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-md border border-emerald-400/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Concluir todas
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('checklists');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-md border border-white/12 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Abrir checklists</span>
              <span className="sm:hidden">Checklists</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isCritical
                ? 'bg-rose-500 hover:bg-rose-400 text-white'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            Voltar ao painel
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
