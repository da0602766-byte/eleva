import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Edit3,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { buildAssetCategoryBreakdown } from '../engine/climateAnalytics';
import {
  ASSET_CATEGORY_LABELS,
  HAZARD_TAG_LABELS,
  PROTECTION_STATUS_LABELS,
  createId,
  formatBrlFromCents,
  formatCentsForInput,
  parseBrlToCents,
} from '../engine/weatherEngine';
import type {
  AlertSeverity,
  AssetCategory,
  CompanyAsset,
  HazardTag,
  PortfolioExposureSummary,
  ProtectionStatus,
} from '../types/climate';

interface AssetsViewProps {
  exposure: PortfolioExposureSummary;
  severity: AlertSeverity;
  onAddAsset: (asset: CompanyAsset) => void;
  onUpdateAsset: (asset: CompanyAsset) => void;
  onDeleteAsset: (assetId: string) => void;
  onExportCsv: () => void;
}

const CATEGORIES: AssetCategory[] = [
  'equipamento',
  'estoque',
  'veiculo',
  'estrutura',
  'ti',
  'mobiliario',
  'documento',
];

const HAZARD_TAGS: HazardTag[] = ['alagamento', 'vento', 'granizo', 'energia'];

interface AssetDraft {
  name: string;
  category: AssetCategory;
  location: string;
  quantity: string;
  unitValueText: string;
  valueUnknown: boolean;
  vulnerableHeightCm: string;
  riskTags: HazardTag[];
  protectionStatus: ProtectionStatus;
  owner: string;
  notes: string;
}

function createEmptyDraft(): AssetDraft {
  return {
    name: '',
    category: 'equipamento',
    location: '',
    quantity: '1',
    unitValueText: '',
    valueUnknown: false,
    vulnerableHeightCm: '30',
    riskTags: ['alagamento'],
    protectionStatus: 'monitorar',
    owner: '',
    notes: '',
  };
}

