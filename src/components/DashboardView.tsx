import React, { useMemo, useRef } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Layers,
  MoreVertical,
  Play,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useCourses } from '../context/CourseContext';
import type { RoadmapTopic, RoadmapTrack } from '../types/roadmap';
import { HeatmapCard } from './HeatmapCard';
import { ClassificationBadge, ResourceTypeBadge, TrackTagPill } from './ui/Badges';

interface SelectedTopicRef {
  topic: RoadmapTopic;
  track: RoadmapTrack;
  blockTitle: string;
}

interface DashboardViewProps {
  searchQuery: string;
  filterTrack: string;
  filterClassification: string;
  filterStatus: string;
  onOpenTopic: (ref: SelectedTopicRef) => void;
  onOpenTrack: (trackId: string) => void;
  onOpenCourse?: (courseId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  searchQuery,
  filterTrack,
  filterClassification,
  filterStatus,
  onOpenTopic,
  onOpenTrack,
  onOpenCourse,
}) => {
  const { allTracks, getTopicProgress, setTopicStatus, togglePinTopic, getTrackStats } = useApp();
  const { courses, getCourseMetrics } = useCourses();
  const carouselRef = useRef<HTMLDivElement>(null);

  // Flatten all topics for filtering and suggestions
  const allTopicRefs = useMemo<SelectedTopicRef[]>(() => {
    const list: SelectedTopicRef[] = [];
    for (const track of allTracks) {
      for (const block of track.blocks) {
        for (const topic of block.topics) {
          list.push({ topic, track, blockTitle: block.title });
        }
      }
    }
    return list;
  }, [allTracks]);

  // Next suggested topic for Hero Banner
  const focusItem = useMemo(() => {
    const studying = allTopicRefs.find((r) => getTopicProgress(r.topic.id).status === 'studying');
    if (studying) return studying;
    const pinned = allTopicRefs.find(
      (r) => getTopicProgress(r.topic.id).pinned && getTopicProgress(r.topic.id).status !== 'completed'
    );
    if (pinned) return pinned;
    const recommended = allTopicRefs.find(
      (r) =>
        (getTopicProgress(r.topic.id).customClassification || r.topic.classification) ===
          'Recomendado' && getTopicProgress(r.topic.id).status === 'pending'
    );
    return recommended || allTopicRefs[0];
  }, [allTopicRefs, getTopicProgress]);

  // Stage cards for "Continuar Estudando" carousel
  const stageCards = useMemo(() => {
    const cards: {
      track: RoadmapTrack;
      stageTitle: string;
      stageOrder: number;
      totalStages: number;
      completedInStage: number;
      totalInStage: number;
      percent: number;
      firstTopic?: SelectedTopicRef;
    }[] = [];

    for (const track of allTracks) {
      // Pick first incomplete stage per track (or stage 1)
      let chosenStage = track.stages[0];
      for (const st of track.stages) {
        const blocks = track.blocks.filter((b) => b.stageId === st.id);
        const topics = blocks.flatMap((b) => b.topics);
        const done = topics.filter((t) => getTopicProgress(t.id).status === 'completed').length;
        if (topics.length > 0 && done < topics.length) {
          chosenStage = st;
          break;
        }
      }
      if (!chosenStage) continue;

      const blocks = track.blocks.filter((b) => b.stageId === chosenStage.id);
      const topics = blocks.flatMap((b) => b.topics);
      const done = topics.filter((t) => getTopicProgress(t.id).status === 'completed').length;
      const pct = topics.length > 0 ? Math.round((done / topics.length) * 100) : 0;
      const firstBlock = blocks[0];
      const firstTopic = firstBlock?.topics[0]
        ? { topic: firstBlock.topics[0], track, blockTitle: firstBlock.title }
        : undefined;

      cards.push({
        track,
        stageTitle: chosenStage.title,
        stageOrder: chosenStage.order,
        totalStages: track.stages.length,
        completedInStage: done,
        totalInStage: topics.length,
        percent: pct,
        firstTopic,
      });
    }
    return cards;
  }, [allTracks, getTopicProgress]);

  // Filtered topics for "Próximos Tópicos" table
  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = allTopicRefs.filter(({ topic, track, blockTitle }) => {
      if (filterTrack !== 'all' && track.id !== filterTrack) return false;
      const prog = getTopicProgress(topic.id);
      const cls = prog.customClassification || topic.classification;
      if (filterClassification !== 'all' && cls !== filterClassification) return false;
      if (filterStatus !== 'all' && prog.status !== filterStatus) return false;

      if (q) {
        const inTitle = topic.title.toLowerCase().includes(q);
        const inBlock = blockTitle.toLowerCase().includes(q);
        const inSub = topic.subtopics?.some((s) => s.toLowerCase().includes(q));
        const inTrack = track.name.toLowerCase().includes(q);
        if (!inTitle && !inBlock && !inSub && !inTrack) return false;
      }
      return true;
    });

    // Prioritize pinned & studying when no search query
    if (!q && filterStatus === 'all') {
      matches.sort((a, b) => {
        const pa = getTopicProgress(a.topic.id);
        const pb = getTopicProgress(b.topic.id);
        const score = (p: typeof pa) =>
          (p.pinned ? 4 : 0) + (p.status === 'studying' ? 3 : p.status === 'review' ? 2 : p.status === 'pending' ? 1 : 0);
        return score(pb) - score(pa);
      });
    }

    return matches.slice(0, q ? 30 : 8);
  }, [allTopicRefs, searchQuery, filterTrack, filterClassification, filterStatus, getTopicProgress]);

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({
      left: dir === 'left' ? -280 : 280,
      behavior: 'smooth',
    });
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-600 to-brand-500 p-6 sm:p-7 text-white shadow-cardHover">
        {/* Translucent decorative sparkles */}
        <svg
          className="absolute right-8 -top-4 w-40 h-40 text-white/10 pointer-events-none"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M12 2C12.7 7.5 16.5 11.3 22 12C16.5 12.7 12.7 16.5 12 22C11.3 16.5 7.5 12.7 2 12C7.5 11.3 11.3 7.5 12 2Z" />
        </svg>
        <svg
          className="absolute right-36 bottom-2 w-16 h-16 text-white/10 pointer-events-none"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M12 2C12.7 7.5 16.5 11.3 22 12C16.5 12.7 12.7 16.5 12 22C11.3 16.5 7.5 12.7 2 12C7.5 11.3 11.3 7.5 12 2Z" />
        </svg>

        <div className="relative z-10 max-w-xl">
          <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-white/80 mb-2">
            Trilha em Foco · {focusItem?.track.shortTag || 'ROADFLOW'}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold leading-snug mb-5">
            {focusItem
              ? `Próximo passo: ${focusItem.topic.title}`
              : 'Evolua suas habilidades em tecnologia passo a passo'}
          </h1>
          {focusItem && (
            <button
              type="button"
              onClick={() => onOpenTopic(focusItem)}
              className="inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-full bg-[#111827] hover:bg-black text-white text-xs sm:text-sm font-semibold transition-transform active:scale-95 shadow-md"
            >
              <span>Continuar Estudando</span>
              <span className="w-7 h-7 rounded-full bg-white text-[#111827] flex items-center justify-center">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Horizontal Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {allTracks.slice(0, 3).map((track) => {
          const st = getTrackStats(track);
          return (
            <div
              key={track.id}
              onClick={() => onOpenTrack(track.id)}
              className="cursor-pointer bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80 hover:shadow-cardHover transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[#6B7280] dark:text-slate-400 font-medium">
                    {st.completed}/{st.total} concluídos
                  </p>
                  <p className="text-sm font-bold text-[#111827] dark:text-white truncate">
                    {track.name.replace('Desenvolvimento ', '')}
                  </p>
                </div>
              </div>
              <MoreVertical className="w-4 h-4 text-[#9CA3AF] shrink-0" />
            </div>
          );
        })}
      </div>

      {/* Local Courses Quick Summary (if connected) */}
      {courses.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111827] dark:text-white flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-brand-600" /> Cursos Locais
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {courses.map((course) => {
              const cm = getCourseMetrics(course);
              const hrs = Math.floor(cm.totalMinutes / 60);
              const mins = cm.totalMinutes % 60;
              return (
                <div
                  key={course.id}
                  onClick={() => onOpenCourse?.(course.id)}
                  className="cursor-pointer bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80 hover:shadow-cardHover hover:border-brand-300 transition-all space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#111827] dark:text-white truncate">
                          {course.name}
                        </p>
                        <p className="text-xs text-[#6B7280] dark:text-slate-400">
                          {cm.completedLessons}/{cm.totalLessons} aulas ·{' '}
                          {hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`} · {cm.weeklyVelocity}/sem
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-brand-600 dark:text-brand-300 shrink-0">
                      {cm.percent}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${cm.percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Continuar Estudando Carousel */}
      <div>
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-base font-bold text-[#111827] dark:text-white">
            Continuar Estudando
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="w-8 h-8 rounded-full border border-borderSubtle dark:border-slate-700 bg-white dark:bg-[#171422] flex items-center justify-center text-[#4B5563] dark:text-slate-300 hover:border-brand-400"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="w-8 h-8 rounded-full border border-borderSubtle dark:border-slate-700 bg-white dark:bg-[#171422] flex items-center justify-center text-[#4B5563] dark:text-slate-300 hover:border-brand-400"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
        >
          {stageCards.map((card) => {
            const isPinned = card.firstTopic
              ? getTopicProgress(card.firstTopic.topic.id).pinned
              : false;
            return (
              <div
                key={card.track.id}
                onClick={() => onOpenTrack(card.track.id)}
                className="snap-start shrink-0 w-[250px] sm:w-[265px] cursor-pointer bg-white dark:bg-[#171422] rounded-2xl p-3.5 shadow-card border border-borderSubtle dark:border-slate-800/80 hover:shadow-cardHover transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Minimalist visual banner at top */}
                  <div
                    className="relative h-24 rounded-xl p-3 flex items-end justify-between overflow-hidden mb-3 bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800"
                  >
                    <span className="text-white/90 text-xs font-bold tracking-wide">
                      Etapa {card.stageOrder} de {card.totalStages}
                    </span>
                    {card.firstTopic && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePinTopic(card.firstTopic!.topic.id);
                        }}
                        className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/20 backdrop-blur-xs text-white flex items-center justify-center hover:bg-white/30"
                        title="Fixar etapa"
                      >
                        <Bookmark className="w-3.5 h-3.5" fill={isPinned ? 'currentColor' : 'none'} />
                      </button>
                    )}
                  </div>

                  <TrackTagPill tag={card.track.shortTag} />
                  <h3 className="mt-2 text-sm font-bold text-[#111827] dark:text-white line-clamp-2">
                    {card.stageTitle}
                  </h3>
                </div>

                <div className="mt-3">
                  <div className="w-full h-1.5 rounded-full bg-[#EEF0F6] dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-500 transition-all duration-300"
                      style={{ width: `${card.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[11px] text-[#6B7280] dark:text-slate-400">
                    <span>
                      {card.completedInStage}/{card.totalInStage} tópicos
                    </span>
                    <span className="font-semibold text-brand-600 dark:text-brand-300">
                      {card.percent}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Heatmap */}
      <HeatmapCard compact />

      {/* Bottom Table: Próximos Tópicos */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#111827] dark:text-white">
            Próximos Tópicos
          </h2>
          <button
            type="button"
            onClick={() => onOpenTrack(allTracks[0]?.id || 'frontend')}
            className="text-xs font-semibold text-brand-600 dark:text-brand-300 hover:underline"
          >
            Ver Todos
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-borderSubtle dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                <th className="pb-2.5 pr-3">Tópico / Bloco</th>
                <th className="pb-2.5 px-3">Trilha / Tag</th>
                <th className="pb-2.5 px-3">Classificação / Tipo</th>
                <th className="pb-2.5 pl-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSubtle/60 dark:divide-slate-800/60 text-sm">
              {filteredTopics.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-[#6B7280]">
                    Nenhum tópico encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                filteredTopics.map((item) => {
                  const prog = getTopicProgress(item.topic.id);
                  const cls = prog.customClassification || item.topic.classification;
                  const isDone = prog.status === 'completed';
                  return (
                    <tr
                      key={item.topic.id}
                      className="hover:bg-[#F5F6FA]/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setTopicStatus(
                                item.topic.id,
                                item.track.id,
                                isDone ? 'pending' : 'completed'
                              )
                            }
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                              isDone
                                ? 'bg-brand-600 border-brand-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'
                            }`}
                            title={isDone ? 'Marcar como pendente' : 'Concluir rápido'}
                          >
                            {isDone && <Check className="w-3 h-3" />}
                          </button>
                          <div>
                            <p
                              className={`font-semibold text-xs sm:text-sm ${
                                isDone
                                  ? 'line-through text-[#9CA3AF]'
                                  : 'text-[#111827] dark:text-slate-100'
                              }`}
                            >
                              {item.topic.title}
                            </p>
                            <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                              {item.blockTitle}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <TrackTagPill tag={item.track.shortTag} />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ClassificationBadge classification={cls} />
                          {item.topic.resourceType && (
                            <ResourceTypeBadge type={item.topic.resourceType} />
                          )}
                        </div>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenTopic(item)}
                          className="px-3 py-1.5 rounded-full bg-brand-100/80 hover:bg-brand-200 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200 text-[11px] font-bold transition-colors whitespace-nowrap"
                        >
                          VER DETALHES
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
