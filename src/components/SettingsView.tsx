import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AlertThresholds, CompanyProfile } from '../types/climate';

interface SettingsViewProps {
  company: CompanyProfile;
  thresholds: AlertThresholds;
  onSaveCompany: (next: CompanyProfile) => void;
  onSaveThresholds: (next: AlertThresholds) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJsonFile: (fileText: string) => void;
  onResetExecutiveDemo: () => void;
  onClearAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  company,
  thresholds,
  onSaveCompany,
  onSaveThresholds,
  onExportJson,
  onExportCsv,
  onImportJsonFile,
  onResetExecutiveDemo,
  onClearAllData,
}) => {
  const [companyDraft, setCompanyDraft] = useState<CompanyProfile>(company);
  const [thresholdDraft, setThresholdDraft] = useState<AlertThresholds>(thresholds);
  const [companySavedMsg, setCompanySavedMsg] = useState<string | null>(null);
  const [thresholdMsg, setThresholdMsg] = useState<string | null>(null);
  const [thresholdError, setThresholdError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCompanyDraft(company);
  }, [company]);

  useEffect(() => {
    setThresholdDraft(thresholds);
  }, [thresholds]);

  const handleCompanySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: CompanyProfile = {
      ...companyDraft,
      name: companyDraft.name.trim() || 'Minha Empresa',
      unitName: companyDraft.unitName.trim() || 'Unidade Principal',
      segment: companyDraft.segment.trim() || 'Operações',
      city: companyDraft.city.trim() || 'Cidade',
      state: companyDraft.state.trim().toUpperCase().slice(0, 2) || 'BR',
      contingencyLead: companyDraft.contingencyLead.trim() || 'Responsável',
      floorElevationM: Number.isFinite(companyDraft.floorElevationM)
        ? Math.max(0.2, Math.min(12, companyDraft.floorElevationM))
        : 3.6,
    };
    onSaveCompany(cleaned);
    setCompanySavedMsg('Perfil da empresa atualizado.');
  };

  const handleThresholdsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdError(null);

    if (thresholdDraft.riverAttentionM >= thresholdDraft.riverCriticalM) {
      setThresholdError('O nível de atenção do rio deve ser menor que o nível crítico.');
      return;
    }
    if (thresholdDraft.windAttentionKmh >= thresholdDraft.windCriticalKmh) {
      setThresholdError('A velocidade de atenção do vento deve ser menor que a crítica.');
      return;
    }
    if (thresholdDraft.rainAttentionMmH >= thresholdDraft.rainCriticalMmH) {
      setThresholdError('O volume de atenção de chuva deve ser menor que o crítico.');
      return;
    }

    onSaveThresholds({ ...thresholdDraft });
    setThresholdMsg('Parâmetros de alerta salvos e aplicados à simulação.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setFileError(null);
    if (file.size > 5 * 1024 * 1024) {
      setFileError('O backup excede 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJsonFile(reader.result);
      }
    };
    reader.onerror = () => setFileError('Não foi possível ler o arquivo selecionado.');
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 sm:p-6 shadow-[0_12px_32px_rgba(3,9,20,0.42)]">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
          Edição Universal · Sem Código
        </p>
        <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white">
          Configurações e Parâmetros de Alerta
        </h1>
        <p className="mt-1 text-sm text-slate-300 max-w-2xl">
          Personalize os dados da empresa, calibre os limites de atenção e estado crítico do rio, vento, chuva e granizo, e gerencie backups em JSON ou CSV.
        </p>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Company Profile Editor */}
        <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
          <div className="flex items-center gap-2 pb-3 border-b border-white/10">
            <Building2 className="w-5 h-5 text-sky-300" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">Perfil da Empresa e Unidade</h2>
          </div>

          <form onSubmit={handleCompanySubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-200">Nome da empresa</span>
                <input
                  type="text"
                  value={companyDraft.name}
                  onChange={(e) => {
                    setCompanyDraft({ ...companyDraft, name: e.target.value });
                    setCompanySavedMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Unidade / filial</span>
                <input
                  type="text"
                  value={companyDraft.unitName}
                  onChange={(e) => {
                    setCompanyDraft({ ...companyDraft, unitName: e.target.value });
                    setCompanySavedMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Segmento</span>
                <input
                  type="text"
                  value={companyDraft.segment}
                  onChange={(e) => {
                    setCompanyDraft({ ...companyDraft, segment: e.target.value });
                    setCompanySavedMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Cidade</span>
                <input
                  type="text"
                  value={companyDraft.city}
                  onChange={(e) => {
                    setCompanyDraft({ ...companyDraft, city: e.target.value });
                    setCompanySavedMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">UF</span>
                <input
                  type="text"
                  maxLength={2}
                  value={companyDraft.state}
                  onChange={(e) => {
                    setCompanyDraft({ ...companyDraft, state: e.target.value.toUpperCase() });
                    setCompanySavedMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white uppercase focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">
                  Responsável de contingência
                </span>
                <input
                  type="text"
                  value={companyDraft.contingencyLead}
                  onChange={(e) => {
                    setCompanyDraft({ ...companyDraft, contingencyLead: e.target.value });
                    setCompanySavedMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">
                  Cota do piso da unidade (m)
                </span>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={12}
                  value={companyDraft.floorElevationM}
                  onChange={(e) => {
                    setCompanyDraft({
                      ...companyDraft,
                      floorElevationM: Number(e.target.value),
                    });
                    setCompanySavedMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>
            </div>

            {companySavedMsg && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {companySavedMsg}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              Salvar dados da empresa
            </button>
          </form>
        </section>

        {/* Alert Thresholds Editor */}
        <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
          <div className="flex items-center gap-2 pb-3 border-b border-white/10">
            <Sliders className="w-5 h-5 text-amber-300" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">Parâmetros e Limites de Alerta</h2>
          </div>

          <form onSubmit={handleThresholdsSubmit} className="mt-4 space-y-4">
            {thresholdError && (
              <p className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {thresholdError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-semibold text-amber-200">Rio — Atenção (m)</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={10}
                  value={thresholdDraft.riverAttentionM}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      riverAttentionM: Number(e.target.value),
                    });
                    setThresholdMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-rose-200">Rio — Crítico (m)</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.6}
                  max={12}
                  value={thresholdDraft.riverCriticalM}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      riverCriticalM: Number(e.target.value),
                    });
                    setThresholdMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-amber-200">Vento — Atenção (km/h)</span>
                <input
                  type="number"
                  step={5}
                  min={15}
                  max={140}
                  value={thresholdDraft.windAttentionKmh}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      windAttentionKmh: Number(e.target.value),
                    });
                    setThresholdMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-rose-200">Vento — Crítico (km/h)</span>
                <input
                  type="number"
                  step={5}
                  min={20}
                  max={180}
                  value={thresholdDraft.windCriticalKmh}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      windCriticalKmh: Number(e.target.value),
                    });
                    setThresholdMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-amber-200">Chuva — Atenção (mm/h)</span>
                <input
                  type="number"
                  step={5}
                  min={5}
                  max={150}
                  value={thresholdDraft.rainAttentionMmH}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      rainAttentionMmH: Number(e.target.value),
                    });
                    setThresholdMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-rose-200">Chuva — Crítico (mm/h)</span>
                <input
                  type="number"
                  step={5}
                  min={10}
                  max={200}
                  value={thresholdDraft.rainCriticalMmH}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      rainCriticalMmH: Number(e.target.value),
                    });
                    setThresholdMsg(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white font-mono-tabular focus:border-sky-400 focus:outline-none"
                />
              </label>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={thresholdDraft.hailTriggersCritical}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      hailTriggersCritical: e.target.checked,
                    });
                    setThresholdMsg(null);
                  }}
                  className="w-4 h-4 accent-sky-400"
                />
                Qualquer ocorrência de granizo aciona estado crítico imediatamente
              </label>
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={thresholdDraft.autoNotifyOnSeverityChange}
                  onChange={(e) => {
                    setThresholdDraft({
                      ...thresholdDraft,
                      autoNotifyOnSeverityChange: e.target.checked,
                    });
                    setThresholdMsg(null);
                  }}
                  className="w-4 h-4 accent-sky-400"
                />
                Gerar notificação automática quando o nível de alerta mudar
              </label>
            </div>

            {thresholdMsg && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {thresholdMsg}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              Aplicar parâmetros de alerta
            </button>
          </form>
        </section>
      </div>

      {/* Data Backup, Portability & Reset */}
      <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
        <h2 className="text-base font-bold text-white">Dados, Backup e Restauração</h2>
        <p className="mt-1 text-xs text-slate-300">
          Todos os cadastros ficam salvos automaticamente no navegador. Exporte cópias de segurança ou restaure o cenário executivo de demonstração.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-4 h-4 text-sky-300" aria-hidden="true" />
            Exportar Backup JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 text-xs font-semibold text-white cursor-pointer"
          >
            <Upload className="w-4 h-4 text-sky-300" aria-hidden="true" />
            Importar Backup JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          {fileError && <p className="text-sm text-rose-200" role="alert">{fileError}</p>}

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            Exportar Bens CSV
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('reset')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-400/30 bg-amber-500/12 hover:bg-amber-500/20 text-xs font-semibold text-amber-200 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Restaurar dados executivos
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('clear')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-rose-400/30 bg-rose-500/12 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            Limpar inventário e tarefas
          </button>
        </div>

        {confirmAction && (
          <div className="mt-4 rounded-lg border border-amber-400/35 bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-100">
              {confirmAction === 'reset'
                ? 'Restaurar os dados executivos padrão substituirá os registros atuais. Deseja continuar?'
                : 'Limpar inventário e checklists removerá todos os bens e tarefas cadastrados. Deseja continuar?'}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'reset') onResetExecutiveDemo();
                  else onClearAllData();
                  setConfirmAction(null);
                }}
                className="px-3 py-1.5 rounded-md bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3 py-1.5 rounded-md bg-white/10 text-slate-200 text-xs cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