export const AssetsView: React.FC<AssetsViewProps> = ({
  exposure,
  severity,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
  onExportCsv,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<AssetCategory | 'all'>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | 'at_risk' | 'protected'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AssetDraft>(createEmptyDraft);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const categoryBreakdown = useMemo(
    () => buildAssetCategoryBreakdown(exposure),
    [exposure],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exposure.items.filter(({ asset, atRisk }) => {
      if (categoryFilter !== 'all' && asset.category !== categoryFilter) return false;
      if (riskFilter === 'at_risk' && !atRisk) return false;
      if (riskFilter === 'protected' && atRisk) return false;
      if (q) {
        const hay = `${asset.name} ${asset.location} ${asset.owner} ${asset.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exposure.items, search, categoryFilter, riskFilter]);

  const openCreateForm = () => {
    setEditingId(null);
    setDraft(createEmptyDraft());
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (asset: CompanyAsset) => {
    setEditingId(asset.id);
    setDraft({
      name: asset.name,
      category: asset.category,
      location: asset.location,
      quantity: String(asset.quantity),
      unitValueText: formatCentsForInput(asset.unitValueCents),
      valueUnknown: asset.unitValueCents === null,
      vulnerableHeightCm: String(asset.vulnerableHeightCm),
      riskTags: [...asset.riskTags],
      protectionStatus: asset.protectionStatus,
      owner: asset.owner,
      notes: asset.notes,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleDuplicate = (asset: CompanyAsset) => {
    const copy: CompanyAsset = {
      ...asset,
      id: createId('ast'),
      name: `${asset.name} (Cópia)`,
      updatedAt: new Date().toISOString(),
    };
    onAddAsset(copy);
    setFeedbackMsg(`Bem "${asset.name}" duplicado com sucesso.`);
  };

  const toggleHazardTag = (tag: HazardTag) => {
    setDraft((prev) => {
      const exists = prev.riskTags.includes(tag);
      return {
        ...prev,
        riskTags: exists ? prev.riskTags.filter((t) => t !== tag) : [...prev.riskTags, tag],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setFormError('Informe o nome do bem ou ativo corporativo.');
      return;
    }

    const qty = Number(draft.quantity);
    if (!Number.isSafeInteger(qty) || qty < 1) {
      setFormError('A quantidade deve ser um número inteiro maior ou igual a 1.');
      return;
    }

    const heightCm = Number(draft.vulnerableHeightCm);
    if (!Number.isFinite(heightCm) || heightCm < 0 || heightCm > 2000) {
      setFormError('Informe uma altura vulnerável válida entre 0 e 2000 cm.');
      return;
    }

    let unitValueCents: number | null = null;
    if (!draft.valueUnknown && draft.unitValueText.trim() !== '') {
      const parsed = parseBrlToCents(draft.unitValueText);
      if (parsed === null) {
        setFormError('Valor unitário inválido. Exemplo válido: 12.500,00');
        return;
      }
      unitValueCents = parsed;
    }
    if (unitValueCents !== null && !Number.isSafeInteger(unitValueCents * qty)) {
      setFormError('O valor total do bem é grande demais para ser registrado com precisão.');
      return;
    }

    const payload: CompanyAsset = {
      id: editingId ?? createId('ast'),
      name: draft.name.trim(),
      category: draft.category,
      location: draft.location.trim() || 'Unidade principal',
      quantity: qty,
      unitValueCents,
      vulnerableHeightCm: Math.round(heightCm),
      riskTags: draft.riskTags,
      protectionStatus: draft.protectionStatus,
      owner: draft.owner.trim() || 'Gestão Patrimonial',
      notes: draft.notes.trim(),
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      onUpdateAsset(payload);
      setFeedbackMsg(`Bem "${payload.name}" atualizado com sucesso.`);
    } else {
      onAddAsset(payload);
      setFeedbackMsg(`Bem "${payload.name}" cadastrado no inventário.`);
    }

    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & KPI Summary */}
      <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 sm:p-6 shadow-[0_12px_32px_rgba(3,9,20,0.42)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Inventário corporativo · Exposição no cenário
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white">
              Gestão de Bens e Ativos
            </h1>
            <p className="mt-1 text-sm text-slate-300 max-w-2xl">
              Cadastre, edite e acompanhe equipamentos, estoque, frota e estrutura física com cálculo automático de exposição ao clima atual.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 text-slate-100 text-sm font-medium transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-300" aria-hidden="true" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Cadastrar bem
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-white/10">
          <div className="col-span-2 sm:col-span-1 min-w-0 overflow-hidden rounded-lg bg-white/5 border border-white/8 p-3.5">
            <span className="text-xs text-slate-400 block">Patrimônio monitorado</span>
            <p className="mt-1 text-base sm:text-lg xl:text-xl font-bold text-white font-mono-tabular tracking-tight leading-tight break-words">
              {formatBrlFromCents(exposure.totalKnownValueCents)}
            </p>
          </div>
          <div
            className={`col-span-2 sm:col-span-1 min-w-0 overflow-hidden rounded-lg p-3.5 border transition-all ${
              exposure.atRiskValueCents > 0
                ? severity === 'critical'
                  ? 'bg-rose-950/35 border-rose-400/55 eleva-cat-glow-critical'
                  : 'bg-amber-950/30 border-amber-400/55 eleva-cat-glow-attention'
                : 'bg-white/5 border-white/8'
            }`}
          >
            <span className="text-xs text-slate-400 block">Valor em risco atual</span>
            <p
              className={`mt-1 text-base sm:text-lg xl:text-xl font-bold font-mono-tabular tracking-tight leading-tight break-words ${
                exposure.atRiskValueCents > 0
                  ? severity === 'critical'
                    ? 'text-rose-300'
                    : 'text-amber-300'
                  : 'text-emerald-300'
              }`}
            >
              {formatBrlFromCents(exposure.atRiskValueCents)}
            </p>
          </div>
          <div className="min-w-0 overflow-hidden rounded-lg bg-white/5 border border-white/8 p-3.5">
            <span className="text-xs text-slate-400 block">Expostos / protegidos</span>
            <p className="mt-1 text-base sm:text-lg xl:text-xl font-bold text-white font-mono-tabular leading-tight">
              <span className={exposure.atRiskCount > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                {exposure.atRiskCount}
              </span>
              <span className="text-slate-500 mx-1">/</span>
              <span className="text-emerald-300">{exposure.protectedCount}</span>
            </p>
          </div>
          <div className="min-w-0 overflow-hidden rounded-lg bg-white/5 border border-white/8 p-3.5">
            <span className="text-xs text-slate-400 block">Registros / unidades</span>
            <p className="mt-1 text-base sm:text-lg xl:text-xl font-bold text-white font-mono-tabular leading-tight">
              {exposure.totalCount}{' '}
              <span className="text-xs font-normal text-slate-400 whitespace-nowrap">
                ({exposure.totalUnits} un.)
              </span>
            </p>
          </div>
        </div>

        {/* Luminous Category Attention Cards (Veículos, Estoque, Equipamentos, Estrutura, TI) */}
        {categoryBreakdown.length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Categorias monitoradas
              </h2>
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="text-xs text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  Mostrar todas
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {categoryBreakdown.map((cat) => {
                const isExposed = cat.atRiskCount > 0;
                const isCatCritical = isExposed && severity === 'critical';
                const isSelected = categoryFilter === cat.category;
                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() =>
                      setCategoryFilter((prev) =>
                        prev === cat.category ? 'all' : cat.category,
                      )
                    }
                    className={`relative text-left rounded-lg border p-3 overflow-hidden transition-all cursor-pointer min-w-0 ${
                      isCatCritical
                        ? 'border-rose-400/65 bg-rose-950/35 eleva-cat-glow-critical'
                        : isExposed
                          ? 'border-amber-400/65 bg-amber-950/30 eleva-cat-glow-attention'
                          : isSelected
                            ? 'border-sky-400/60 bg-sky-500/15'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                    } ${isSelected ? 'ring-1 ring-white/50' : ''}`}
                  >
                    {isExposed && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 top-0 h-0.5 ${
                          isCatCritical ? 'bg-rose-400' : 'bg-amber-400'
                        }`}
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        {isExposed && (
                          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                            <span
                              className={`eleva-beacon-ring absolute inset-0 rounded-full ${
                                isCatCritical ? 'bg-rose-400' : 'bg-amber-300'
                              }`}
                            />
                            <span
                              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                                isCatCritical
                                  ? 'bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.95)]'
                                  : 'bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.95)]'
                              }`}
                            />
                          </span>
                        )}
                        <span className="text-xs font-bold text-white truncate">{cat.label}</span>
                      </span>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          isCatCritical
                            ? 'text-rose-300'
                            : isExposed
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {isExposed ? `${cat.atRiskCount} em risco` : 'Seguro'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold font-mono-tabular text-white tracking-tight truncate">
                      {formatBrlFromCents(cat.totalValueCents)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {cat.totalCount} {cat.totalCount === 1 ? 'registro' : 'registros'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {feedbackMsg && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-sky-400/30 bg-sky-500/12 px-3.5 py-2 text-xs text-sky-100">
            <span>{feedbackMsg}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-sky-300 hover:text-white cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Create / Edit Asset Form */}
      {formOpen && (
        <section className="rounded-xl border border-sky-400/35 bg-[#0a182d]/95 p-5 shadow-[0_14px_36px_rgba(3,9,20,0.5)]">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h2 className="text-base font-bold text-white">
              {editingId ? 'Editar bem corporativo' : 'Cadastrar novo bem corporativo'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Fechar formulário de bem"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {formError && (
              <p className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="block lg:col-span-2">
                <span className="text-xs font-semibold text-slate-200">Nome do bem ou ativo *</span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Ex.: Compressor industrial, Estoque de insumos, Frota..."
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Categoria</span>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft({ ...draft, category: e.target.value as AssetCategory })
                  }
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {ASSET_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Localização na unidade</span>
                <input
                  type="text"
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  placeholder="Ex.: Galpão A · Piso Térreo"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Quantidade</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={draft.quantity}
                  onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Valor unitário (R$)</span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.valueUnknown}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          valueUnknown: e.target.checked,
                          unitValueText: e.target.checked ? '' : draft.unitValueText,
                        })
                      }
                      className="accent-sky-400"
                    />
                    Não informado
                  </label>
                </div>
                <input
                  type="text"
                  disabled={draft.valueUnknown}
                  value={draft.unitValueText}
                  onChange={(e) => setDraft({ ...draft, unitValueText: e.target.value })}
                  placeholder="Ex.: 15.000,00"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular placeholder:text-slate-500 disabled:opacity-45 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">
                  Altura vulnerável acima do piso (cm)
                </span>
                <input
                  type="number"
                  min={0}
                  max={2000}
                  step={1}
                  value={draft.vulnerableHeightCm}
                  onChange={(e) => setDraft({ ...draft, vulnerableHeightCm: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Status de proteção</span>
                <select
                  value={draft.protectionStatus}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      protectionStatus: e.target.value as ProtectionStatus,
                    })
                  }
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="protegido">Protegido</option>
                  <option value="monitorar">Monitorar</option>
                  <option value="vulneravel">Vulnerável</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Setor / responsável</span>
                <input
                  type="text"
                  value={draft.owner}
                  onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
                  placeholder="Ex.: Logística, TI, Frota"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>

              <div className="md:col-span-2 lg:col-span-3">
                <span className="text-xs font-semibold text-slate-200">
                  Exposição a riscos climáticos
                </span>
                <div className="mt-2 flex flex-wrap gap-3">
                  {HAZARD_TAGS.map((tag) => {
                    const checked = draft.riskTags.includes(tag);
                    return (
                      <label
                        key={tag}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                            : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleHazardTag(tag)}
                          className="accent-sky-400"
                        />
                        {HAZARD_TAG_LABELS[tag]}
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="block md:col-span-2 lg:col-span-3">
                <span className="text-xs font-semibold text-slate-200">Observações e medidas</span>
                <textarea
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Medidas preventivas planejadas para condições seguras"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                }}
                className="px-4 py-2 rounded-lg border border-white/15 bg-white/6 hover:bg-white/12 text-sm font-medium text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold cursor-pointer"
              >
                {editingId ? 'Salvar bem' : 'Cadastrar bem'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search, Filter & Asset List */}
      <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
        <div className="flex flex-col md:flex-row gap-3 pb-4 border-b border-white/10">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, local ou responsável..."
              aria-label="Buscar bens"
              className="w-full rounded-lg border border-white/15 bg-[#060f1d] pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as AssetCategory | 'all')}
            aria-label="Filtrar por categoria"
            className="rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
          >
            <option value="all">Todas as categorias</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {ASSET_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'all' | 'at_risk' | 'protected')}
            aria-label="Filtrar por situação de risco"
            className="rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
          >
            <option value="all">Todas as situações</option>
            <option value="at_risk">Em risco no clima atual</option>
            <option value="protected">Protegidos no clima atual</option>
          </select>
        </div>

        <div className="mt-4 space-y-3">
          {filteredItems.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-white/4 p-8 text-center">
              <Package className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-white">
                Nenhum bem encontrado
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Ajuste os filtros de busca ou clique em "Cadastrar bem" para registrar um novo ativo.
              </p>
            </div>
          ) : (
            filteredItems.map(({ asset, totalValueCents, atRisk, riskReasons }) => {
              const isItemCritical = atRisk && severity === 'critical';
              return (
              <article
                key={asset.id}
                className={`rounded-lg border p-4 transition-all ${
                  isItemCritical
                    ? 'border-rose-400/60 bg-rose-950/30 eleva-cat-glow-critical'
                    : atRisk
                      ? 'border-amber-400/60 bg-amber-950/25 eleva-cat-glow-attention'
                      : 'border-white/10 bg-white/5 hover:bg-white/7'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300 uppercase">
                        {atRisk && (
                          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                            <span
                              className={`eleva-beacon-ring absolute inset-0 rounded-full ${
                                isItemCritical ? 'bg-rose-400' : 'bg-amber-300'
                              }`}
                            />
                            <span
                              className={`relative inline-flex h-2 w-2 rounded-full ${
                                isItemCritical ? 'bg-rose-400' : 'bg-amber-300'
                              }`}
                            />
                          </span>
                        )}
                        {ASSET_CATEGORY_LABELS[asset.category]}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">{asset.location}</span>
                      <span className="text-slate-600">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isItemCritical
                            ? 'text-rose-300'
                            : atRisk
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {atRisk ? (
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {atRisk ? 'Em risco agora' : 'Protegido no cenário atual'}
                      </span>
                    </div>

                    <h3 className="mt-1 text-base font-bold text-white">{asset.name}</h3>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 font-mono-tabular">
                      <span>Qtd.: {asset.quantity}</span>
                      <span>
                        Total:{' '}
                        {totalValueCents !== null
                          ? formatBrlFromCents(totalValueCents)
                          : 'Não informado'}
                      </span>
                      <span>Altura vulnerável: {asset.vulnerableHeightCm} cm</span>
                      <span className="font-sans text-slate-400">
                        Status: {PROTECTION_STATUS_LABELS[asset.protectionStatus]} · Resp.: {asset.owner}
                      </span>
                    </div>

                    {asset.riskTags.length > 0 && (
                      <p className="mt-1.5 text-xs text-slate-400">
                        Riscos monitorados:{' '}
                        <span className="text-slate-200">
                          {asset.riskTags.map((t) => HAZARD_TAG_LABELS[t]).join(' · ')}
                        </span>
                      </p>
                    )}

                    {riskReasons.length > 0 && (
                      <div className="mt-2 rounded-md border border-rose-400/25 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                        {riskReasons.join(' · ')}
                      </div>
                    )}

                    {asset.notes && (
                      <p className="mt-2 text-xs text-slate-400 leading-relaxed">{asset.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(asset)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/12 bg-white/6 hover:bg-white/14 text-xs font-medium text-slate-100 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(asset)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/12 bg-white/6 hover:bg-white/14 text-xs font-medium text-slate-200 cursor-pointer"
                      aria-label={`Duplicar ${asset.name}`}
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Duplicar
                    </button>

                    {confirmDeleteId === asset.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteAsset(asset.id);
                            setConfirmDeleteId(null);
                            setFeedbackMsg(`Bem "${asset.name}" removido do inventário.`);
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-md bg-white/10 text-slate-200 text-xs cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(asset.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/12 bg-white/6 hover:bg-rose-500/20 text-xs font-medium text-slate-300 hover:text-rose-200 cursor-pointer"
                        aria-label={`Excluir ${asset.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
