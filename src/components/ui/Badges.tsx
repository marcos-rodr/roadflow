import React from 'react';
import type { Classification, ResourceType } from '../../types/roadmap';
import type { TopicStatus } from '../../types/state';

export const ClassificationBadge: React.FC<{ classification: Classification }> = ({
  classification,
}) => {
  const styles: Record<Classification, string> = {
    Recomendado:
      'bg-brand-600 text-white dark:bg-brand-500',
    Alternativa:
      'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200',
    'Ordem Livre':
      'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    'Tópico Geral':
      'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${styles[classification]}`}
    >
      {classification}
    </span>
  );
};

export const ResourceTypeBadge: React.FC<{ type: ResourceType }> = ({ type }) => {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50 whitespace-nowrap">
      {type}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: TopicStatus }> = ({ status }) => {
  const config: Record<TopicStatus, { label: string; cls: string }> = {
    pending: {
      label: 'Pendente',
      cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
    studying: {
      label: 'Estudando',
      cls: 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300',
    },
    completed: {
      label: 'Concluído',
      cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    },
    review: {
      label: 'Revisar',
      cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    },
  };

  const { label, cls } = config[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${cls}`}>
      {label}
    </span>
  );
};

export const TrackTagPill: React.FC<{ tag: string }> = ({ tag }) => (
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200 whitespace-nowrap">
    {tag}
  </span>
);
