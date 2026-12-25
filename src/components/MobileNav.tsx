import React from 'react';
import { Activity, Home, Map, Search, User } from 'lucide-react';
import type { NavTab } from './LeftSidebar';

interface MobileNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onFocusSearch: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeTab,
  onSelectTab,
  onFocusSearch,
}) => {
  const items: { id: string; label: string; icon: React.ReactNode; onClick: () => void; active: boolean }[] = [
    {
      id: 'home',
      label: 'Início',
      icon: <Home className="w-5 h-5" />,
      onClick: () => onSelectTab('dashboard'),
      active: activeTab === 'dashboard',
    },
    {
      id: 'tracks',
      label: 'Trilhas',
      icon: <Map className="w-5 h-5" />,
      onClick: () => onSelectTab('tracks'),
      active: activeTab === 'tracks',
    },
    {
      id: 'progress',
      label: 'Progresso',
      icon: <Activity className="w-5 h-5" />,
      onClick: () => onSelectTab('progress'),
      active: activeTab === 'progress',
    },
    {
      id: 'search',
      label: 'Busca',
      icon: <Search className="w-5 h-5" />,
      onClick: () => {
        onSelectTab('dashboard');
        onFocusSearch();
      },
      active: false,
    },
    {
      id: 'profile',
      label: 'Perfil',
      icon: <User className="w-5 h-5" />,
      onClick: () => onSelectTab('backup'),
      active: activeTab === 'backup' || activeTab === 'settings',
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#171422]/95 backdrop-blur-md border-t border-borderSubtle dark:border-slate-800 px-2 py-1.5 flex items-center justify-around">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onClick}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] rounded-xl text-[10px] font-semibold transition-colors ${
            item.active
              ? 'text-brand-600 dark:text-brand-300'
              : 'text-[#6B7280] dark:text-slate-400'
          }`}
        >
          {item.icon}
          <span className="mt-0.5">{item.label}</span>
        </button>
      ))}
    </nav>
  );
};
