import React, { useMemo } from 'react';
import { BookOpen, ExternalLink, FileText, Link2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RoadmapTopic, RoadmapTrack } from '../types/roadmap';
import { TrackTagPill } from './ui/Badges';

interface NotesViewProps {
  searchQuery: string;
  onOpenTopic: (ref: { topic: RoadmapTopic; track: RoadmapTrack; blockTitle: string }) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({ searchQuery, onOpenTopic }) => {
  const { allTracks, getTopicProgress } = useApp();

  const notedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: {
      topic: RoadmapTopic;
      track: RoadmapTrack;
      blockTitle: string;
      notes: string;
      links: { id: string; title: string; url: string }[];
    }[] = [];

    for (const track of allTracks) {
      for (const block of track.blocks) {
        for (const topic of block.topics) {
          const prog = getTopicProgress(topic.id);
          if (prog.notes.trim() || prog.links.length > 0) {
            if (q) {
              const match =
                topic.title.toLowerCase().includes(q) ||
                prog.notes.toLowerCase().includes(q) ||
                prog.links.some((l) => l.title.toLowerCase().includes(q));
              if (!match) continue;
            }
            list.push({
              topic,
              track,
              blockTitle: block.title,
              notes: prog.notes,
              links: prog.links,
            });
          }
        }
      }
    }
    return list;
  }, [allTracks, getTopicProgress, searchQuery]);

  return (
    <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-bold text-[#111827] dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand-600" /> Notas & Recursos Pessoais
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
            Todas as suas anotações em Markdown e links salvos nos tópicos.
          </p>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-brand-100 text-brand-700">
          {notedItems.length} itens
        </span>
      </div>

      {notedItems.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#6B7280] dark:text-slate-400 bg-[#F5F6FA] dark:bg-slate-800/40 rounded-2xl">
          Nenhuma anotação ou link salvo ainda. Abra qualquer tópico para adicionar notas em Markdown!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notedItems.map((item) => (
            <div
              key={item.topic.id}
              className="p-4 rounded-2xl bg-[#F5F6FA] dark:bg-slate-800/50 border border-borderSubtle dark:border-slate-700/60 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <TrackTagPill tag={item.track.shortTag} />
                  <button
                    type="button"
                    onClick={() => onOpenTopic(item)}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    Editar
                  </button>
                </div>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  {item.topic.title}
                </h3>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400 mb-2">
                  {item.blockTitle}
                </p>

                {item.notes.trim() && (
                  <div className="flex items-start gap-2 text-xs text-[#374151] dark:text-slate-300 bg-white dark:bg-[#171422] p-2.5 rounded-xl mb-2 whitespace-pre-line line-clamp-4">
                    <FileText className="w-3.5 h-3.5 text-brand-600 shrink-0 mt-0.5" />
                    <span>{item.notes}</span>
                  </div>
                )}

                {item.links.length > 0 && (
                  <div className="space-y-1">
                    {item.links.map((lnk) => (
                      <a
                        key={lnk.id}
                        href={lnk.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 text-xs text-brand-700 dark:text-brand-300 hover:underline truncate"
                      >
                        <Link2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{lnk.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
