import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Columns3,
  GitCommitHorizontal,
  Info,
  List,
  Plus,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Classification, RoadmapTopic, RoadmapTrack } from '../types/roadmap';
import type { TopicStatus } from '../types/state';
import {
  ClassificationBadge,
  ResourceTypeBadge,
  StatusBadge,
  TrackTagPill,
} from './ui/Badges';

interface TracksViewProps {
  selectedTrackId: string;
  onSelectTrackId: (id: string) => void;
  searchQuery: string;
  filterClassification: string;
  filterStatus: string;
  onOpenTopic: (ref: { topic: RoadmapTopic; track: RoadmapTrack; blockTitle: string }) => void;
}

type ViewMode = 'flow' | 'list' | 'kanban';

export const TracksView: React.FC<TracksViewProps> = ({
  selectedTrackId,
  onSelectTrackId,
  searchQuery,
  filterClassification,
  filterStatus,
  onOpenTopic,
}) => {
  const {
    allTracks,
    getTopicProgress,
    setTopicStatus,
    togglePinTopic,
    getTrackStats,
    addCustomTrack,
    addCustomTopic,
  } = useApp();

  const [viewMode, setViewMode] = useState<ViewMode>('flow');
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [onlyPinned, setOnlyPinned] = useState(false);

  // Modals for modular expansion
  const [showNewTrackModal, setShowNewTrackModal] = useState(false);
  const [newTrackName, setNewTrackName] = useState('');
  const [newTrackTag, setNewTrackTag] = useState('');
  const [newTrackDesc, setNewTrackDesc] = useState('');

  const [showNewTopicModal, setShowNewTopicModal] = useState<string | null>(null); // blockId
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicClass, setNewTopicClass] = useState<Classification>('Recomendado');

  const importInputRef = useRef<HTMLInputElement>(null);

  const track = useMemo(
    () => allTracks.find((t) => t.id === selectedTrackId) || allTracks[0],
    [allTracks, selectedTrackId]
  );

  const stats = getTrackStats(track);

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return track.blocks
      .filter((b) => (viewMode === 'flow' && selectedStageId ? b.stageId === selectedStageId : true))
      .map((block) => {
        const topics = block.topics.filter((topic) => {
          const prog = getTopicProgress(topic.id);
          const cls = prog.customClassification || topic.classification;
          if (filterClassification !== 'all' && cls !== filterClassification) return false;
          if (filterStatus !== 'all' && prog.status !== filterStatus) return false;
          if (onlyPinned && !prog.pinned) return false;
          if (q) {
            const match =
              topic.title.toLowerCase().includes(q) ||
              block.title.toLowerCase().includes(q) ||
              topic.subtopics?.some((s) => s.toLowerCase().includes(q));
            if (!match) return false;
          }
          return true;
        });
        return { ...block, topics };
      })
      .filter((b) => b.topics.length > 0);
  }, [track, viewMode, selectedStageId, searchQuery, filterClassification, filterStatus, onlyPinned, getTopicProgress]);

  const handleCreateTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrackName.trim()) return;
    const id = `custom-${Date.now()}`;
    const stageId = `${id}-s1`;
    addCustomTrack({
      id,
      slug: id,
      name: newTrackName.trim(),
      shortTag: (newTrackTag.trim() || newTrackName.trim().slice(0, 8)).toUpperCase(),
      description: newTrackDesc.trim() || 'Trilha personalizada criada no RoadFlow.',
      color: '#7C2AE8',
      stages: [{ id: stageId, order: 1, title: 'Etapa Inicial' }],
      blocks: [
        {
          id: `${id}-b1`,
          title: 'Bloco Principal',
          stageId,
          topics: [],
        },
      ],
    });
    onSelectTrackId(id);
    setShowNewTrackModal(false);
    setNewTrackName('');
    setNewTrackTag('');
    setNewTrackDesc('');
  };

  const handleCreateTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showNewTopicModal || !newTopicTitle.trim()) return;
    addCustomTopic(track.id, showNewTopicModal, {
      id: `custom-topic-${Date.now()}`,
      title: newTopicTitle.trim(),
      classification: newTopicClass,
    });
    setNewTopicTitle('');
    setShowNewTopicModal(null);
  };

  const handleImportTrackJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && parsed.name && Array.isArray(parsed.stages) && Array.isArray(parsed.blocks)) {
          const newTrack: RoadmapTrack = {
            ...parsed,
            id: parsed.id || `imported-${Date.now()}`,
            shortTag: parsed.shortTag || 'CUSTOM',
            color: parsed.color || '#7C2AE8',
          };
          addCustomTrack(newTrack);
          onSelectTrackId(newTrack.id);
        }
      } catch {
        alert('Arquivo JSON de trilha inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Track selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {allTracks.map((tr) => {
            const active = tr.id === track.id;
            return (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  onSelectTrackId(tr.id);
                  setSelectedStageId(null);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-white dark:bg-[#171422] text-[#4B5563] dark:text-slate-300 border border-borderSubtle dark:border-slate-800 hover:border-brand-300'
                }`}
              >
                {tr.shortTag}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept=".json"
            onChange={handleImportTrackJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#171422] border border-borderSubtle dark:border-slate-700 text-xs font-semibold text-[#4B5563] dark:text-slate-300 hover:border-brand-400"
          >
            <Upload className="w-3.5 h-3.5" /> Importar Trilha JSON
          </button>
          <button
            type="button"
            onClick={() => setShowNewTrackModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
          >
            <Plus className="w-3.5 h-3.5" /> Nova Trilha
          </button>
        </div>
      </div>

      {/* Track Header Card */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 mb-1.5">
              <TrackTagPill tag={track.shortTag} />
              <span className="text-xs font-semibold text-brand-600 dark:text-brand-300">
                {stats.completed}/{stats.total} tópicos ({stats.percent}%)
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-[#111827] dark:text-white">{track.name}</h2>
            <p className="text-xs sm:text-sm text-[#6B7280] dark:text-slate-400 mt-1">
              {track.description}
            </p>
          </div>

          {/* View mode switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyPinned((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                onlyPinned
                  ? 'bg-brand-100 border-brand-300 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200'
                  : 'bg-[#F5F6FA] dark:bg-slate-800 border-transparent text-[#6B7280] dark:text-slate-300'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={onlyPinned ? 'currentColor' : 'none'} />
              Fixados
            </button>

            <div className="inline-flex rounded-xl bg-[#F5F6FA] dark:bg-slate-800 p-1 text-xs">
              {(
                [
                  ['flow', 'Fluxo', <GitCommitHorizontal key="f" className="w-3.5 h-3.5" />],
                  ['list', 'Lista', <List key="l" className="w-3.5 h-3.5" />],
                  ['kanban', 'Kanban', <Columns3 key="k" className="w-3.5 h-3.5" />],
                ] as const
              ).map(([m, label, icon]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    viewMode === m
                      ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                      : 'text-[#6B7280] dark:text-slate-400'
                  }`}
                >
                  {icon}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Notes / Recommendations from PDF */}
        {(track.notes?.length || track.recommendations?.length) && (
          <div className="mt-4 pt-4 border-t border-borderSubtle dark:border-slate-800 space-y-2">
            {track.notes?.map((n, i) => (
              <div
                key={i}
                className="theme-callout flex items-start gap-2.5 text-xs leading-relaxed px-3.5 py-2.5 rounded-xl shadow-xs"
              >
                <Info className="w-4 h-4 theme-callout-icon shrink-0 mt-0.5" />
                <span className="font-medium">{n}</span>
              </div>
            ))}
            {track.recommendations && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {track.recommendations.map((rec, i) => (
                  <div
                    key={i}
                    className="text-xs bg-[#F5F6FA] dark:bg-slate-800/70 border border-borderSubtle dark:border-slate-700/80 px-3.5 py-2.5 rounded-xl"
                  >
                    <strong className="text-brand-700 dark:text-brand-300">{rec.label}:</strong>{' '}
                    <span className="text-[#374151] dark:text-slate-200">{rec.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* FLOW VIEW (BACKBONE) */}
      {viewMode === 'flow' && (
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#111827] dark:text-white">
              Visão de Fluxo (Backbone — {track.stages.length} Etapas)
            </h3>
            {selectedStageId && (
              <button
                type="button"
                onClick={() => setSelectedStageId(null)}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Mostrar todas as etapas
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {track.stages.map((st, idx) => {
              const stageTopics = track.blocks
                .filter((b) => b.stageId === st.id)
                .flatMap((b) => b.topics);
              const done = stageTopics.filter(
                (t) => getTopicProgress(t.id).status === 'completed'
              ).length;
              const isSelected = selectedStageId === st.id;
              const isAllDone = stageTopics.length > 0 && done === stageTopics.length;

              return (
                <React.Fragment key={st.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedStageId(isSelected ? null : st.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-2 ${
                      isSelected
                        ? 'bg-brand-600 text-white border-brand-600 shadow-md scale-[1.02]'
                        : st.highlight
                        ? 'bg-indigo-600 text-white border-indigo-600 hover:opacity-95'
                        : isAllDone
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-[#F5F6FA] dark:bg-slate-800/70 text-[#111827] dark:text-slate-200 border-borderSubtle dark:border-slate-700 hover:border-brand-400'
                    }`}
                  >
                    <span className="opacity-75">{st.order}.</span>
                    <span>{st.title}</span>
                    {stageTopics.length > 0 && (
                      <span className="text-[10px] opacity-80">
                        ({done}/{stageTopics.length})
                      </span>
                    )}
                  </button>
                  {idx < track.stages.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* KANBAN VIEW */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {(
            [
              ['pending', 'Pendente'],
              ['studying', 'Estudando'],
              ['completed', 'Concluído'],
              ['review', 'Pular / Revisar'],
            ] as [TopicStatus, string][]
          ).map(([statusKey]) => {
            const items = filteredBlocks.flatMap((bl) =>
              bl.topics
                .filter((tp) => getTopicProgress(tp.id).status === statusKey)
                .map((tp) => ({ topic: tp, blockTitle: bl.title }))
            );
            return (
              <div
                key={statusKey}
                className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80 flex flex-col max-h-[640px]"
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-borderSubtle dark:border-slate-800">
                  <StatusBadge status={statusKey} />
                  <span className="text-xs font-bold text-[#6B7280]">{items.length}</span>
                </div>
                <div className="space-y-2.5 overflow-y-auto pr-1">
                  {items.map(({ topic, blockTitle }) => {
                    const cls =
                      getTopicProgress(topic.id).customClassification || topic.classification;
                    return (
                      <div
                        key={topic.id}
                        onClick={() => onOpenTopic({ topic, track, blockTitle })}
                        className="cursor-pointer p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 hover:ring-1 hover:ring-brand-400 transition-all"
                      >
                        <p className="text-xs font-bold text-[#111827] dark:text-white mb-1.5">
                          {topic.title}
                        </p>
                        <p className="text-[10px] text-[#6B7280] dark:text-slate-400 mb-2">
                          {blockTitle}
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                          <ClassificationBadge classification={cls} />
                          {topic.resourceType && <ResourceTypeBadge type={topic.resourceType} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* BLOCKS & TOPICS LIST (used in Flow & List modes) */
        <div className="space-y-4">
          {filteredBlocks.map((block) => (
            <div
              key={block.id}
              className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-[#111827] dark:text-white">
                      {block.title}
                    </h4>
                    {block.tableRef && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#F5F6FA] dark:bg-slate-800 text-[#6B7280]">
                        {block.tableRef}
                      </span>
                    )}
                  </div>
                  {block.note && (
                    <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">{block.note}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewTopicModal(block.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Tópico
                </button>
              </div>

              <div className="divide-y divide-borderSubtle/60 dark:divide-slate-800/60">
                {block.topics.map((topic) => {
                  const prog = getTopicProgress(topic.id);
                  const cls = prog.customClassification || topic.classification;
                  const isDone = prog.status === 'completed';
                  return (
                    <div
                      key={topic.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() =>
                            setTopicStatus(topic.id, track.id, isDone ? 'pending' : 'completed')
                          }
                          className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            isDone
                              ? 'bg-brand-600 border-brand-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3" />}
                        </button>
                        <div
                          onClick={() => onOpenTopic({ topic, track, blockTitle: block.title })}
                          className="cursor-pointer min-w-0 flex-1"
                        >
                          <p
                            className={`text-sm font-semibold ${
                              isDone
                                ? 'line-through text-[#9CA3AF]'
                                : 'text-[#111827] dark:text-slate-100 hover:text-brand-600'
                            }`}
                          >
                            {topic.title}
                          </p>
                          {topic.subtopics && topic.subtopics.length > 0 && (
                            <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5 line-clamp-1">
                              {topic.subtopics.join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <ClassificationBadge classification={cls} />
                        {topic.resourceType && <ResourceTypeBadge type={topic.resourceType} />}
                        {prog.status !== 'pending' && prog.status !== 'completed' && (
                          <StatusBadge status={prog.status} />
                        )}
                        <button
                          type="button"
                          onClick={() => togglePinTopic(topic.id)}
                          className={`p-1.5 rounded-lg transition-colors ${
                            prog.pinned ? 'text-brand-600' : 'text-[#9CA3AF] hover:text-brand-500'
                          }`}
                          title="Fixar"
                        >
                          <Bookmark className="w-3.5 h-3.5" fill={prog.pinned ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTopic({ topic, track, blockTitle: block.title })}
                          className="px-3 py-1 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200 text-[11px] font-bold"
                        >
                          Detalhes
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Nova Trilha */}
      {showNewTrackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCreateTrack}
            className="bg-white dark:bg-[#1E1A2D] rounded-2xl p-6 w-full max-w-md shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-[#111827] dark:text-white">
              Criar Nova Trilha Modular
            </h3>
            <input
              type="text"
              required
              placeholder="Nome da trilha (ex: DevOps & Cloud)"
              value={newTrackName}
              onChange={(e) => setNewTrackName(e.target.value)}
              className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              placeholder="Tag curta (ex: DEVOPS)"
              value={newTrackTag}
              onChange={(e) => setNewTrackTag(e.target.value)}
              className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Descrição breve..."
              value={newTrackDesc}
              onChange={(e) => setNewTrackDesc(e.target.value)}
              className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewTrackModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B7280]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
              >
                Criar Trilha
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Novo Tópico */}
      {showNewTopicModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCreateTopic}
            className="bg-white dark:bg-[#1E1A2D] rounded-2xl p-6 w-full max-w-md shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-[#111827] dark:text-white">
              Adicionar Novo Tópico
            </h3>
            <input
              type="text"
              required
              placeholder="Título do tópico..."
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <select
              value={newTopicClass}
              onChange={(e) => setNewTopicClass(e.target.value as Classification)}
              className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            >
              <option value="Recomendado">Recomendado</option>
              <option value="Alternativa">Alternativa</option>
              <option value="Ordem Livre">Ordem Livre</option>
              <option value="Tópico Geral">Tópico Geral</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewTopicModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B7280]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
              >
                Adicionar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
