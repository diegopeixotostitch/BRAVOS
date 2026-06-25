/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import TeamsView from './components/TeamsView';
import PlayersView from './components/PlayersView';
import MatchesView from './components/MatchesView';
import LiveGameControl from './components/LiveGameControl';
import StandingsView from './components/StandingsView';
import ScorersView from './components/ScorersView';
import SettingsView from './components/SettingsView';
import TVView from './components/TVView';

import { Team, Player, Match, Goal, MatchCard } from './types';
import { Calendar, Users, Trophy, Tv, HelpCircle, Clock, Award, PlayCircle, Info, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { calculateStandings, calculateTopScorers } from './utils/calculations';

export default function App() {
  // Controle de rota principal (SPA simples via Hash)
  const [isTV, setIsTV] = useState(false);
  const [currentTab, setCurrentTab] = useState('dashboard');

  // Estado para diálogos customizados (Substitutos de alert/confirm)
  const [customDialog, setCustomDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'alert' | 'confirm';
    onConfirm: () => void;
    onCancel?: () => void;
  } | null>(null);

  // Estado para notificações Toast (temporárias) na tela de operação
  const [toasts, setToasts] = useState<{
    id: string;
    message: string;
    type: 'success' | 'error' | 'info' | 'warning';
  }[]>([]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    
    // Remover automaticamente após 3 segundos
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  const showAlert = (title: string, message: string, onConfirm?: () => void) => {
    setCustomDialog({
      isOpen: true,
      title,
      message,
      type: 'alert',
      onConfirm: () => {
        setCustomDialog(null);
        if (onConfirm) onConfirm();
      }
    });
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void, onCancel?: () => void) => {
    setCustomDialog({
      isOpen: true,
      title,
      message,
      type: 'confirm',
      onConfirm: () => {
        setCustomDialog(null);
        onConfirm();
      },
      onCancel: () => {
        setCustomDialog(null);
        if (onCancel) onCancel();
      }
    });
  };

  useEffect(() => {
    if (customDialog?.isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [customDialog]);

  // Dados das tabelas locais
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [cards, setCards] = useState<MatchCard[]>([]);

  // Configurações unificadas de TV de Símula
  const [tvMode, setTvMode] = useState<'live' | 'next' | 'matches' | 'standings' | 'scorers'>('live');
  const [autoRotate, setAutoRotate] = useState(false);
  const [rotateInterval, setRotateInterval] = useState(15);
  const [tournamentName, setTournamentName] = useState('Futebol dos Bravos - PIEDADE');
  const [tvTheme, setTvTheme] = useState<string>('neon_cyber');

  // Buscar dados consolidados do backend
  const fetchData = async () => {
    try {
      const ts = Date.now();
      const [resTeams, resPlayers, resMatches, resGoals, resCards, resSettings] = await Promise.all([
        fetch(`/api/teams?_t=${ts}`).then(r => r.json()),
        fetch(`/api/players?_t=${ts}`).then(r => r.json()),
        fetch(`/api/matches?_t=${ts}`).then(r => r.json()),
        fetch(`/api/goals?_t=${ts}`).then(r => r.json()),
        fetch(`/api/cards?_t=${ts}`).then(r => r.json()),
        fetch(`/api/settings?_t=${ts}`).then(r => r.json())
      ]);

      setTeams(resTeams);
      setPlayers(resPlayers);
      setMatches(resMatches);
      setGoals(resGoals);
      setCards(resCards);

      if (resSettings && Array.isArray(resSettings)) {
        const m = resSettings.find((s: any) => s.key === 'tv_mode')?.value || 'live';
        const r = resSettings.find((s: any) => s.key === 'tv_auto_rotate')?.value === 'true';
        const i = Number(resSettings.find((s: any) => s.key === 'tv_rotate_interval')?.value || '15');
        const tName = resSettings.find((s: any) => s.key === 'tournament_name')?.value || 'Futebol dos Bravos - PIEDADE';
        const theme = resSettings.find((s: any) => s.key === 'tv_theme')?.value || 'neon_cyber';

        setTvMode(m as any);
        setAutoRotate(r);
        setRotateInterval(i);
        setTournamentName(tName);
        setTvTheme(theme);
      }
    } catch (e) {
      console.error('Error fetching database data', e);
    }
  };

  // Sincronizar em tempo real via Server-Sent Events (SSE)
  useEffect(() => {
    // Carregar inicialmente
    fetchData();

    // Ouvinte SSE
    const eventSource = new EventSource('/api/tv/events');

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'init') {
          const { teams, players, matches, goals, settings, cards: cardsData } = payload.data;
          setTeams(teams);
          setPlayers(players);
          setMatches(matches);
          setGoals(goals);
          setCards(cardsData || []);

          const m = settings.find((s: any) => s.key === 'tv_mode')?.value || 'live';
          const r = settings.find((s: any) => s.key === 'tv_auto_rotate')?.value === 'true';
          const i = Number(settings.find((s: any) => s.key === 'tv_rotate_interval')?.value || '15');
          const tName = settings.find((s: any) => s.key === 'tournament_name')?.value || 'Futebol dos Bravos - PIEDADE';
          const theme = settings.find((s: any) => s.key === 'tv_theme')?.value || 'neon_cyber';

          setTvMode(m);
          setAutoRotate(r);
          setRotateInterval(i);
          setTournamentName(tName);
          setTvTheme(theme);
        } else {
          // Recarregar dados das APIs REST locais para manter sincronismo absoluto
          fetchData();
        }
      } catch (err) {
        console.error('SSE data decode error', err);
      }
    };

    return () => {
      eventSource.close();
    };
  }, []);

  // Monitorar mudança de hash URL para rotear SPA
  useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash;
      setIsTV(hash.includes('/tv') || window.location.search.includes('view=tv'));
    };

    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // --- INTERAÇÕES DA DASHBOARD ---

  // Abrir tela da TV em nova tab de forma compatível
  const handleOpenTVTab = () => {
    const targetUrl = window.location.href.split(/[?#]/)[0] + '#/tv';
    const newTab = window.open(targetUrl, '_blank');
    if (!newTab || newTab.closed || typeof newTab.closed === 'undefined') {
      // Se bloqueado pelo iframe ou popup blocker, abre diretamente na aba atual
      window.location.hash = '#/tv';
    }
  };

  // Salvar/Editar Seleção e seu elenco associado
  const handleSaveTeam = async (teamData: Partial<Team> & { players: Player[] }) => {
    const isEdit = !!teamData.id;
    const url = isEdit ? `/api/teams/${teamData.id}` : '/api/teams';
    const method = isEdit ? 'PUT' : 'POST';

    // Disparar chamada
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(teamData)
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Erro ao processar as seleções.');
    }

    fetchData(); // Sincroniza
  };

  // Excluir Seleção
  const handleDeleteTeam = async (id: string, force: boolean = false) => {
    const res = await fetch(`/api/teams/${id}${force ? '?confirm=true' : ''}`, {
      method: 'DELETE'
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Falha ao remover seleção.');
    }

    fetchData();
  };

  // Salvar/Editar Confronto
  const handleSaveMatch = async (matchData: Partial<Match>) => {
    const isEdit = !!matchData.id;
    const url = isEdit ? `/api/matches/${matchData.id}` : '/api/matches';
    const method = isEdit ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(matchData)
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Erro ao salvar jogo.');
    }

    fetchData();
  };

  // Deletar Confronto
  const handleDeleteMatch = async (id: string) => {
    const res = await fetch(`/api/matches/${id}`, {
      method: 'DELETE'
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Falha ao deletar confronto.');
    }

    fetchData();
  };

  // Adicionar Jogador Isolado
  const handleAddPlayer = async (pData: Omit<Player, 'id' | 'created_at' | 'updated_at'>) => {
    const res = await fetch('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pData)
    });

    if (!res.ok) {
      throw new Error('Falha ao inserir novo atleta.');
    }

    fetchData();
  };

  // Editar Jogador Isolado
  const handleUpdatePlayer = async (id: string, data: Partial<Player>) => {
    const res = await fetch(`/api/players/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (!res.ok) {
      throw new Error('Falha ao atualizar atleta.');
    }

    fetchData();
  };

  // Deletar Jogador Isolado
  const handleDeletePlayer = async (id: string) => {
    const res = await fetch(`/api/players/${id}`, {
      method: 'DELETE'
    });

    if (!res.ok) {
      throw new Error('Erro ao demover jogador.');
    }

    fetchData();
  };

  // Adicionar Gol Súmula
  const handleAddGoal = async (gData: Omit<Goal, 'id' | 'created_at'>) => {
    const res = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(gData)
    });

    if (!res.ok) {
      throw new Error('Não foi possível somar gol de súmula.');
    }

    fetchData();
  };

  // Remover Gol Súmula
  const handleDeleteGoal = async (id: string) => {
    const res = await fetch(`/api/goals/${id}`, {
      method: 'DELETE'
    });

    if (!res.ok) {
      throw new Error('Não foi possível remover gol de súmula.');
    }

    fetchData();
  };

  // Salvar Alteração Manual Placar Confronto
  const handleSaveMatchScore = async (matchId: string, homeScore: number, awayScore: number) => {
    const match = matches.find(m => m.id === matchId);
    if (!match) return;

    const res = await fetch(`/api/matches/${matchId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...match,
        home_score: homeScore,
        away_score: awayScore
      })
    });

    if (!res.ok) {
      throw new Error('Não foi possível sincronizar o placar manual.');
    }

    fetchData();
  };

  // Finalizar Confronto Ativo
  const handleFinishMatch = async (matchId: string) => {
    const match = matches.find(m => m.id === matchId);
    if (!match) return;

    const res = await fetch(`/api/matches/${matchId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...match,
        status: 'finished',
        is_current_match: false
      })
    });

    if (!res.ok) {
      throw new Error('Erro de finalização de registro.');
    }

    fetchData();
  };

  // Configurações da TV
  const handleUpdateTVSettings = async (settings: {
    current_mode: 'live' | 'next' | 'matches' | 'standings' | 'scorers';
    auto_rotate: boolean;
    rotate_interval: number;
    tv_theme?: string;
  }) => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        settings: [
          { key: 'tv_mode', value: settings.current_mode },
          { key: 'tv_auto_rotate', value: String(settings.auto_rotate) },
          { key: 'tv_rotate_interval', value: String(settings.rotate_interval) },
          { key: 'tv_theme', value: settings.tv_theme || 'neon_cyber' }
        ]
      })
    });

    if (!res.ok) {
      throw new Error('Erro de salvamento de transmissão.');
    }

    fetchData();
  };

  // Cartões disciplinares
  const handleAddCard = async (cData: Omit<MatchCard, 'id' | 'created_at'>) => {
    const res = await fetch('/api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cData)
    });

    if (!res.ok) {
      throw new Error('Não foi possível lançar cartão disciplinar.');
    }

    fetchData();
  };

  const handleDeleteCard = async (id: string) => {
    const res = await fetch(`/api/cards/${id}`, {
      method: 'DELETE'
    });

    if (!res.ok) {
      throw new Error('Não foi possível reverter cartão disciplinar.');
    }

    fetchData();
  };

  // Semente SQLite local reset (padrão de fábrica)
  const handleResetDatabase = async () => {
    const now = new Date().toISOString();
    const payload = {
      teams: [],
      players: [],
      matches: [],
      goals: [],
      settings: [
        { id: 's_1', key: 'tv_mode', value: 'live' },
        { id: 's_2', key: 'tv_auto_rotate', value: 'false' },
        { id: 's_3', key: 'tv_rotate_interval', value: '15' },
        { id: 's_4', key: 'tournament_name', value: 'Futebol dos Bravos' }
      ]
    };

    const res = await fetch('/api/backup/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('Erro ao reiniciar banco.');
    fetchData();
  };

  // Apagar completamente
  const handleClearDatabase = async () => {
    const payload = { teams: [], players: [], matches: [], goals: [], settings: [] };
    const res = await fetch('/api/backup/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('Erro ao demover registros.');
    fetchData();
  };

  // --- SELETOR DE ROUTE SPA ---

  if (isTV) {
    // Visualização da TV: Sem sidebar ou barras de cabeçalho, apenas o telão
    return (
      <TVView
        teams={teams}
        players={players}
        matches={matches}
        goals={goals}
        cards={cards}
        currentModeSetting={tvMode}
        autoRotateSetting={autoRotate}
        rotateIntervalSetting={rotateInterval}
        tvThemeSetting={tvTheme}
      />
    );
  }

  // Visualização Administrativa Principal
  return (
    <>
    <div id="full-dashboard-grid" className="font-sans antialiased text-slate-100 bg-slate-950 min-h-screen relative overflow-x-hidden selection:bg-blue-600">
      {/* Background Atmosphere */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 blur-[130px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-orange-600/5 blur-[130px] rounded-full"></div>
        <div className="absolute inset-0 opacity-[0.03] bg-mesh-texture"></div>
      </div>
      
      {/* Sidebar de navegação */}
      <Sidebar 
        currentTab={currentTab} 
        onChangeTab={setCurrentTab} 
        onOpenTV={handleOpenTVTab}
        onQuickNewMatch={() => setCurrentTab('matches')}
        tournamentName={tournamentName}
      />

      {/* Conteúdo Dinâmico */}
      <div id="dashboard-main-area" className="pl-64 min-h-screen flex flex-col relative z-10">
        {/* Topbar com Título */}
        <header className="border-b border-white/5 bg-slate-900/60 backdrop-blur-md h-20 px-8 flex items-center justify-between select-none shrink-0 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <img 
              src="/bola.png" 
              alt="Bola" 
              className="w-9 h-9 object-contain select-none filter drop-shadow-[0_0_8px_rgba(0,38,217,0.35)]"
              referrerPolicy="no-referrer"
            />
            <span className="text-xl md:text-2xl font-black tracking-tighter uppercase italic text-slate-100 py-1 px-1.5 block leading-normal">
              {tournamentName}
            </span>
            <span className="w-1 h-1 rounded-full bg-slate-600"></span>
            <span className="text-[10px] uppercase font-bold tracking-widest text-[#00f0ff] bg-blue-500/10 border border-blue-500/30 px-3 py-1 rounded-full">
              Mundial de Seleções
            </span>
          </div>

          <div className="flex items-center gap-6">
            {/* Removido a bolinha de quem está logado conforme solicitação do usuário */}
          </div>
        </header>

        {/* View content placeholder */}
        <main className="flex-1 p-8 overflow-y-auto max-w-7xl w-full mx-auto pb-24">
          
          {currentTab === 'dashboard' && (
            <DashboardView 
              teams={teams}
              players={players}
              matches={matches}
              onNavigate={setCurrentTab}
              onOpenTV={handleOpenTVTab}
            />
          )}

          {currentTab === 'teams' && (
            <TeamsView 
              teams={teams}
              players={players}
              onSaveTeam={handleSaveTeam}
              onDeleteTeam={handleDeleteTeam}
              showAlert={showAlert}
              showConfirm={showConfirm}
              showToast={showToast}
            />
          )}

          {currentTab === 'players' && (
          <PlayersView 
              teams={teams}
              players={players}
              onAddPlayer={handleAddPlayer}
              onUpdatePlayer={handleUpdatePlayer}
              onDeletePlayer={handleDeletePlayer}
              showAlert={showAlert}
              showConfirm={showConfirm}
              showToast={showToast}
            />
          )}

          {currentTab === 'matches' && (
            <MatchesView 
              teams={teams}
              players={players}
              matches={matches}
              goals={goals}
              onSaveMatch={handleSaveMatch}
              onDeleteMatch={handleDeleteMatch}
              onAddGoal={handleAddGoal}
              onDeleteGoal={handleDeleteGoal}
              showAlert={showAlert}
              showConfirm={showConfirm}
              showToast={showToast}
            />
          )}

          {currentTab === 'live-game' && (
            <LiveGameControl 
              teams={teams}
              players={players}
              matches={matches}
              goals={goals}
              cards={cards}
              onFinishMatch={handleFinishMatch}
              onAddGoal={handleAddGoal}
              onDeleteGoal={handleDeleteGoal}
              onAddCard={handleAddCard}
              onDeleteCard={handleDeleteCard}
              onSaveMatchScore={handleSaveMatchScore}
              onSaveMatch={handleSaveMatch}
              onOpenTV={handleOpenTVTab}
              showAlert={showAlert}
              showConfirm={showConfirm}
              tvMode={tvMode}
              onUpdateTVSettings={handleUpdateTVSettings}
              autoRotate={autoRotate}
              rotateInterval={rotateInterval}
              tvTheme={tvTheme}
              showToast={showToast}
            />
          )}

          {currentTab === 'next-game' && (
            <div className="bg-[#1d2026] border border-[#3b494b]/30 p-10 text-center rounded-xl animate-fade-in flex flex-col items-center justify-center min-h-[300px]">
              <Clock className="w-16 h-16 text-[#849495] mb-4 animate-spin-slow" />
              <h2 className="font-bold text-2xl text-[#e1e2eb] mb-2 font-headline">Configuração do Próximo Confronto</h2>
              <p className="text-sm text-[#b9cacb] max-w-md my-2">
                Para sinalizar os elencos pré-confronto e horários de aquecimento na tela da TV, vá na aba "Jogos", escolha um agendado e marque a opção "Definir como Próximo Jogo".
              </p>
              <button
                onClick={() => setCurrentTab('matches')}
                className="mt-6 px-6 py-2.5 bg-[#0231de]/20 border border-[#00f0ff]/30 text-[#00f0ff] uppercase text-xs font-bold font-label-caps tracking-widest rounded-lg hover:bg-[#0231de]/40 cursor-pointer"
              >
                Gerenciar Jogos
              </button>
            </div>
          )}

          {currentTab === 'standings' && (
            <StandingsView 
              teams={teams}
              matches={matches}
            />
          )}

          {currentTab === 'scorers' && (
            <ScorersView 
              teams={teams}
              players={players}
              matches={matches}
              goals={goals}
            />
          )}

          {currentTab === 'tv-tab' && (
            <div className="bg-[#10131a] border border-[#3b494b]/40 shadow-2xl p-12 text-center rounded-2xl animate-fade-in flex flex-col items-center justify-center min-h-[460px]">
              <Tv className="w-20 h-20 text-[#00f0ff] mb-6 animate-pulse" />
              <h2 className="font-extrabold text-3xl text-[#e1e2eb] mb-3 uppercase tracking-wide font-headline">Transmissão Digital Signage Ativa</h2>
              <p className="text-sm text-[#b9cacb] max-w-lg mb-8 leading-relaxed select-all">
                A tela da TV foi projetada detalhadamente para funcionar offline em resoluções 16:9 de TVs, Monitores ou Projetores. As modificações feitas nos placares e gols atualizam instantaneamente em tempo real sem precisão de internet.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  id="btn-tv-tab-launch-tv"
                  onClick={handleOpenTVTab}
                  className="px-8 py-4 bg-gradient-to-r from-[#0231de] to-[#00f0ff] text-[#e1e2eb] uppercase tracking-wider font-extrabold text-xs font-label-caps rounded-xl hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all cursor-pointer"
                >
                  Abrir Tela da TV em Fullscreen
                </button>
                <button
                  onClick={() => setCurrentTab('settings')}
                  className="px-8 py-4 bg-[#1d2026] border border-[#3b494b]/60 hover:border-[#00f0ff] text-[#b9cacb] hover:text-[#00f0ff] uppercase tracking-wider font-bold text-xs font-label-caps rounded-xl transition-all cursor-pointer"
                >
                  Ajustar Intervalos e Rotações
                </button>
              </div>
            </div>
          )}

          {currentTab === 'settings' && (
            <SettingsView 
              currentModeSetting={tvMode}
              autoRotateSetting={autoRotate}
              rotateIntervalSetting={rotateInterval}
              tvThemeSetting={tvTheme}
              onUpdateTVSettings={handleUpdateTVSettings}
              onResetDatabase={handleResetDatabase}
              onClearDatabase={handleClearDatabase}
              showAlert={showAlert}
              showConfirm={showConfirm}
              showToast={showToast}
            />
          )}

        </main>
      </div>

      {/* Container de Toasts para Operação */}
      <div className="fixed bottom-6 right-6 z-[999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none select-none">
        {toasts.map((toast) => {
          let bgClass = "bg-slate-950/95 border-emerald-500/30 border-l-emerald-500";
          let icon = <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />;
          
          if (toast.type === 'error') {
            bgClass = "bg-slate-950/95 border-rose-500/30 border-l-rose-500";
            icon = <XCircle className="w-5 h-5 shrink-0 text-rose-400" />;
          } else if (toast.type === 'warning') {
            bgClass = "bg-slate-950/95 border-amber-500/30 border-l-amber-500";
            icon = <AlertCircle className="w-5 h-5 shrink-0 text-amber-400" />;
          } else if (toast.type === 'info') {
            bgClass = "bg-slate-950/95 border-blue-500/30 border-l-blue-500";
            icon = <Info className="w-5 h-5 shrink-0 text-blue-400" />;
          }
          
          return (
            <div
              key={toast.id}
              className={`p-4 rounded-2xl border ${bgClass} shadow-2xl flex items-center gap-3 backdrop-blur-xl animate-slide-in-toast pointer-events-auto border-l-4`}
            >
              {icon}
              <span className="text-xs font-headline font-black uppercase tracking-wider italic text-slate-100">{toast.message}</span>
            </div>
          );
        })}
      </div>

    </div>

    {/* Dialogo Customizado (Alerta / Confirmação) - Substituto de alert/confirm genérico */}
    {customDialog?.isOpen && createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fade-in text-left">
        <div className="bg-slate-900 border border-[#0026D9]/40 rounded-3xl max-w-md w-full p-6 shadow-2xl relative overflow-hidden flex flex-col gap-5">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-bl-full pointer-events-none"></div>
          
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-2xl ${customDialog.type === 'confirm' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
              {customDialog.type === 'confirm' ? <HelpCircle className="w-6 h-6" /> : <Info className="w-6 h-6" />}
            </div>
            <div>
              <h5 className="text-base font-black uppercase font-headline tracking-tight text-white italic leading-none">
                {customDialog.title}
              </h5>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono font-bold mt-1.5">
                Futebol dos Bravos
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-300 leading-relaxed bg-slate-950/40 border border-white/5 p-4 rounded-2xl font-semibold">
            {customDialog.message}
          </div>

          <div className="flex gap-3 justify-end">
            {customDialog.type === 'confirm' && (
              <button
                type="button"
                onClick={() => {
                  if (customDialog.onCancel) customDialog.onCancel();
                  setCustomDialog(null);
                }}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-headline font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="button"
              onClick={customDialog.onConfirm}
              className="flex-1 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-headline font-bold uppercase tracking-wider shadow-lg shadow-blue-950/50 transition-all cursor-pointer flex items-center justify-center"
            >
              Confirmar
            </button>
          </div>
        </div>
      </div>,
      document.body
    )}

    {/* SEÇÃO EXCLUSIVA PARA IMPRESSÃO (PDF/PAPEL) */}
    <div className="print-report-only">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px', marginBottom: '20px', borderBottom: '3px solid #000', paddingBottom: '15px' }}>
        <img src="/bola.png" alt="Logo" style={{ width: '40px', height: '40px', objectFit: 'contain' }} />
        <div style={{ textAlign: 'center' }}>
          <h1 style={{ margin: 0, fontSize: '26px', fontWeight: 'bold', color: '#000' }}>{tournamentName}</h1>
          <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#555', textTransform: 'uppercase', letterSpacing: '1px' }}>Relatório Oficial de Fechamento do Torneio</p>
        </div>
      </div>

      <p style={{ fontSize: '11px', color: '#666', textAlign: 'right', marginBottom: '25px' }}>
        Gerado em: {new Date().toLocaleString('pt-BR')}
      </p>

      {/* 1. CLASSIFICAÇÃO GERAL */}
      <div className="print-section">
        <h2 style={{ fontSize: '18px', marginTop: '20px', marginBottom: '10px', borderBottom: '2px solid #333', paddingBottom: '5px', color: '#000' }}>Tabela de Classificação</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '30px' }}>
          <thead>
            <tr>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Pos</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Seleção</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '60px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>PTS</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>J</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>V</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>E</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>D</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>GP</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>GC</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '60px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>SG</th>
            </tr>
          </thead>
          <tbody>
            {calculateStandings(teams, matches).map((row, index) => (
              <tr key={row.team.id}>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', color: '#000' }}>{index + 1}º</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', fontWeight: 'bold', color: '#000' }}>{row.team.name}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', color: '#000' }}>{row.points}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{row.played}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{row.wins}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{row.draws}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{row.losses}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{row.goalsFor}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{row.goalsAgainst}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', color: '#000' }}>
                  {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                </td>
              </tr>
            ))}
            {teams.length === 0 && (
              <tr>
                <td colSpan={10} style={{ border: '1px solid #ddd', padding: '15px', textAlign: 'center', color: '#000' }}>Sem dados de classificação.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 2. ARTILHARIA */}
      <div className="print-section" style={{ marginTop: '30px' }}>
        <h2 style={{ fontSize: '18px', marginTop: '20px', marginBottom: '10px', borderBottom: '2px solid #333', paddingBottom: '5px', color: '#000' }}>Artilharia do Campeonato</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '30px' }}>
          <thead>
            <tr>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '50px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Pos</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Jogador</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Seleção</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '80px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Gols</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '80px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Partidas</th>
            </tr>
          </thead>
          <tbody>
            {calculateTopScorers(teams, players, matches, goals).map((row, index) => (
              <tr key={row.player.id}>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{index + 1}º</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', fontWeight: 'bold', color: '#000' }}>{row.player.name}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', color: '#000' }}>{row.team.name}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', color: '#000' }}>{row.goals}</td>
                <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', color: '#000' }}>{row.matchesPlayed}</td>
              </tr>
            ))}
            {calculateTopScorers(teams, players, matches, goals).length === 0 && (
              <tr>
                <td colSpan={5} style={{ border: '1px solid #ddd', padding: '15px', textAlign: 'center', color: '#000' }}>Nenhum gol registrado até o momento.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 3. CONFRONTOS */}
      <div className="print-section" style={{ marginTop: '30px' }}>
        <h2 style={{ fontSize: '18px', marginTop: '20px', marginBottom: '10px', borderBottom: '2px solid #333', paddingBottom: '5px', color: '#000' }}>Resultados & Jogos</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '30px' }}>
          <thead>
            <tr>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', width: '120px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Data / Status</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'right', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Mandante</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', width: '80px', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Placar</th>
              <th style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', backgroundColor: '#f2f2f2', fontWeight: 'bold', color: '#000' }}>Visitante</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((m) => {
              const home = teams.find((t) => t.id === m.home_team_id)?.name || 'Mandante';
              const away = teams.find((t) => t.id === m.away_team_id)?.name || 'Visitante';
              let statusLabel = 'Agendado';
              if (m.status === 'live') statusLabel = 'Ao Vivo';
              else if (m.status === 'finished') statusLabel = 'Encerrado';

              return (
                <tr key={m.id}>
                  <td style={{ border: '1px solid #ddd', padding: '8px 12px', fontSize: '11px', color: '#000' }}>
                    {m.match_date ? new Date(m.match_date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Sem data'}
                    <span style={{ display: 'block', fontSize: '9px', color: '#666', textTransform: 'uppercase', fontWeight: 'bold' }}>({statusLabel})</span>
                  </td>
                  <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'right', fontWeight: 'bold', color: '#000' }}>{home}</td>
                  <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px', backgroundColor: '#f9f9f9', color: '#000' }}>
                    {m.home_score} - {m.away_score}
                  </td>
                  <td style={{ border: '1px solid #ddd', padding: '8px 12px', textAlign: 'left', fontWeight: 'bold', color: '#000' }}>{away}</td>
                </tr>
              );
            })}
            {matches.length === 0 && (
              <tr>
                <td colSpan={4} style={{ border: '1px solid #ddd', padding: '15px', textAlign: 'center', color: '#000' }}>Nenhum jogo cadastrado.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
    </>
  );
}
