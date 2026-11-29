import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Plus,
} from 'lucide-react';
import { getDailyExpertTip } from '../engine/expertTips';
import { EVENT_TYPE_LABELS } from '../engine/weatherEngine';
import type { ExpertTip } from '../engine/expertTips';

interface ExpertTipCardProps {
  onAddTipToChecklist?: (tip: ExpertTip) => boolean;
}

export const ExpertTipCard: React.FC<ExpertTipCardProps> = ({ onAddTipToChecklist }) => {
  const [dayOffset, setDayOffset] = useState(0);
  const [addedTipIds, setAddedTipIds] = useState<Record<string, boolean>>({});
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const today = useMemo(() => new Date(), []);
  const { tip, index, total, formattedDate } = useMemo(
    () => getDailyExpertTip(today, dayOffset),
    [today, dayOffset],
  );

  const isAdded = Boolean(addedTipIds[tip.id]);

  const handleStep = (delta: number) => {
    setDayOffset((prev) => prev + delta);
    setStatusNotice(null);
  };

  const handleAddChecklist = () => {
    if (!onAddTipToChecklist) return;
    const created = onAddTipToChecklist(tip);
    setAddedTipIds((prev) => ({ ...prev, [tip.id]: true }));
    setStatusNotice(
      created
        ? 'Sugestão adicionada ao seu checklist preventivo.'
        : 'Esta sugestão já está registrada no seu checklist.',
    );
  };

  return (
    <section
      aria-label="Dica do Especialista"
      className="rounded-lg border border-white/12 bg-[#081221]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="shrink-0 w-9 h-9 rounded-md border border-sky-400/25 bg-sky-500/12 text-sky-300 flex items-center justify-center mt-0.5">
            <Lightbulb className="w-4 h-4" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-semibold uppercase tracking-wider text-sky-300">
                Dica do Especialista
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="font-medium text-slate-300">{tip.category}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-slate-400 font-mono-tabular">
                <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                {dayOffset === 0 ? `Hoje, ${formattedDate}` : formattedDate}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 font-mono-tabular">
                {index + 1}/{total}
              </span>
            </div>

            <h2 className="mt-1.5 text-base font-bold text-white leading-snug">
              {tip.title}
            </h2>
            <p className="mt-1 text-sm text-slate-300 leading-relaxed max-w-3xl">
              {tip.suggestion}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Foco preventivo:{' '}
              <span className="text-slate-200 font-medium">
                {EVENT_TYPE_LABELS[tip.eventType]}
              </span>{' '}
              — {tip.actionHint}.
            </p>

            {statusNotice && (
              <p className="mt-2 text-xs font-medium text-emerald-300">
                {statusNotice}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 lg:self-center">
          {onAddTipToChecklist && (
            <button
              type="button"
              onClick={handleAddChecklist}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isAdded
                  ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                  : 'border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200'
              }`}
            >
              {isAdded ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isAdded ? 'No checklist' : 'Salvar no checklist'}
            </button>
          )}

          <div
            className="inline-flex items-center rounded-lg border border-white/12 bg-white/5 p-0.5"
            role="group"
            aria-label="Navegar entre dicas diárias"
          >
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Dica anterior"
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            {dayOffset !== 0 && (
              <button
                type="button"
                onClick={() => {
                  setDayOffset(0);
                  setStatusNotice(null);
                }}
                className="px-2 py-1 text-xs font-semibold text-sky-300 hover:text-white transition-colors cursor-pointer"
              >
                Hoje
              </button>
            )}
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Próxima dica"
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
