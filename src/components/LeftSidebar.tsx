import React from 'react';
import {
  Activity,
  BookOpen,
  CheckSquare,
  Database,
  GraduationCap,
  LayoutDashboard,
  Map,
  Settings,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useCourses } from '../context/CourseContext';
import { SparkleLogo } from './ui/SparkleLogo';

export type NavTab =
  | 'dashboard'
  | 'tracks'
  | 'courses'
  | 'progress'
  | 'tasks'
  | 'notes'
  | 'settings'
  | 'backup';

interface LeftSidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onSelectTrack: (trackId: string) => void;
  onSelectCourse?: (courseId: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onSelectTab,
  onSelectTrack,
  onSelectCourse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { allTracks, getTrackStats } = useApp();
  const { courses, getCourseMetrics } = useCourses();

  const mainNav: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'tracks', label: 'Trilhas', icon: <Map className="w-4 h-4" /> },
    { id: 'courses', label: 'Cursos Locais', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'progress', label: 'Progresso & Heatmap', icon: <Activity className="w-4 h-4" /> },
    { id: 'tasks', label: 'Tarefas & Revisão', icon: <CheckSquare className="w-4 h-4" /> },
    { id: 'notes', label: 'Notas & Recursos', icon: <BookOpen className="w-4 h-4" /> },
  ];

  const footerNav: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'settings', label: 'Configurações', icon: <Settings className="w-4 h-4" /> },
    { id: 'backup', label: 'Backup & Dados', icon: <Database className="w-4 h-4" /> },
  ];

  const content = (
    <div className="flex flex-col h-full py-6 px-4 bg-white dark:bg-[#171422] border-r border-borderSubtle dark:border-slate-800/80">
      {/* Logo */}
      <div className="flex items-center justify-between px-2 mb-8">
        <div className="flex items-center gap-2.5">
          <SparkleLogo size={34} />
          <span className="font-extrabold text-lg tracking-tight text-brand-600 dark:text-brand-400">
            RoadFlow
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* VISÃO GERAL */}
      <div className="mb-7">
        <p className="px-3 mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] dark:text-slate-500">
          Visão Geral
        </p>
        <nav className="space-y-1">
          {mainNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'text-brand-600 bg-brand-50 dark:bg-brand-900/30 dark:text-brand-300'
                    : 'text-[#4B5563] dark:text-slate-400 hover:bg-[#F5F6FA] dark:hover:bg-slate-800/60 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                <span className={active ? 'text-brand-600 dark:text-brand-300' : 'text-[#6B7280]'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* TRILHAS ATIVAS */}
      <div className="mb-6 flex-1 overflow-y-auto">
        <p className="px-3 mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] dark:text-slate-500">
          Trilhas Ativas
        </p>
        <div className="space-y-1.5">
          {allTracks.map((track, idx) => {
            const stats = getTrackStats(track);
            const dotClasses = [
              'bg-brand-600',
              'bg-brand-500',
              'bg-brand-400',
              'bg-brand-700',
              'bg-brand-300',
            ];
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => {
                  onSelectTrack(track.id);
                  onCloseMobile();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#F5F6FA] dark:hover:bg-slate-800/60 transition-colors text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClasses[idx % dotClasses.length]}`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111827] dark:text-slate-200 truncate">
                      {track.shortTag}
                    </p>
                    <p className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                      {stats.completed}/{stats.total} tópicos
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-brand-600 dark:text-brand-300 shrink-0">
                  {stats.percent}%
                </span>
              </button>
            );
          })}
        </div>

        {/* CURSOS LOCAIS */}
        {courses.length > 0 && (
          <div className="mt-5">
            <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] dark:text-slate-500">
              Cursos Locais
            </p>
            <div className="space-y-1.5">
              {courses.map((course) => {
                const cm = getCourseMetrics(course);
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => {
                      onSelectCourse?.(course.id);
                      onSelectTab('courses');
                      onCloseMobile();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#F5F6FA] dark:hover:bg-slate-800/60 transition-colors text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-emerald-500" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111827] dark:text-slate-200 truncate">
                          {course.name}
                        </p>
                        <p className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                          {cm.completedLessons}/{cm.totalLessons} aulas
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-brand-600 dark:text-brand-300 shrink-0">
                      {cm.percent}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* CONFIGURAÇÕES */}
      <div className="pt-4 border-t border-borderSubtle dark:border-slate-800/80">
        <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] dark:text-slate-500">
          Configurações
        </p>
        <nav className="space-y-1">
          {footerNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'text-brand-600 bg-brand-50 dark:bg-brand-900/30 dark:text-brand-300'
                    : 'text-[#4B5563] dark:text-slate-400 hover:bg-[#F5F6FA] dark:hover:bg-slate-800/60'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[230px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile/Tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[250px] h-full shadow-2xl">{content}</div>
          <div className="flex-1 bg-black/40" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
};
