/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Trophy, 
  Tv, 
  Users, 
  User, 
  Calendar, 
  Activity, 
  LayoutDashboard, 
  Settings, 
  PlusCircle,
  HelpCircle,
  Clock
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onChangeTab: (tab: string) => void;
  onOpenTV: () => void;
  onQuickNewMatch: () => void;
  tournamentName: string;
}

export default function Sidebar({ 
  currentTab, 
  onChangeTab, 
  onOpenTV, 
  onQuickNewMatch,
  tournamentName 
}: SidebarProps) {
  
  const menuItems = [
    { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
    { id: 'teams', label: 'Seleções', icon: Users },
    { id: 'players', label: 'Jogadores', icon: User },
    { id: 'matches', label: 'Jogos', icon: Calendar },
    { id: 'live-game', label: 'Jogo Atual', icon: Activity },
    { id: 'next-game', label: 'Próximo Jogo', icon: Clock },
    { id: 'standings', label: 'Classificação', icon: Trophy },
    { id: 'scorers', label: 'Artilharia', icon: Trophy },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  return (
    <aside id="sidebar-container" className="bg-slate-950/40 border-r border-white/5 h-screen w-64 fixed left-0 top-0 flex flex-col z-20 backdrop-blur-md transition-all duration-300">
      {/* Brand Header */}
      <div id="sidebar-brand" className="p-4 pb-2 flex flex-col items-center border-b border-white/5 bg-slate-900/20">
        <div id="brand-image-logo" className="flex items-center justify-center max-h-24 w-full overflow-hidden">
          <img 
            src="/logoigreja.png" 
            alt="Logo" 
            className="h-14 w-auto object-contain select-none filter drop-shadow-[0_0_8px_rgba(0,38,217,0.25)]"
            onError={(e) => {
              // Graceful fallback to SVG if the image runs into load issue
              const target = e.currentTarget;
              target.style.display = 'none';
              const fallback = document.getElementById('sidebar-fallback-svg');
              if (fallback) fallback.classList.remove('hidden');
            }}
          />
          <svg id="sidebar-fallback-svg" className="w-14 h-14 drop-shadow-[0_0_12px_rgba(0,38,217,0.3)] animate-pulse hidden" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ animationDuration: '4s' }}>
            <circle cx="50" cy="50" r="44" stroke="#0026D9" strokeWidth="8" />
            <path d="M26 65 L44 35 H48 L54 48 L60 35 H64 L82 65" stroke="#0026D9" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M38 52 H68" stroke="#0026D9" strokeWidth="8" strokeLinecap="round" />
          </svg>
        </div>
        <div className="flex items-center justify-center -mt-1 w-full px-4">
          <img 
            src="/bravo.png"
            alt="Bravo" 
            className="h-16 w-auto object-contain select-none"
            onError={(e) => {
              // If image fails, fallback to title text block gracefully
              const target = e.currentTarget;
              target.style.display = 'none';
              const textFallback = document.getElementById('brand-title-fallback');
              if (textFallback) textFallback.classList.remove('hidden');
            }}
          />
          <h1 id="brand-title-fallback" className="hidden font-headline font-black tracking-widest uppercase italic text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-blue-500 text-xl text-center">
            BRAVOS
          </h1>
        </div>
        <div className="text-center -mt-4.5 pb-1 relative z-10 w-full select-none">
          <span className="font-headline font-black tracking-[0.45em] uppercase italic text-white text-[11px] drop-shadow-[0_0_8px_rgba(255,255,255,0.4)] pl-[0.45em] inline-block animate-pulse" style={{ animationDuration: '3s' }}>
            PIEDADE
          </span>
        </div>
      </div>

      {/* Navigation List */}
      <div id="sidebar-nav" className="flex-1 overflow-y-auto py-6 px-3">
        <div className="text-[10px] uppercase font-bold text-slate-500 mb-2 ml-3 tracking-widest">Menu Principal</div>
        <ul className="flex flex-col gap-1">
          {menuItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = currentTab === item.id;
            
            // Exibimos a aba sob os estilos da Immersive UI
            return (
              <li key={item.id} id={`menu-item-${item.id}`}>
                <button
                  id={`btn-menu-${item.id}`}
                  onClick={() => onChangeTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-left font-medium transition-all duration-200 group ${
                    isActive
                      ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <IconComponent 
                    className={`w-5 h-5 transition-transform duration-200 group-hover:scale-105 ${
                      isActive ? 'text-blue-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`} 
                  />
                  <span className="text-sm font-medium">
                    {item.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Footer Settings & Quick actions */}
      <div id="sidebar-footer" className="p-4 mt-auto border-t border-white/5 bg-slate-950/80">
        <button
          id="btn-sidebar-quick-match"
          onClick={onQuickNewMatch}
          className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-headline text-xs font-black uppercase italic tracking-wider rounded-xl hover:shadow-lg hover:shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          Novo Jogo
        </button>
      </div>
    </aside>
  );
}
