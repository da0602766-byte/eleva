import React, { useMemo, useState } from 'react';
import { localDateIso } from '../engine/localDate';
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  EVENT_TYPE_LABELS,
  PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  createId,
} from '../engine/weatherEngine';
import type {
  ChecklistTask,
  CompanyAsset,
  TaskPriority,
  TaskStatus,
  WeatherEventType,
} from '../types/climate';

interface ChecklistsViewProps {
  tasks: ChecklistTask[];
  assets: CompanyAsset[];
  activeWeatherEvent: WeatherEventType;
  onAddTask: (task: ChecklistTask) => void;
  onUpdateTask: (task: ChecklistTask) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTaskDone: (taskId: string) => void;
  onLoadRecommended: (eventType: WeatherEventType | 'all') => number;
}

const EVENT_TYPES: WeatherEventType[] = [
  'enchente',
  'vendaval',
  'chuva_forte',
  'granizo',
  'tempestade',
  'estavel',
];

interface TaskDraft {
  title: string;
  description: string;
  eventType: WeatherEventType;
  priority: TaskPriority;
  status: TaskStatus;
  owner: string;
  dueDate: string;
  assetId: string;
}

function emptyDraft(defaultEvent: WeatherEventType): TaskDraft {
  return {
    title: '',
    description: '',
    eventType: defaultEvent,
    priority: 'high',
    status: 'pending',
    owner: '',
    dueDate: localDateIso(7),
    assetId: '',
  };
}

