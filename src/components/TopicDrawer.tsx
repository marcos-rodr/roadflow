import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  Play,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Classification, RoadmapTopic, RoadmapTrack } from '../types/roadmap';
import type { TopicStatus } from '../types/state';
import { getTodayKey } from '../utils/date';
import { ClassificationBadge, ResourceTypeBadge, TrackTagPill } from './ui/Badges';

interface TopicDrawerProps {
  topic: RoadmapTopic;
  track: RoadmapTrack;
  blockTitle: string;
  onClose: () => void;
}

function renderSimpleMarkdown(md: string): string {
  return md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^### (.*$)/gim, '<h4 class="font-bold text-sm mt-2 mb-1">$1</h4>')
    .replace(/^## (.*$)/gim, '<h3 class="font-bold text-base mt-3 mb-1">$1</h3>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-brand-100/70 dark:bg-brand-900/50 text-brand-700 dark:text-brand-200 text-xs">$1</code>')
    .replace(/^- (.*$)/gim, '<li class="ml-4 list-disc">$1</li>')
    .replace(/\n/g, '<br/>');
}

export const TopicDrawer: React.FC<TopicDrawerProps> = ({
  topic,
  track,
  blockTitle,
  onClose,
}) => {
  const {
    getTopicProgress,
    setTopicStatus,
    updateTopicDetails,
    toggleSubtopic,
    togglePinTopic,
    logActivity,
    timer,
    startTimer,
    pauseTimer,
    finishTimerSession,
  } = useApp();

  const prog = getTopicProgress(topic.id);
  const effectiveClassification = prog.customClassification || topic.classification;
  const [notesTab, setNotesTab] = useState<'write' | 'preview'>('write');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [manualMins, setManualMins] = useState(25);

  const isTimerForThis = timer.activeTopicId === topic.id;
  const minsLeft = Math.floor(timer.secondsLeft / 60);
  const secsLeft = timer.secondsLeft % 60;

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    const nextLinks = [
      ...prog.links,
      {
        id: `lnk-${Date.now()}`,
        title: linkTitle.trim() || linkUrl.trim(),
        url: linkUrl.trim().startsWith('http') ? linkUrl.trim() : `https://${linkUrl.trim()}`,
      },
    ];
    updateTopicDetails(topic.id, { links: nextLinks });
    setLinkTitle('');
    setLinkUrl('');
  };

  const handleRemoveLink = (id: string) => {
    updateTopicDetails(topic.id, {
      links: prog.links.filter((l) => l.id !== id),
    });
  };

  const handleLogManual = () => {
    logActivity(getTodayKey(), track.id, { minutes: manualMins, sessions: 1 });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div
        className="w-full max-w-xl bg-white dark:bg-[#171422] h-full overflow-y-auto shadow-2xl border-l border-borderSubtle dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#171422]/95 backdrop-blur-md px-6 py-4 border-b border-borderSubtle dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <TrackTagPill tag={track.shortTag} />
              <span className="text-xs text-[#6B7280] dark:text-slate-400">{blockTitle}</span>
            </div>
            <h2 className="text-lg font-bold text-[#111827] dark:text-white leading-snug">
              {topic.title}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => togglePinTopic(topic.id)}
              title={prog.pinned ? 'Remover dos fixados' : 'Fixar em Próximos Tópicos'}
              className={`p-2 rounded-xl border transition-colors ${
                prog.pinned
                  ? 'bg-brand-100 border-brand-300 text-brand-700 dark:bg-brand-900/50 dark:border-brand-700 dark:text-brand-200'
                  : 'border-borderSubtle dark:border-slate-700 text-[#6B7280] hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={prog.pinned ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-borderSubtle dark:border-slate-700 text-[#6B7280] hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Status & Classification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-2">
                Status de Estudo
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['pending', 'Pendente'],
                    ['studying', 'Estudando'],
                    ['completed', 'Concluído'],
                    ['review', 'Revisar'],
                  ] as [TopicStatus, string][]
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTopicStatus(topic.id, track.id, st)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all border ${
                      prog.status === st
                        ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                        : 'bg-[#F5F6FA] dark:bg-slate-800/70 text-[#4B5563] dark:text-slate-300 border-transparent hover:border-brand-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-2">
                Classificação & Tipo
              </label>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <ClassificationBadge classification={effectiveClassification} />
                {topic.resourceType && <ResourceTypeBadge type={topic.resourceType} />}
              </div>
              <select
                value={effectiveClassification}
                onChange={(e) =>
                  updateTopicDetails(topic.id, {
                    customClassification: e.target.value as Classification,
                  })
                }
                className="w-full text-xs rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-[#111827] dark:text-slate-200"
              >
                <option value="Recomendado">Recomendado</option>
                <option value="Alternativa">Alternativa</option>
                <option value="Ordem Livre">Ordem Livre</option>
                <option value="Tópico Geral">Tópico Geral</option>
              </select>
            </div>
          </div>

          {/* Subtopics Checklist */}
          {topic.subtopics && topic.subtopics.length > 0 && (
            <div className="bg-[#F5F6FA] dark:bg-slate-800/50 rounded-2xl p-4 border border-borderSubtle dark:border-slate-800">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                  Subtópicos / Conceitos ({prog.completedSubtopics.length}/{topic.subtopics.length})
                </h3>
              </div>
              <div className="space-y-2">
                {topic.subtopics.map((sub) => {
                  const checked = prog.completedSubtopics.includes(sub);
                  return (
                    <label
                      key={sub}
                      className="flex items-center gap-3 p-2 rounded-xl bg-white dark:bg-[#1E1A2D] border border-borderSubtle/70 dark:border-slate-700/70 cursor-pointer hover:border-brand-300 transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSubtopic(topic.id, sub)}
                        className="w-4 h-4 accent-[#7C2AE8] rounded"
                      />
                      <span
                        className={`text-sm ${
                          checked
                            ? 'line-through text-[#6B7280] dark:text-slate-500'
                            : 'text-[#111827] dark:text-slate-200'
                        }`}
                      >
                        {sub}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Study Session & Pomodoro */}
          <div className="bg-gradient-to-br from-brand-50 to-white dark:from-brand-950/30 dark:to-[#1E1A2D] rounded-2xl p-4 border border-brand-200/70 dark:border-brand-800/40">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Registrar Sessão de Estudo
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                  Alimenta automaticamente o Heatmap e o gráfico semanal.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold text-brand-700 dark:text-brand-200 bg-white dark:bg-slate-800 px-3 py-1 rounded-xl border border-brand-200 dark:border-slate-700">
                  {String(minsLeft).padStart(2, '0')}:{String(secsLeft).padStart(2, '0')}
                </span>
                {isTimerForThis && timer.running ? (
                  <button
                    type="button"
                    onClick={pauseTimer}
                    className="p-2 rounded-xl bg-amber-500 text-white hover:bg-amber-600"
                    title="Pausar Pomodoro"
                  >
                    <Square className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => startTimer(topic.id, track.id)}
                    className="p-2 rounded-xl bg-brand-600 text-white hover:bg-brand-700"
                    title="Iniciar Pomodoro neste tópico"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                )}
                {isTimerForThis && (
                  <button
                    type="button"
                    onClick={finishTimerSession}
                    className="px-2.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    Concluir
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-brand-200/50 dark:border-slate-700/60">
              <span className="text-xs text-[#6B7280] dark:text-slate-400">Registro rápido:</span>
              <input
                type="number"
                min={5}
                max={300}
                value={manualMins}
                onChange={(e) => setManualMins(Number(e.target.value))}
                className="w-16 text-xs rounded-lg border border-borderSubtle dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1"
              />
              <span className="text-xs text-[#6B7280] dark:text-slate-400">min</span>
              <button
                type="button"
                onClick={handleLogManual}
                className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#111827] dark:bg-brand-600 text-white text-xs font-semibold hover:opacity-90"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Registrar Hoje
              </button>
            </div>
          </div>

          {/* Markdown Notes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                Anotações em Markdown
              </label>
              <div className="inline-flex rounded-lg bg-[#F5F6FA] dark:bg-slate-800 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setNotesTab('write')}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    notesTab === 'write'
                      ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => setNotesTab('preview')}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    notesTab === 'preview'
                      ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  Visualizar
                </button>
              </div>
            </div>

            {notesTab === 'write' ? (
              <textarea
                rows={5}
                value={prog.notes}
                onChange={(e) => updateTopicDetails(topic.id, { notes: e.target.value })}
                placeholder="Escreva resumos, comandos (ex: `git rebase -i`), dúvidas ou insights em Markdown..."
                className="w-full rounded-2xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800/70 p-3.5 text-sm text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              />
            ) : (
              <div
                className="min-h-[128px] rounded-2xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800/70 p-3.5 text-sm text-[#111827] dark:text-slate-200 prose-sm"
                dangerouslySetInnerHTML={{
                  __html: prog.notes
                    ? renderSimpleMarkdown(prog.notes)
                    : '<span class="text-slate-400">Nenhuma anotação ainda.</span>',
                }}
              />
            )}
          </div>

          {/* Personal Links */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-2">
              Links & Referências Pessoais
            </label>
            <form onSubmit={handleAddLink} className="flex flex-col sm:flex-row gap-2 mb-3">
              <input
                type="text"
                placeholder="Título (ex: Doc oficial)"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                className="flex-1 rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="URL (https://...)"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="flex-1 rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar
              </button>
            </form>

            {prog.links.length > 0 && (
              <div className="space-y-2">
                {prog.links.map((lnk) => (
                  <div
                    key={lnk.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-borderSubtle dark:border-slate-700/60"
                  >
                    <a
                      href={lnk.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-xs font-medium text-brand-700 dark:text-brand-300 hover:underline truncate"
                    >
                      <Link2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{lnk.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(lnk.id)}
                      className="p-1 text-[#6B7280] hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
