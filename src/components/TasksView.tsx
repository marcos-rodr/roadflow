import React, { useMemo, useState } from 'react';
import { Check, CheckSquare, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RoadmapTopic, RoadmapTrack } from '../types/roadmap';
import { StatusBadge, TrackTagPill } from './ui/Badges';

interface TasksViewProps {
  onOpenTopic: (ref: { topic: RoadmapTopic; track: RoadmapTrack; blockTitle: string }) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({ onOpenTopic }) => {
  const { allTracks, state, getTopicProgress, setTopicStatus, addTask, toggleTask, deleteTask } =
    useApp();
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [selectedTrackId, setSelectedTrackId] = useState<string>(allTracks[0]?.id || 'frontend');

  // Auto queue of studying & review topics
  const studyQueue = useMemo(() => {
    const items: {
      topic: RoadmapTopic;
      track: RoadmapTrack;
      blockTitle: string;
      status: 'studying' | 'review';
    }[] = [];

    for (const track of allTracks) {
      for (const block of track.blocks) {
        for (const topic of block.topics) {
          const st = getTopicProgress(topic.id).status;
          if (st === 'studying' || st === 'review') {
            items.push({ topic, track, blockTitle: block.title, status: st });
          }
        }
      }
    }
    return items;
  }, [allTracks, getTopicProgress]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addTask(newTaskTitle, undefined, selectedTrackId);
    setNewTaskTitle('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Study & Review Queue */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#111827] dark:text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-brand-600" /> Fila de Estudo & Revisão
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
              Tópicos marcados como Estudando ou Revisar aparecem aqui automaticamente.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-brand-100 text-brand-700">
            {studyQueue.length}
          </span>
        </div>

        {studyQueue.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6B7280] dark:text-slate-400 bg-[#F5F6FA] dark:bg-slate-800/40 rounded-2xl">
            Nenhum tópico marcado como <strong>Estudando</strong> ou <strong>Revisar</strong> ainda.
          </div>
        ) : (
          <div className="space-y-2.5">
            {studyQueue.map((item) => (
              <div
                key={item.topic.id}
                className="p-3.5 rounded-2xl bg-[#F5F6FA] dark:bg-slate-800/50 flex items-center justify-between gap-3"
              >
                <div
                  onClick={() => onOpenTopic(item)}
                  className="cursor-pointer min-w-0 flex-1"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <TrackTagPill tag={item.track.shortTag} />
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-sm font-bold text-[#111827] dark:text-white truncate">
                    {item.topic.title}
                  </p>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                    {item.blockTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTopicStatus(item.topic.id, item.track.id, 'completed')}
                  className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shrink-0"
                >
                  Concluir
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom Weekly Tasks & Goals */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
        <div className="mb-4">
          <h2 className="text-base font-bold text-[#111827] dark:text-white flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-brand-600" /> Metas & Tarefas da Semana
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
            Crie pequenas metas práticas vinculadas às suas trilhas.
          </p>
        </div>

        <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2 mb-4">
          <input
            type="text"
            placeholder="Ex: Fazer 3 exercícios de Flexbox..."
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            className="flex-1 rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2 text-sm"
          />
          <select
            value={selectedTrackId}
            onChange={(e) => setSelectedTrackId(e.target.value)}
            className="rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
          >
            {allTracks.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.shortTag}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700"
          >
            <Plus className="w-4 h-4" /> Adicionar
          </button>
        </form>

        {state.tasks.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6B7280] dark:text-slate-400 bg-[#F5F6FA] dark:bg-slate-800/40 rounded-2xl">
            Nenhuma tarefa criada ainda.
          </div>
        ) : (
          <div className="space-y-2">
            {state.tasks.map((task) => {
              const tr = allTracks.find((t) => t.id === task.trackId);
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        task.done
                          ? 'bg-brand-600 border-brand-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {task.done && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          task.done
                            ? 'line-through text-[#9CA3AF]'
                            : 'text-[#111827] dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      {tr && <span className="text-[10px] font-bold text-brand-600">{tr.shortTag}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    className="p-1.5 text-[#9CA3AF] hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
