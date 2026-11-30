import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, Check, Radar, ShieldCheck, X } from 'lucide-react';
import { PLANS, type PlanId } from '../engine/plans';

const PLAN_ICONS = { basic: Bell, prevention: ShieldCheck, operations: Radar };
const PRICE_FORMAT = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', maximumFractionDigits: 0, minimumFractionDigits: 0,
});

interface PlansViewProps {
  activePlan: PlanId;
  onChangePlan: (plan: PlanId) => void;
  onOpenSimulation: () => void;
}

export function PlansView({ activePlan, onChangePlan, onOpenSimulation }: PlansViewProps) {
  const [pendingPlan, setPendingPlan] = useState<PlanId | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selection = PLANS.find(({ id }) => id === pendingPlan);
  const active = PLANS.find(({ id }) => id === activePlan)!;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (pendingPlan && dialog && !dialog.open) dialog.showModal();
  }, [pendingPlan]);

  return (
    <div className="eleva-product space-y-5 sm:space-y-7">
      <header className="eleva-product-heading">
        <div>
          <h1>Planos e assinaturas</h1>
          <p>Compare os recursos para acompanhar riscos e organizar a prevenção na sua unidade.</p>
        </div>
        <span className="eleva-pill shrink-0" role="status"><Check className="size-4" aria-hidden="true" /> Plano atual · {active.name}</span>
      </header>

      <div className="eleva-plan-grid">
        {PLANS.map((plan) => {
          const Icon = PLAN_ICONS[plan.id];
          const isActive = plan.id === activePlan;
          return (
            <section className="eleva-plan-card" data-plan={plan.id} key={plan.id} aria-labelledby={`plan-${plan.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="eleva-plan-icon"><Icon className="size-5" aria-hidden="true" /></div>
                {isActive && <span className="eleva-pill eleva-pill-neutral">Ativo na prévia</span>}
              </div>
              <h2 id={`plan-${plan.id}`}>{plan.name}</h2>
              <p className="eleva-plan-description">{plan.description}</p>
              <p className="eleva-price">
                {plan.monthlyPrice ? PRICE_FORMAT.format(plan.monthlyPrice) : 'Grátis'}
                {plan.monthlyPrice > 0 && <span>por mês</span>}
              </p>
              <ul className="eleva-plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}><Check className="size-4 shrink-0" aria-hidden="true" /> {feature}</li>
                ))}
              </ul>
              <button
                type="button"
                className={`eleva-product-button ${plan.id === 'prevention' ? 'eleva-product-button-primary' : ''}`}
                onClick={() => setPendingPlan(plan.id)}
                disabled={isActive}
              >
                {isActive ? 'Plano atual' : plan.id === 'basic' ? 'Voltar ao Básico' : `Testar ${plan.name}`}
                {!isActive && <ArrowRight className="size-4" aria-hidden="true" />}
              </button>
            </section>
          );
        })}
      </div>

      <section className="eleva-surface eleva-plan-note flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-white">Assinaturas em demonstração</h2>
          <p className="mt-1 text-sm text-slate-300">Os preços são propostos. A ativação libera os recursos neste navegador, sem cobrança.</p>
        </div>
        <button type="button" className="eleva-product-button" onClick={onOpenSimulation}>
          Abrir simulações <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </section>

      <dialog ref={dialogRef} className="eleva-plan-dialog" aria-labelledby="plan-dialog-heading" onClose={() => setPendingPlan(null)}>
        {selection && (
          <>
            <div className="flex items-start justify-between gap-4">
              <h2 id="plan-dialog-heading" className="text-xl font-bold text-white">Ativar {selection.name} em demonstração</h2>
              <button type="button" className="eleva-icon-button" aria-label="Fechar" onClick={() => dialogRef.current?.close()}>
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {selection.monthlyPrice > 0 && <>Mensalidade proposta de {PRICE_FORMAT.format(selection.monthlyPrice)}. </>}
              O plano será aplicado neste navegador, sem cobrança. Você pode trocar de plano a qualquer momento.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button type="button" className="eleva-product-button" onClick={() => dialogRef.current?.close()}>Cancelar</button>
              <button type="button" className="eleva-product-button eleva-product-button-primary" onClick={() => {
                onChangePlan(selection.id);
                dialogRef.current?.close();
              }}>Ativar demonstração</button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
