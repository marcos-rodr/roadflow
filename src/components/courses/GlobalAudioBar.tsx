import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Headphones,
  ListMusic,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useCourses } from '../../context/CourseContext';
import { formatDuration } from '../../utils/courseScanner';

const AUDIO_RATES = [0.75, 1, 1.25, 1.5, 1.75];

export const GlobalAudioBar: React.FC = () => {
  const {
    audioState,
    toggleGlobalAudioPlay,
    nextGlobalAudio,
    prevGlobalAudio,
    selectQueueIndex,
    removeQueueIndex,
    clearAudioQueue,
    seekGlobalAudio,
    setGlobalAudioVolume,
    setGlobalAudioRate,
    toggleGlobalAudioLoop,
  } = useCourses();

  const [showQueue, setShowQueue] = useState(false);
  const [minimized, setMinimized] = useState(false);

  if (audioState.queue.length === 0 || audioState.currentIndex < 0) {
    return null;
  }

  const current = audioState.queue[audioState.currentIndex];
  if (!current) return null;

  const cycleRate = () => {
    const idx = AUDIO_RATES.indexOf(audioState.playbackRate);
    const next = AUDIO_RATES[(idx + 1) % AUDIO_RATES.length];
    setGlobalAudioRate(next);
  };

  if (minimized) {
    return (
      <div className="fixed bottom-20 md:bottom-4 right-4 z-40">
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-brand-600 text-white shadow-lg hover:bg-brand-700 transition-all text-xs font-bold"
        >
          <Headphones className="w-4 h-4" />
          <span className="max-w-[160px] truncate">{current.displayName}</span>
          <ChevronUp className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-16 md:bottom-0 inset-x-0 lg:left-[230px] z-40 px-3 sm:px-5 pb-3 pointer-events-none">
      <div className="max-w-5xl mx-auto pointer-events-auto relative">
        {/* Queue Popover */}
        {showQueue && (
          <div className="mb-2 bg-white dark:bg-[#171422] rounded-2xl shadow-2xl border border-borderSubtle dark:border-slate-800 p-4 max-h-72 flex flex-col">
            <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-borderSubtle dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ListMusic className="w-4 h-4 text-brand-600" />
                <h4 className="text-xs font-bold text-[#111827] dark:text-white">
                  Playlist de Áudio ({audioState.queue.length})
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearAudioQueue}
                  className="text-[11px] font-semibold text-rose-500 hover:underline"
                >
                  Limpar fila
                </button>
                <button
                  type="button"
                  onClick={() => setShowQueue(false)}
                  className="p-1 rounded-lg text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto space-y-1 pr-1">
              {audioState.queue.map((item, idx) => {
                const isActive = idx === audioState.currentIndex;
                return (
                  <div
                    key={`${item.fileId}-${idx}`}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                      isActive
                        ? 'bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-200 font-bold'
                        : 'hover:bg-[#F5F6FA] dark:hover:bg-slate-800/70 text-[#374151] dark:text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectQueueIndex(idx)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    >
                      <span className="text-[10px] w-4 text-center opacity-70">{idx + 1}</span>
                      <div className="min-w-0">
                        <p className="truncate">{item.displayName}</p>
                        <p className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                          {item.stageName} · {item.moduleName}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQueueIndex(idx)}
                      className="p-1 rounded-lg text-[#9CA3AF] hover:text-rose-500 shrink-0"
                      title="Remover da fila"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Bar */}
        <div className="bg-white/95 dark:bg-[#171422]/95 backdrop-blur-md rounded-2xl shadow-2xl border border-borderSubtle dark:border-slate-800 px-4 py-2.5 flex flex-col gap-2">
          {audioState.error && (
            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {audioState.error}
            </p>
          )}

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            {/* Track Info */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#111827] dark:text-white truncate">
                  {current.displayName}
                </p>
                <p className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                  {current.moduleName} · {current.stageName}
                </p>
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={prevGlobalAudio}
                className="p-1.5 rounded-lg text-[#4B5563] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Anterior"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleGlobalAudioPlay}
                className="w-9 h-9 rounded-full bg-brand-600 hover:bg-brand-700 text-white flex items-center justify-center shadow-sm transition-transform active:scale-95"
                title={audioState.isPlaying ? 'Pausar' : 'Reproduzir'}
              >
                {audioState.isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={nextGlobalAudio}
                className="p-1.5 rounded-lg text-[#4B5563] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Próximo"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            {/* Secondary Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={cycleRate}
                className="px-2 py-1 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 text-[11px] font-bold text-[#4B5563] dark:text-slate-200 hover:text-brand-600"
                title="Velocidade do áudio"
              >
                {audioState.playbackRate}x
              </button>

              <button
                type="button"
                onClick={toggleGlobalAudioLoop}
                className={`p-1.5 rounded-lg transition-colors ${
                  audioState.loop
                    ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200'
                    : 'text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Repetir faixa"
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>

              <div className="hidden md:flex items-center gap-1.5 px-1">
                <Volume2 className="w-3.5 h-3.5 text-[#6B7280]" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioState.volume}
                  onChange={(e) => setGlobalAudioVolume(Number(e.target.value))}
                  className="w-16 accent-brand-600 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowQueue((s) => !s)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  showQueue
                    ? 'bg-brand-600 text-white'
                    : 'bg-[#F5F6FA] dark:bg-slate-800 text-[#4B5563] dark:text-slate-300'
                }`}
                title="Fila de reprodução"
              >
                <ListMusic className="w-3.5 h-3.5" />
                <span>{audioState.queue.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setMinimized(true)}
                className="p-1.5 rounded-lg text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Minimizar player"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Seek Bar */}
          <div className="flex items-center gap-2 text-[10px] font-mono text-[#6B7280] dark:text-slate-400">
            <span className="w-9 text-right">{formatDuration(audioState.currentTime)}</span>
            <input
              type="range"
              min={0}
              max={audioState.duration || 100}
              step={1}
              value={Math.min(audioState.currentTime, audioState.duration || 100)}
              onChange={(e) => seekGlobalAudio(Number(e.target.value))}
              className="flex-1 h-1.5 accent-brand-600 cursor-pointer"
            />
            <span className="w-9">{formatDuration(audioState.duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