export const ChecklistsView: React.FC<ChecklistsViewProps> = ({
  tasks,
  assets,
  activeWeatherEvent,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTaskDone,
  onLoadRecommended,
}) => {
  const [eventFilter, setEventFilter] = useState<WeatherEventType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TaskDraft>(() => emptyDraft(activeWeatherEvent));
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const assetMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assets) map.set(a.id, a.name);
    return map;
  }, [assets]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (eventFilter !== 'all' && t.eventType !== eventFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      return true;
    });
  }, [tasks, eventFilter, statusFilter]);

  const totalDone = tasks.filter((t) => t.status === 'done').length;
  const totalPct = tasks.length > 0 ? Math.round((totalDone / tasks.length) * 100) : 0;
  const filteredDone = filteredTasks.filter((t) => t.status === 'done').length;
  const filteredPct =
    filteredTasks.length > 0 ? Math.round((filteredDone / filteredTasks.length) * 100) : 0;

  const openCreateForm = () => {
    setEditingId(null);
    setDraft(emptyDraft(eventFilter === 'all' ? activeWeatherEvent : eventFilter));
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (task: ChecklistTask) => {
    setEditingId(task.id);
    setDraft({
      title: task.title,
      description: task.description,
      eventType: task.eventType,
      priority: task.priority,
      status: task.status,
      owner: task.owner,
      dueDate: task.dueDate,
      assetId: task.assetId || '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setFormError('Informe o título da ação preventiva.');
      return;
    }

    const existing = editingId ? tasks.find((t) => t.id === editingId) : undefined;
    const payload: ChecklistTask = {
      id: editingId ?? createId('chk'),
      title: draft.title.trim(),
      description: draft.description.trim(),
      eventType: draft.eventType,
      priority: draft.priority,
      status: draft.status,
      owner: draft.owner.trim() || 'Equipe operacional',
      dueDate: draft.dueDate,
      assetId: draft.assetId || null,
      recommendedKey: existing?.recommendedKey,
    };

    if (editingId) {
      onUpdateTask(payload);
      setFeedbackMsg('Tarefa preventiva atualizada com sucesso.');
    } else {
      onAddTask(payload);
      setFeedbackMsg('Nova tarefa adicionada ao checklist.');
    }

    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleApplyRecommended = () => {
    const added = onLoadRecommended(eventFilter);
    if (added > 0) {
      setFeedbackMsg(
        `${added} ação(ões) recomendada(s) adicionada(s) para ${
          eventFilter === 'all' ? 'todos os eventos' : EVENT_TYPE_LABELS[eventFilter]
        }.`,
      );
    } else {
      setFeedbackMsg('Todas as ações recomendadas para este filtro já constam no checklist.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Overall Progress */}
      <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 sm:p-6 shadow-[0_12px_32px_rgba(3,9,20,0.42)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Prevenção Corporativa · Evento Atual: {EVENT_TYPE_LABELS[activeWeatherEvent]}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white">
              Checklists de Prevenção para Empresas
            </h1>
            <p className="mt-1 text-sm text-slate-300 max-w-2xl">
              Marque tarefas concluídas, carregue protocolos recomendados por tipo de evento climático e personalize cada etapa da sua operação.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleApplyRecommended}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Carregar ações recomendadas
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Nova tarefa
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium">Progresso geral da empresa</span>
              <span className="font-mono-tabular font-semibold text-emerald-300">
                {totalDone} de {tasks.length} concluídas ({totalPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${totalPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium">
                Filtro ativo ({eventFilter === 'all' ? 'Todos os eventos' : EVENT_TYPE_LABELS[eventFilter]})
              </span>
              <span className="font-mono-tabular font-semibold text-sky-300">
                {filteredDone} de {filteredTasks.length} concluídas ({filteredPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-300"
                style={{ width: `${filteredPct}%` }}
              />
            </div>
          </div>
        </div>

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

      {/* Create / Edit Task Form */}
      {formOpen && (
        <section className="rounded-xl border border-sky-400/35 bg-[#0a182d]/95 p-5 shadow-[0_14px_36px_rgba(3,9,20,0.5)]">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h2 className="text-base font-bold text-white">
              {editingId ? 'Editar tarefa preventiva' : 'Nova tarefa preventiva'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Fechar formulário"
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-slate-200">Título da ação *</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="Ex.: Testar a vedação das barreiras antes da temporada de chuvas"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-slate-200">Orientação operacional</span>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="Descreva como executar esta prevenção com segurança..."
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Evento climático</span>
                <select
                  value={draft.eventType}
                  onChange={(e) =>
                    setDraft({ ...draft, eventType: e.target.value as WeatherEventType })
                  }
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  {EVENT_TYPES.map((ev) => (
                    <option key={ev} value={ev}>
                      {EVENT_TYPE_LABELS[ev]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Prioridade</span>
                <select
                  value={draft.priority}
                  onChange={(e) => setDraft({ ...draft, priority: e.target.value as TaskPriority })}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="high">Alta</option>
                  <option value="medium">Média</option>
                  <option value="low">Baixa</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Status</span>
                <select
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as TaskStatus })}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="pending">Pendente</option>
                  <option value="in_progress">Em andamento</option>
                  <option value="done">Concluída</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Responsável</span>
                <input
                  type="text"
                  value={draft.owner}
                  onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
                  placeholder="Ex.: Manutenção Predial"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Prazo alvo</span>
                <input
                  type="date"
                  value={draft.dueDate}
                  onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-200">Bem vinculado (opcional)</span>
                <select
                  value={draft.assetId}
                  onChange={(e) => setDraft({ ...draft, assetId: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#060f1d] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="">Nenhum bem específico</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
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
                {editingId ? 'Salvar alterações' : 'Adicionar tarefa'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter Bar & Task List */}
      <section className="rounded-xl border border-white/12 bg-[#091628]/90 p-5 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por evento climático">
            <button
              type="button"
              onClick={() => setEventFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                eventFilter === 'all'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12'
              }`}
            >
              Todos os eventos
            </button>
            {EVENT_TYPES.map((ev) => (
              <button
                key={ev}
                type="button"
                onClick={() => setEventFilter(ev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  eventFilter === ev
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/6 text-slate-300 hover:bg-white/12'
                }`}
              >
                {EVENT_TYPE_LABELS[ev]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-slate-400">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
              aria-label="Filtrar tarefas por status"
              className="rounded-lg border border-white/15 bg-[#060f1d] px-2.5 py-1.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="all">Todas</option>
              <option value="pending">Pendentes</option>
              <option value="in_progress">Em andamento</option>
              <option value="done">Concluídas</option>
            </select>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {filteredTasks.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-white/4 p-8 text-center">
              <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-white">
                Nenhuma tarefa encontrada para este filtro
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Clique em "Carregar ações recomendadas" para importar práticas preventivas ou cadastre uma nova tarefa.
              </p>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const isDone = task.status === 'done';
              const linkedAsset = task.assetId ? assetMap.get(task.assetId) : null;
              return (
                <article
                  key={task.id}
                  className={`rounded-lg border p-4 transition-colors ${
                    isDone
                      ? 'border-emerald-400/20 bg-emerald-950/20'
                      : 'border-white/10 bg-white/5 hover:bg-white/7'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => onToggleTaskDone(task.id)}
                        aria-label={`Marcar "${task.title}" como concluída`}
                        className="mt-1 w-4 h-4 accent-emerald-400 rounded cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
                          <span className="text-sky-300 uppercase">
                            {EVENT_TYPE_LABELS[task.eventType]}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span
                            className={
                              task.priority === 'high'
                                ? 'text-rose-300'
                                : task.priority === 'medium'
                                  ? 'text-amber-300'
                                  : 'text-slate-400'
                            }
                          >
                            Prioridade {PRIORITY_LABELS[task.priority]}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className={isDone ? 'text-emerald-300' : 'text-slate-300'}>
                            {TASK_STATUS_LABELS[task.status]}
                          </span>
                        </div>
                        <h3
                          className={`mt-1 text-sm font-semibold ${
                            isDone ? 'line-through text-slate-400' : 'text-white'
                          }`}
                        >
                          {task.title}
                        </h3>
                        {task.description && (
                          <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                            {task.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                          <span>Responsável: {task.owner}</span>
                          {task.dueDate && (
                            <>
                              <span>·</span>
                              <span className="font-mono-tabular">Prazo: {task.dueDate}</span>
                            </>
                          )}
                          {linkedAsset && (
                            <>
                              <span>·</span>
                              <span className="text-sky-300">Bem: {linkedAsset}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pl-7 sm:pl-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(task)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/12 bg-white/6 hover:bg-white/14 text-xs font-medium text-slate-200 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Editar
                      </button>

                      {confirmDeleteId === task.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTask(task.id);
                              setConfirmDeleteId(null);
                              setFeedbackMsg('Tarefa excluída do checklist.');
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
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(task.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/12 bg-white/6 hover:bg-rose-500/20 text-xs font-medium text-slate-300 hover:text-rose-200 cursor-pointer"
                          aria-label={`Excluir tarefa ${task.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
