import React, { useState } from 'react';
import { CheckCircle2, Clock, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTodayKey } from '../utils/date';

export const TimerModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    allTracks,
    timer,
    startTimer,
    pauseTimer,
    resetTimer,
    switchTimerMode,
    finishTimerSession,
    logActivity,
  } = useApp();

  const [trackId, setTrackId] = useState(timer.activeTrackId || allTracks[0]?.id || 'frontend');
  const [quickMins, setQuickMins] = useState(30);

  const mins = Math.floor(timer.secondsLeft / 60);
  const secs = timer.secondsLeft % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-[#1E1A2D] rounded-2xl p-6 w-full max-w-md shadow-2xl border border-borderSubtle dark:border-slate-700 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#111827] dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand-600" /> Timer Pomodoro & Check-in
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-2 bg-[#F5F6FA] dark:bg-slate-800 p-1 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => switchTimerMode('focus')}
            className={`flex-1 py-2 rounded-lg font-bold ${
              timer.mode === 'focus'
                ? 'bg-white dark:bg-slate-700 text-brand-600 shadow-xs'
                : 'text-[#6B7280]'
            }`}
          >
            Foco (25 min)
          </button>
          <button
            type="button"
            onClick={() => switchTimerMode('break')}
            className={`flex-1 py-2 rounded-lg font-bold ${
              timer.mode === 'break'
                ? 'bg-white dark:bg-slate-700 text-brand-600 shadow-xs'
                : 'text-[#6B7280]'
            }`}
          >
            Pausa (5 min)
          </button>
        </div>

        {/* Clock Display */}
        <div className="text-center py-4">
          <div className="text-5xl font-extrabold font-mono text-brand-600 dark:text-brand-300 tracking-tight">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          <div className="mt-4 flex items-center justify-center gap-3">
            {timer.running ? (
              <button
                type="button"
                onClick={pauseTimer}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-500 text-white text-xs font-bold hover:bg-amber-600"
              >
                <Pause className="w-4 h-4" /> Pausar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startTimer(undefined, trackId)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand-600 text-white text-xs font-bold hover:bg-brand-700"
              >
                <Play className="w-4 h-4" /> Iniciar
              </button>
            )}
            <button
              type="button"
              onClick={() => resetTimer()}
              className="p-2.5 rounded-full border border-borderSubtle dark:border-slate-700 text-[#6B7280] hover:text-brand-600"
              title="Reiniciar"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                finishTimerSession();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-4 h-4" /> Salvar
            </button>
          </div>
        </div>

        {/* Quick Check-in */}
        <div className="pt-4 border-t border-borderSubtle dark:border-slate-800 space-y-3">
          <p className="text-xs font-bold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider">
            Check-in Manual Rápido
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
              className="flex-1 rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
            >
              {allTracks.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={5}
              max={360}
              value={quickMins}
              onChange={(e) => setQuickMins(Number(e.target.value))}
              className="w-16 rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-2.5 py-2 text-xs"
            />
            <span className="text-xs text-[#6B7280]">min</span>
            <button
              type="button"
              onClick={() => {
                logActivity(getTodayKey(), trackId, { minutes: quickMins, sessions: 1 });
                onClose();
              }}
              className="px-3.5 py-2 rounded-xl bg-[#111827] text-white text-xs font-bold hover:bg-black"
            >
              Registrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
