import React, { useRef, useState } from 'react';
import { Menu, Search, SlidersHorizontal, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { CourseProvider, useCourses } from './context/CourseContext';
import type { RoadmapTopic, RoadmapTrack } from './types/roadmap';
import { LeftSidebar, type NavTab } from './components/LeftSidebar';
import { RightSidebar } from './components/RightSidebar';
import { MobileNav } from './components/MobileNav';
import { DashboardView } from './components/DashboardView';
import { TracksView } from './components/TracksView';
import { CoursesView } from './components/courses/CoursesView';
import { GlobalAudioBar } from './components/courses/GlobalAudioBar';
import { ProgressView } from './components/ProgressView';
import { TasksView } from './components/TasksView';
import { NotesView } from './components/NotesView';
import { BackupSettingsView } from './components/BackupSettingsView';
import { TopicDrawer } from './components/TopicDrawer';
import { TimerModal } from './components/TimerModal';
import { SparkleLogo } from './components/ui/SparkleLogo';

const MainShell: React.FC = () => {
  const { loaded, allTracks } = useApp();
  const { setActiveCourseId, audioState } = useCourses();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedTrackId, setSelectedTrackId] = useState<string>('frontend');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterTrack, setFilterTrack] = useState('all');
  const [filterClassification, setFilterClassification] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [activeTopic, setActiveTopic] = useState<{
    topic: RoadmapTopic;
    track: RoadmapTrack;
    blockTitle: string;
  } | null>(null);
  const [showTimerModal, setShowTimerModal] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleOpenTrack = (trackId: string) => {
    setSelectedTrackId(trackId);
    setActiveTab('tracks');
  };

  const handleOpenCourse = (courseId: string) => {
    setActiveCourseId(courseId);
    setActiveTab('courses');
  };

  const hasAudioBar = audioState.queue.length > 0 && audioState.currentIndex >= 0;

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas dark:bg-[#0F0D15]">
        <div className="flex flex-col items-center gap-3">
          <SparkleLogo size={44} />
          <p className="text-sm font-semibold text-[#6B7280]">Carregando RoadFlow...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen bg-canvas dark:bg-[#0F0D15] text-[#111827] dark:text-slate-100 flex flex-col lg:flex-row ${
        hasAudioBar ? 'pb-36 md:pb-24' : 'pb-16 md:pb-0'
      }`}
    >
      {/* Left Sidebar */}
      <LeftSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onSelectTrack={handleOpenTrack}
        onSelectCourse={handleOpenCourse}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Center + Right wrapper */}
      <div className="flex-1 flex flex-col xl:flex-row min-w-0">
        {/* Center Fluid Column */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 space-y-6">
          {/* Top Search & Filter Bar */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2.5 rounded-2xl bg-white dark:bg-[#171422] border border-borderSubtle dark:border-slate-800 shadow-card"
                aria-label="Abrir menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeTab === 'courses'
                      ? 'Buscar etapa, módulo, aula, PDF ou áudio no curso...'
                      : 'Buscar tópico, tecnologia, comando ou recurso...'
                  }
                  className="w-full pl-11 pr-10 py-3 rounded-2xl bg-white dark:bg-[#171422] border border-borderSubtle dark:border-slate-800 shadow-card text-sm text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9CA3AF] hover:text-[#111827]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowFilters((s) => !s)}
                title="Filtros combinados"
                className={`p-3 rounded-2xl border shadow-card transition-colors ${
                  showFilters ||
                  filterTrack !== 'all' ||
                  filterClassification !== 'all' ||
                  filterStatus !== 'all'
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white dark:bg-[#171422] text-[#4B5563] dark:text-slate-300 border-borderSubtle dark:border-slate-800 hover:border-brand-400'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>

            {/* Expandable Filter Bar */}
            {showFilters && (
              <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={filterTrack}
                  onChange={(e) => setFilterTrack(e.target.value)}
                  className="rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">Todas as Trilhas</option>
                  {allTracks.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterClassification}
                  onChange={(e) => setFilterClassification(e.target.value)}
                  className="rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">Todas as Classificações</option>
                  <option value="Recomendado">Recomendado</option>
                  <option value="Alternativa">Alternativa</option>
                  <option value="Ordem Livre">Ordem Livre</option>
                  <option value="Tópico Geral">Tópico Geral</option>
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">Todos os Status</option>
                  <option value="pending">Pendente</option>
                  <option value="studying">Estudando</option>
                  <option value="completed">Concluído</option>
                  <option value="review">Revisar</option>
                </select>
              </div>
            )}
          </div>

          {/* Active View */}
          {activeTab === 'dashboard' && (
            <DashboardView
              searchQuery={searchQuery}
              filterTrack={filterTrack}
              filterClassification={filterClassification}
              filterStatus={filterStatus}
              onOpenTopic={setActiveTopic}
              onOpenTrack={handleOpenTrack}
              onOpenCourse={handleOpenCourse}
            />
          )}

          {activeTab === 'tracks' && (
            <TracksView
              selectedTrackId={selectedTrackId}
              onSelectTrackId={setSelectedTrackId}
              searchQuery={searchQuery}
              filterClassification={filterClassification}
              filterStatus={filterStatus}
              onOpenTopic={setActiveTopic}
            />
          )}

          {activeTab === 'courses' && <CoursesView searchQuery={searchQuery} />}

          {activeTab === 'progress' && <ProgressView />}

          {activeTab === 'tasks' && <TasksView onOpenTopic={setActiveTopic} />}

          {activeTab === 'notes' && (
            <NotesView searchQuery={searchQuery} onOpenTopic={setActiveTopic} />
          )}

          {(activeTab === 'settings' || activeTab === 'backup') && (
            <BackupSettingsView mode={activeTab} />
          )}
        </main>

        {/* Right Sidebar (hidden on courses tab for full player / Dual PDF+Audio width) */}
        {activeTab !== 'courses' && (
          <RightSidebar
            onOpenTrack={handleOpenTrack}
            onSeeAllTracks={() => setActiveTab('tracks')}
            onOpenBackup={() => setActiveTab('backup')}
            onOpenTimerModal={() => setShowTimerModal(true)}
          />
        )}
      </div>

      {/* Global Persistent Audio Player */}
      <GlobalAudioBar />

      {/* Mobile Bottom Nav */}
      <MobileNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onFocusSearch={() => searchInputRef.current?.focus()}
      />

      {/* Topic Drawer */}
      {activeTopic && (
        <TopicDrawer
          topic={activeTopic.topic}
          track={activeTopic.track}
          blockTitle={activeTopic.blockTitle}
          onClose={() => setActiveTopic(null)}
        />
      )}

      {/* Timer Modal */}
      {showTimerModal && <TimerModal onClose={() => setShowTimerModal(false)} />}
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <CourseProvider>
        <MainShell />
      </CourseProvider>
    </AppProvider>
  );
}

export default App;
