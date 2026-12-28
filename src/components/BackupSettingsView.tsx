import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Palette,
  RotateCcw,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { daysSince } from '../utils/date';
import {
  exportCsvReport,
  exportMarkdownReport,
  validateBackupJson,
  type BackupValidationResult,
} from '../utils/export';
import { ThemeGrid } from './ThemeSelector';

export const BackupSettingsView: React.FC<{ mode: 'settings' | 'backup' }> = ({ mode }) => {
  const {
    state,
    allTracks,
    snapshots,
    updateProfile,
    triggerManualBackup,
    applyImportedBackup,
    restoreFromSnapshot,
    resetAllProgress,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<BackupValidationResult | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const daysWithoutBackup = daysSince(state.lastManualBackupAt);
  const showBackupReminder = daysWithoutBackup === null || daysWithoutBackup >= 7;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = validateBackupJson(String(reader.result));
      setImportPreview(res);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateProfile({ avatarBase64: String(reader.result) });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      {/* Discreet notice for file:// standalone mode */}
      {isFileProtocol && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Você está executando o modo <strong>arquivo único (file://)</strong>. Para melhor
            estabilidade de armazenamento offline, cache PWA e acesso pelo celular na rede Wi-Fi,
            recomendamos iniciar via <code>iniciar.sh</code> (Linux) ou <code>iniciar.bat</code>{' '}
            (Windows).
          </span>
        </div>
      )}

      {/* Backup reminder banner */}
      {showBackupReminder && (
        <div className="theme-callout flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl">
          <div className="text-xs font-medium">
            <strong>Lembrete de Backup:</strong>{' '}
            {daysWithoutBackup === null
              ? 'Você ainda não exportou um backup manual neste dispositivo.'
              : `Já faz ${daysWithoutBackup} dias desde o último backup manual.`}
          </div>
          <button
            type="button"
            onClick={triggerManualBackup}
            className="px-3.5 py-1.5 rounded-full bg-brand-600 text-white text-xs font-bold hover:bg-brand-700"
          >
            Exportar Agora (.json)
          </button>
        </div>
      )}

      {mode === 'settings' && (
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-6 shadow-card border border-borderSubtle dark:border-slate-800/80 space-y-5">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-brand-600" />
            <h2 className="text-base font-bold text-[#111827] dark:text-white">
              Perfil & Preferências
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                Seu Nome
              </span>
              <input
                type="text"
                value={state.profile.name}
                onChange={(e) => updateProfile({ name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                Subtítulo / Frase
              </span>
              <input
                type="text"
                value={state.profile.subtitle}
                onChange={(e) => updateProfile({ subtitle: e.target.value })}
                className="mt-1 w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                Meta Diária (minutos)
              </span>
              <input
                type="number"
                min={5}
                value={state.profile.dailyGoalMinutes}
                onChange={(e) => updateProfile({ dailyGoalMinutes: Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                Meta Diária (tópicos)
              </span>
              <input
                type="number"
                min={1}
                value={state.profile.dailyGoalTopics}
                onChange={(e) => updateProfile({ dailyGoalTopics: Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-borderSubtle dark:border-slate-800">
            <div className="flex items-center gap-3">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold hover:bg-brand-50 hover:text-brand-700"
              >
                Carregar Foto Local (Offline)
              </button>
              {state.profile.avatarBase64 && (
                <button
                  type="button"
                  onClick={() => updateProfile({ avatarBase64: undefined })}
                  className="text-xs text-red-500 hover:underline"
                >
                  Remover Foto
                </button>
              )}
            </div>

            <div className="text-xs text-[#6B7280] dark:text-slate-400">
              Escolha um tema na seção abaixo
            </div>
          </div>

          {/* VS Code-inspired Theme Selector */}
          <div className="pt-4 border-t border-borderSubtle dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-brand-600" />
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                Temas & Aparência (Inspirado no VS Code)
              </h3>
            </div>
            <ThemeGrid />
          </div>
        </div>
      )}

      {/* Backup & Restore Card */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-6 shadow-card border border-borderSubtle dark:border-slate-800/80 space-y-5">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-brand-600" />
          <h2 className="text-base font-bold text-[#111827] dark:text-white">
            Backup, Restauração & Exportação
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={triggerManualBackup}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 transition-colors"
          >
            <Download className="w-4 h-4" /> Exportar JSON Completo
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200 text-xs font-bold hover:bg-brand-200 transition-colors"
          >
            <Upload className="w-4 h-4" /> Importar Backup JSON
          </button>

          <button
            type="button"
            onClick={() => exportMarkdownReport(allTracks, state)}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800 text-[#111827] dark:text-slate-200 text-xs font-bold hover:border-brand-300 border border-transparent"
          >
            <FileText className="w-4 h-4" /> Relatório Markdown
          </button>

          <button
            type="button"
            onClick={() => exportCsvReport(allTracks, state)}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800 text-[#111827] dark:text-slate-200 text-xs font-bold hover:border-brand-300 border border-transparent"
          >
            <FileSpreadsheet className="w-4 h-4" /> Exportar CSV
          </button>
        </div>

        {/* Import preview */}
        {importPreview && (
          <div className="p-4 rounded-2xl bg-[#F5F6FA] dark:bg-slate-800/70 border border-brand-200 dark:border-brand-800 space-y-3">
            {!importPreview.valid || !importPreview.state ? (
              <p className="text-xs font-semibold text-red-600">{importPreview.error}</p>
            ) : (
              <>
                <h4 className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                  Pré-visualização do Backup
                </h4>
                <p className="text-xs text-[#374151] dark:text-slate-300">
                  <strong>{importPreview.summary?.completedTopics}</strong> tópicos concluídos,{' '}
                  <strong>{importPreview.summary?.studyingTopics}</strong> estudando,{' '}
                  <strong>{importPreview.summary?.activeDays}</strong> dias de histórico,{' '}
                  <strong>{importPreview.summary?.tasksCount}</strong> tarefas e{' '}
                  <strong>{importPreview.summary?.customTracksCount}</strong> trilhas customizadas.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await applyImportedBackup(importPreview.state!, 'merge');
                      setImportPreview(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700"
                  >
                    Mesclar (manter mais recente)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await applyImportedBackup(importPreview.state!, 'replace');
                      setImportPreview(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#111827] text-white text-xs font-bold hover:bg-black"
                  >
                    Substituir Tudo
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-[#6B7280]"
                  >
                    Cancelar
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Auto-snapshots */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 flex items-center gap-1.5 mb-2.5">
            <History className="w-3.5 h-3.5" /> Snapshots Automáticos (IndexedDB)
          </h3>
          {snapshots.length === 0 ? (
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              Snapshots são criados automaticamente antes de importações ou reset.
            </p>
          ) : (
            <div className="space-y-2">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/50 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#111827] dark:text-slate-200">
                      {snap.reason}
                    </span>
                    <span className="text-[#6B7280] ml-2">
                      {new Date(snap.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => restoreFromSnapshot(snap)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-100 text-brand-700 font-semibold hover:bg-brand-200"
                  >
                    <RotateCcw className="w-3 h-3" /> Restaurar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Safe Reset */}
        <div className="pt-4 border-t border-borderSubtle dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-red-600">Zona de Reset Seguro</p>
            <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
              Zera progresso, notas e histórico (um snapshot automático é salvo antes).
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Zerar Progresso
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await resetAllProgress();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
              >
                Confirmar Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-xs text-[#6B7280]"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
