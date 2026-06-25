import React, { useEffect, useState } from 'react';
import { 
  Activity, 
  Tv, 
  Trash2, 
  Award,
  CircleDot,
  CheckCircle,
  History,
  Trophy,
  Star
} from 'lucide-react';
import { Team, Player, Match, Goal, MatchCard } from '../types';

interface LiveGameControlProps {
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  cards: MatchCard[];
  onFinishMatch: (matchId: string) => Promise<any>;
  onAddGoal: (goal: Omit<Goal, 'id' | 'created_at'>) => Promise<any>;
  onDeleteGoal: (id: string) => Promise<any>;
  onAddCard: (card: Omit<MatchCard, 'id' | 'created_at'>) => Promise<any>;
  onDeleteCard: (id: string) => Promise<any>;
  onSaveMatchScore: (matchId: string, home: number, away: number) => Promise<any>;
  onSaveMatch: (matchData: Partial<Match>) => Promise<any>;
  onOpenTV: () => void;
  showAlert: (title: string, message: string) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  tvMode?: 'live' | 'next' | 'matches' | 'standings' | 'scorers';
  onUpdateTVSettings?: (settings: {
    current_mode: 'live' | 'next' | 'matches' | 'standings' | 'scorers';
    auto_rotate: boolean;
    rotate_interval: number;
    tv_theme?: string;
  }) => Promise<any>;
  autoRotate?: boolean;
  rotateInterval?: number;
  tvTheme?: string;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function LiveGameControl({
  teams,
  players,
  matches,
  goals,
  cards = [],
  onFinishMatch,
  onAddGoal,
  onDeleteGoal,
  onAddCard,
  onDeleteCard,
  onSaveMatch,
  onOpenTV,
  showAlert,
  showConfirm,
  tvMode = 'live',
  onUpdateTVSettings,
  autoRotate = false,
  rotateInterval = 15,
  tvTheme = 'neon_cyber',
  showToast
}: LiveGameControlProps) {

  const [tvDisplayMode, setTvDisplayMode] = useState<'live' | 'next' | 'matches' | 'standings' | 'scorers'>(tvMode);

  // Sincronizar estado local com prop
  useEffect(() => {
    setTvDisplayMode(tvMode);
  }, [tvMode]);

  // Sincronizar com BroadcastChannel da TV
  useEffect(() => {
    try {
      const bc = new BroadcastChannel('futebol_dos_bravos_channel');
      const handleMessage = (e: MessageEvent) => {
        if (e.data && e.data.type === 'tv_display_mode') {
          setTvDisplayMode(e.data.mode);
        }
      };
      bc.addEventListener('message', handleMessage);
      return () => {
        bc.removeEventListener('message', handleMessage);
        bc.close();
      };
    } catch {}
  }, []);

  const handleTVModeChange = async (newMode: 'live' | 'next' | 'matches' | 'standings' | 'scorers') => {
    setTvDisplayMode(newMode);
    
    // Transmitir a mudança de forma imediata via BroadcastChannel
    try {
      const bc = new BroadcastChannel('futebol_dos_bravos_channel');
      bc.postMessage({ type: 'tv_display_mode', mode: newMode });
      bc.close();
    } catch {}

    // Persistir nas configurações globais
    if (onUpdateTVSettings) {
      try {
        await onUpdateTVSettings({
          current_mode: newMode,
          auto_rotate: autoRotate,
          rotate_interval: rotateInterval,
          tv_theme: tvTheme
        });
        if (showToast) showToast('Modo de exibição da TV alterado!', 'success');
      } catch (err) {
        console.error('Erro ao atualizar modo da TV:', err);
      }
    }
  };

  // Buscar a partida atualmente definida como "live" (Em Andamento)
  const currentLiveMatch = matches.find((m) => m.status === 'live' || m.is_current_match);

  // 1. Ações rápidas para definir que partida passa na TV e qual o próximo jogo
  const handleSetCurrentMatch = async (matchId: string) => {
    try {
      const match = matches.find(m => m.id === matchId);
      if (!match) return;
      await onSaveMatch({
        ...match,
        is_current_match: true,
        is_next_match: false,
        status: 'live'
      });
      if (showToast) showToast('Partida definida como JOGO DA TELA (Ao Vivo)!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao definir jogo da tela: ' + err.message);
    }
  };

  const handleSetNextMatch = async (matchId: string) => {
    try {
      const match = matches.find(m => m.id === matchId);
      if (!match) return;
      await onSaveMatch({
        ...match,
        is_next_match: true,
        is_current_match: false,
        status: match.status === 'live' ? 'scheduled' : match.status
      });
      if (showToast) showToast('Próximo jogo configurado!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao definir próximo jogo: ' + err.message);
    }
  };

  const handleFinishMatchClick = (matchId: string) => {
    showConfirm(
      'Encerrar Partida',
      'Tem certeza que deseja encerrar a partida ativa? Os pontos serão computados na Classificação e ela será finalizada.',
      async () => {
        try {
          await onFinishMatch(matchId);
          if (showToast) showToast('Partida encerrada com sucesso!', 'success');
        } catch (err: any) {
          showAlert('Erro', 'Erro ao finalizar o confronto: ' + err.message);
        }
      }
    );
  };

  // 2. Filtrar gols e cartões apenas para o jogo ativo
  const activeMatchGoals = currentLiveMatch ? goals.filter((g) => g.match_id === currentLiveMatch.id) : [];
  const activeMatchCards = currentLiveMatch ? cards.filter((c) => c.match_id === currentLiveMatch.id) : [];

  // Gols automáticos baseados na súmula oficial de atletas
  const homeSumulaGoals = currentLiveMatch ? activeMatchGoals.filter((g) => g.team_id === currentLiveMatch.home_team_id).length : 0;
  const awaySumulaGoals = currentLiveMatch ? activeMatchGoals.filter((g) => g.team_id === currentLiveMatch.away_team_id).length : 0;

  const homeTeam = currentLiveMatch ? teams.find((t) => t.id === currentLiveMatch.home_team_id) : null;
  const awayTeam = currentLiveMatch ? teams.find((t) => t.id === currentLiveMatch.away_team_id) : null;

  // Filtrar atletas das seleções
  const homePlayers = currentLiveMatch ? players.filter((p) => p.team_id === currentLiveMatch.home_team_id) : [];
  const awayPlayers = currentLiveMatch ? players.filter((p) => p.team_id === currentLiveMatch.away_team_id) : [];

  // Lançar gol direto no banco (sem modal)
  const handleDirectGoal = async (teamId: string, playerId: string) => {
    if (!currentLiveMatch) return;
    try {
      await onAddGoal({
        match_id: currentLiveMatch.id,
        team_id: teamId,
        player_id: playerId
      });
      
      const scoringPlayer = players.find(p => p.id === playerId);
      if (showToast) showToast(`⚽ Gol registrado para ${scoringPlayer?.name || 'Jogador'}!`, 'success');

      // Emissor local para aviso sonoro na TV se abertas na mesma sessão
      try {
        const bc = new BroadcastChannel('futebol_dos_bravos_channel');
        bc.postMessage({ type: 'gool', teamId, playerId });
      } catch (e) {
        // BroadcastChannel desativado
      }
    } catch (err: any) {
      showAlert('Erro', 'Erro ao registrar gol de transmissão: ' + err.message);
    }
  };

  // Lançar cartão direto no banco (sem modal)
  const handleDirectCard = async (teamId: string, playerId: string, cardType: 'yellow' | 'red' | 'blue') => {
    if (!currentLiveMatch) return;
    try {
      await onAddCard({
        match_id: currentLiveMatch.id,
        team_id: teamId,
        player_id: playerId,
        type: cardType
      });
      
      const playerObj = players.find(p => p.id === playerId);
      const cardName = cardType === 'yellow' ? '🟨 Amarelo' : cardType === 'blue' ? '🟦 Azul' : '🟥 Vermelho';
      if (showToast) showToast(`${cardName} registrado para ${playerObj?.name || 'Jogador'}!`, 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao registrar cartão disciplinar: ' + err.message);
    }
  };

  const handleRemoveGoal = async (id: string) => {
    try {
      await onDeleteGoal(id);
      if (showToast) showToast('Gol removido da súmula!', 'warning');
    } catch (err: any) {
      showAlert('Erro', 'Falha ao remover gol: ' + err.message);
    }
  };

  const handleRemoveCard = async (id: string) => {
    try {
      await onDeleteCard(id);
      if (showToast) showToast('Cartão disciplinar removido!', 'warning');
    } catch (err: any) {
      showAlert('Erro', 'Falha ao reverter cartão: ' + err.message);
    }
  };

  // Atalhos de teclado para o operador — suporta até 6 jogadores por time
  // Mandante: teclas 1-6 | Visitante: teclas 7, 8, 9, 0, q, w
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isTyping = activeEl && (
        activeEl.tagName === 'INPUT' || 
        activeEl.tagName === 'SELECT' || 
        activeEl.tagName === 'TEXTAREA'
      );
      if (isTyping) return;
      if (!currentLiveMatch) return;

      const key = e.key.toLowerCase();

      // Mandante: 1-6 -> índices 0-5
      if (key >= '1' && key <= '6') {
        e.preventDefault();
        const idx = Number(key) - 1;
        if (homePlayers[idx]) handleDirectGoal(currentLiveMatch.home_team_id, homePlayers[idx].id);
      }
      // Visitante: 7-0 -> índices 0-3, q -> índice 4, w -> índice 5
      else if (key === '7') { e.preventDefault(); if (awayPlayers[0]) handleDirectGoal(currentLiveMatch.away_team_id, awayPlayers[0].id); }
      else if (key === '8') { e.preventDefault(); if (awayPlayers[1]) handleDirectGoal(currentLiveMatch.away_team_id, awayPlayers[1].id); }
      else if (key === '9') { e.preventDefault(); if (awayPlayers[2]) handleDirectGoal(currentLiveMatch.away_team_id, awayPlayers[2].id); }
      else if (key === '0') { e.preventDefault(); if (awayPlayers[3]) handleDirectGoal(currentLiveMatch.away_team_id, awayPlayers[3].id); }
      else if (key === 'q') { e.preventDefault(); if (awayPlayers[4]) handleDirectGoal(currentLiveMatch.away_team_id, awayPlayers[4].id); }
      else if (key === 'w') { e.preventDefault(); if (awayPlayers[5]) handleDirectGoal(currentLiveMatch.away_team_id, awayPlayers[5].id); }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentLiveMatch, homePlayers, awayPlayers]);

  // Combinar gols e cartões para a cronologia lateral
  const timelineEvents = [
    ...activeMatchGoals.map(g => ({ ...g, eventType: 'goal' as const })),
    ...activeMatchCards.map(c => ({ ...c, eventType: 'card' as const }))
  ].sort((a, b) => {
    const minA = a.minute !== undefined ? a.minute : 999;
    const minB = b.minute !== undefined ? b.minute : 999;
    if (minA !== minB) return minA - minB;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  return (
    <div className="flex flex-col gap-6 animate-fade-in text-slate-100">
      
      {/* 📺 PAINEL DE CONTROLE DE TRANSMISSÃO (TV) */}
      <div className="bg-slate-900/60 rounded-3xl border border-white/5 p-6 shadow-2xl relative overflow-hidden backdrop-blur-md">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/5 pb-4 mb-4">
          <div>
            <h3 className="font-headline text-lg font-black uppercase italic tracking-wide text-blue-400 flex items-center gap-2">
              <Tv className="w-5 h-5 text-blue-400" />
              CONVERSOR E SELETOR DE JOGOS DA TV
            </h3>
            <p className="text-slate-400 text-xs mt-1 leading-normal select-none">
              Defina qual confronto está acontecendo agora e o que será exibido no telão.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-start sm:self-auto">
            <button 
              onClick={onOpenTV}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-headline font-black text-xs uppercase italic tracking-wider rounded-xl shadow-lg shadow-blue-500/10 cursor-pointer flex items-center gap-2"
            >
              <Tv className="w-4 h-4" />
              ABRIR TELÃO TV
            </button>
          </div>
        </div>

        {/* Seletor de Exibição da TV */}
        <div className="mb-6 p-4 rounded-2xl bg-slate-950/40 border border-white/5">
          <label className="text-[10px] uppercase font-bold text-[#00f0ff] tracking-widest font-mono block mb-3">
            Exibição Ativa no Telão da TV
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              { mode: 'live', label: '📺 Ao Vivo', desc: 'Placar em Tempo Real' },
              { mode: 'next', label: '⏰ Próximo Jogo', desc: 'Pré-jogo & Escalações' },
              { mode: 'matches', label: '📅 Jogos / Rodada', desc: 'Resultados e Agenda' },
              { mode: 'standings', label: '🏆 Classificação', desc: 'Tabela do Torneio' },
              { mode: 'scorers', label: '⭐️ Artilharia', desc: 'Chuteira de Ouro' }
            ].map((opt) => {
              const isActive = tvDisplayMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  onClick={() => handleTVModeChange(opt.mode as any)}
                  className={`px-3 py-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                    isActive
                      ? 'bg-blue-600/20 border-blue-500/50 text-white shadow-lg shadow-blue-500/10 font-bold'
                      : 'bg-slate-900/60 border-white/5 text-slate-400 hover:text-slate-200 hover:border-white/10'
                  }`}
                >
                  <span className="text-xs font-headline font-black uppercase tracking-wider italic">
                    {opt.label}
                  </span>
                  <span className="text-[9px] opacity-60 font-mono">
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grade de Confrontos Cadastrados */}
        {matches.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-xs">
            Nenhuma partida cadastrada para gerenciar. Crie jogos na aba "Jogos".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {matches.map((m) => {
              const mHome = teams.find(t => t.id === m.home_team_id);
              const mAway = teams.find(t => t.id === m.away_team_id);
              const isCurrent = m.is_current_match || m.status === 'live';
              const isNext = m.is_next_match;

              return (
                <div 
                  key={m.id} 
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                    isCurrent 
                      ? 'bg-blue-950/30 border-blue-500/40 shadow-lg shadow-blue-500/5' 
                      : isNext 
                        ? 'bg-amber-950/20 border-amber-500/30' 
                        : 'bg-slate-950/40 border-white/5 hover:border-white/10'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center mb-2.5">
                      <span className="text-[10px] font-mono text-slate-550 font-semibold uppercase">
                        {m.match_date ? new Date(m.match_date).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute:'2-digit'}) : 'Agendado'}
                      </span>
                      {isCurrent ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 text-[8px] font-black uppercase tracking-widest animate-pulse border border-red-500/20">
                          ● TRANSMITINDO AO VIVO
                        </span>
                      ) : isNext ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[8px] font-black uppercase tracking-widest border border-amber-500/20">
                          ● PRÓXIMO JOGO
                        </span>
                      ) : m.status === 'finished' ? (
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[8px] font-black uppercase tracking-widest">
                          ✓ ENCERRADO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-950 text-slate-600 text-[8px] font-black uppercase tracking-widest border border-white/5">
                          CONFRONTADO
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center justify-between gap-3 my-3">
                      <div className="flex-1 text-right min-w-0">
                        <p className="font-headline font-black text-xs text-slate-200 truncate">{mHome?.name || 'Mandante'}</p>
                      </div>
                      <div className="bg-slate-950 border border-white/5 px-2.5 py-1 rounded-xl text-[10px] font-bold font-mono text-slate-400 select-none shrink-0">
                        {m.home_score} - {m.away_score}
                      </div>
                      <div className="flex-1 text-left min-w-0">
                        <p className="font-headline font-black text-xs text-slate-200 truncate">{mAway?.name || 'Visitante'}</p>
                      </div>
                    </div>
                  </div>
                  
                  {/* Botões Rápidos e Diretos para Gerenciar */}
                  <div className="flex gap-1.5 mt-2.5 pt-2.5 border-t border-white/5 text-[9px]">
                    {!isCurrent && m.status !== 'finished' && (
                      <button
                        onClick={() => handleSetCurrentMatch(m.id)}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-blue-600/90 hover:bg-blue-500 text-white font-headline font-black uppercase tracking-wider transition-all cursor-pointer text-center"
                      >
                        📺 Jogo da Tela
                      </button>
                    )}
                    {!isNext && !isCurrent && m.status !== 'finished' && (
                      <button
                        onClick={() => handleSetNextMatch(m.id)}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 hover:text-amber-400 text-slate-300 font-headline font-black uppercase tracking-wider transition-all cursor-pointer text-center border border-white/5"
                      >
                        ⏰ Próximo Jogo
                      </button>
                    )}
                    {isCurrent && (
                      <button
                        onClick={() => handleFinishMatchClick(m.id)}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-headline font-black uppercase tracking-wider transition-all cursor-pointer text-center"
                      >
                        🏁 Encerrar Jogo
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 🔴 ÁREA DO CONFRONTO AO VIVO (Lançamento de Súmula, Atletas e Gols) */}
      {!currentLiveMatch ? (
        <div className="bg-slate-900/60 rounded-3xl border border-white/5 p-12 text-center flex flex-col items-center justify-center min-h-[300px] animate-fade-in shadow-2xl">
          <Activity className="text-slate-500 w-12 h-12 mb-4 animate-pulse" />
          <h3 className="font-headline text-xl font-black uppercase tracking-tight italic text-slate-200">Nenhum Jogo ao Vivo no Telão</h3>
          <p className="text-slate-400 text-xs max-w-sm mt-1 select-none leading-relaxed">
            Para liberar a transmissão e registrar eventos em tempo real para a TV, escolha um dos confrontos no painel superior e clique em <span className="text-blue-400 font-semibold font-headline italic">"📺 Jogo da Tela"</span>!
          </p>
        </div>
      ) : (
        <div id="live-panel-grid" className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in text-slate-100">
          
          {/* Coluna Central / Painel de Eventos Rápido */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="bg-slate-900/60 rounded-3xl border border-white/5 p-8 flex flex-col items-center justify-center relative overflow-hidden shadow-2xl">
              
              <div className="text-[10px] text-red-500 font-black tracking-widest font-headline uppercase italic animate-pulse mb-6 flex items-center gap-1">
                <CircleDot className="w-3.5 h-3.5 inline" />
                CONTROLE EM TRANSMISSÃO DIRETA
              </div>

              <div className="flex items-center justify-between gap-6 w-full relative z-10 flex-col md:flex-row">
                
                {/* Mandante */}
                <div className="flex flex-col items-center gap-5 flex-1 w-full text-center">
                  <div>
                    <h3 className="font-headline text-2xl font-black uppercase italic text-slate-100 select-all">
                      {homeTeam?.name || 'MANDANTE'}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-mono tracking-widest mt-1 uppercase font-bold">SELEÇÃO MANDANTE</p>
                  </div>
                  
                  {/* Placar Oficial Baseado na Súmula */}
                  <div className="bg-slate-950 border-2 border-slate-800 rounded-3xl p-8 w-full max-w-[180px] h-[180px] flex justify-center items-center shadow-inner select-none">
                    <span className="font-headline text-8xl font-black italic tracking-tighter text-blue-400 drop-shadow-[0_0_15px_rgba(59,130,246,0.35)] font-mono">
                      {homeSumulaGoals}
                    </span>
                  </div>
                </div>

                {/* Central Divider / VS */}
                <div className="flex flex-col items-center justify-center px-4 self-center select-none font-headline text-2xl text-slate-600 font-black italic">
                  VS
                </div>

                {/* Visitante */}
                <div className="flex flex-col items-center gap-5 flex-1 w-full text-center">
                  <div>
                    <h3 className="font-headline text-2xl font-black uppercase italic text-slate-100 select-all">
                      {awayTeam?.name || 'VISITANTE'}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-mono tracking-widest mt-1 uppercase font-bold">SELEÇÃO VISITANTE</p>
                  </div>
                  
                  {/* Placar Oficial Baseado na Súmula */}
                  <div className="bg-slate-950 border-2 border-slate-800 rounded-3xl p-8 w-full max-w-[180px] h-[180px] flex justify-center items-center shadow-inner select-none">
                    <span className="font-headline text-8xl font-black italic tracking-tighter text-indigo-400 drop-shadow-[0_0_15px_rgba(99,102,241,0.35)] font-mono">
                      {awaySumulaGoals}
                    </span>
                  </div>
                </div>
              </div>

              {/* Relação de Jogadores e Ações Rápidas (Direto na Tela, Sem Modal) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full mt-8 border-t border-white/5 pt-6 text-left relative z-10">
                
                {/* Elenco Mandante */}
                <div className="flex flex-col gap-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-blue-400 font-headline border-b border-white/5 pb-2 flex items-center justify-between">
                    <span>Elenco {homeTeam?.name}</span>
                    <span className="text-[9px] text-slate-550 font-mono">Atalhos: [1-6] GOL</span>
                  </h4>
                  <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1 scrollbar-thin">
                    {homePlayers.length === 0 ? (
                      <span className="text-xs text-slate-550 py-4 font-medium italic">Nenhum jogador cadastrado.</span>
                    ) : (
                      homePlayers.map((player, index) => (
                        <div key={player.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/40 border border-white/5 hover:border-blue-500/20 transition-all text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            {index < 6 ? (
                              <span className="bg-blue-600 text-white text-[8px] font-black font-mono w-4.5 h-4.5 rounded-full flex items-center justify-center shrink-0 border border-slate-950 select-none shadow">
                                {index + 1}
                              </span>
                            ) : (
                              <span className="w-4.5 h-4.5 shrink-0 block"></span>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-slate-200 truncate">{player.name}</span>
                              <span className="text-[9px] text-slate-500 font-mono uppercase font-bold">{player.position}</span>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => handleDirectGoal(currentLiveMatch.home_team_id, player.id)}
                              className="px-2 py-1 bg-blue-500/10 hover:bg-blue-600 border border-blue-500/20 text-blue-400 hover:text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer"
                              title="Lançar Gol"
                            >
                              ⚽ GOL
                            </button>
                            <button
                              onClick={() => handleDirectCard(currentLiveMatch.home_team_id, player.id, 'yellow')}
                              className="px-1.5 py-1 bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/20 text-amber-500 rounded-lg text-[9px] font-mono transition-all cursor-pointer"
                              title="Cartão Amarelo"
                            >
                              🟨
                            </button>
                            <button
                              onClick={() => handleDirectCard(currentLiveMatch.home_team_id, player.id, 'blue')}
                              className="px-1.5 py-1 bg-blue-600/10 hover:bg-blue-600 hover:text-white border border-blue-500/20 text-blue-400 rounded-lg text-[9px] font-mono transition-all cursor-pointer"
                              title="Cartão Azul"
                            >
                              🟦
                            </button>
                            <button
                              onClick={() => handleDirectCard(currentLiveMatch.home_team_id, player.id, 'red')}
                              className="px-1.5 py-1 bg-red-500/10 hover:bg-red-650 border border-red-500/20 text-red-400 hover:text-white rounded-lg text-[9px] font-mono transition-all cursor-pointer"
                              title="Cartão Vermelho"
                            >
                              🟥
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Elenco Visitante */}
                <div className="flex flex-col gap-3 border-t md:border-t-0 md:border-l border-white/5 pt-4 md:pt-0 md:pl-6">
                  <h4 className="text-xs font-black uppercase tracking-wider text-indigo-400 font-headline border-b border-white/5 pb-2 flex items-center justify-between">
                    <span>Elenco {awayTeam?.name}</span>
                    <span className="text-[9px] text-slate-550 font-mono">Atalhos: [7-0, Q, W] GOL</span>
                  </h4>
                  <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1 scrollbar-thin">
                    {awayPlayers.length === 0 ? (
                      <span className="text-xs text-slate-555 py-4 font-medium italic">Nenhum jogador cadastrado.</span>
                    ) : (
                      awayPlayers.map((player, index) => {
                        const shortcutLabels = ['7', '8', '9', '0', 'Q', 'W'];
                        return (
                          <div key={player.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/40 border border-white/5 hover:border-indigo-500/20 transition-all text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              {index < 6 ? (
                                <span className="bg-indigo-600 text-white text-[8px] font-black font-mono w-4.5 h-4.5 rounded-full flex items-center justify-center shrink-0 border border-slate-950 select-none shadow">
                                  {shortcutLabels[index]}
                                </span>
                              ) : (
                                <span className="w-4.5 h-4.5 shrink-0 block"></span>
                              )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-slate-200 truncate">{player.name}</span>
                              <span className="text-[9px] text-slate-500 font-mono uppercase font-bold">{player.position}</span>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => handleDirectGoal(currentLiveMatch.away_team_id, player.id)}
                              className="px-2 py-1 bg-indigo-500/10 hover:bg-indigo-650 border border-indigo-500/20 text-indigo-400 hover:text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer"
                              title="Lançar Gol"
                            >
                              ⚽ GOL
                            </button>
                            <button
                              onClick={() => handleDirectCard(currentLiveMatch.away_team_id, player.id, 'yellow')}
                              className="px-1.5 py-1 bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/20 text-amber-500 rounded-lg text-[9px] font-mono transition-all cursor-pointer"
                              title="Cartão Amarelo"
                            >
                              🟨
                            </button>
                            <button
                              onClick={() => handleDirectCard(currentLiveMatch.away_team_id, player.id, 'blue')}
                              className="px-1.5 py-1 bg-blue-600/10 hover:bg-blue-600 hover:text-white border border-blue-500/20 text-blue-400 rounded-lg text-[9px] font-mono transition-all cursor-pointer"
                              title="Cartão Azul"
                            >
                              🟦
                            </button>
                            <button
                              onClick={() => handleDirectCard(currentLiveMatch.away_team_id, player.id, 'red')}
                              className="px-1.5 py-1 bg-red-500/10 hover:bg-red-650 border border-red-500/20 text-red-400 hover:text-white rounded-lg text-[9px] font-mono transition-all cursor-pointer"
                              title="Cartão Vermelho"
                            >
                              🟥
                            </button>
                          </div>
                          </div>
                         );
                       })
                     )}

                  </div>
                </div>

              </div>
            </div>

            {/* Painel Administrativo de Encerramento */}
            <div className="bg-slate-900/60 rounded-3xl border border-white/5 p-6 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-start gap-3 text-left">
                <CheckCircle className="text-blue-400 w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider font-headline text-slate-200">Encerrar e Contabilizar</h4>
                  <p className="text-[11px] text-slate-500 max-w-md mt-0.5 leading-relaxed">
                    Finalize a partida ativa após o encerramento em campo. A tabela de classificação e pontuação geral do campeonato serão atualizadas de forma imediata!
                  </p>
                </div>
              </div>

              <button
                onClick={() => handleFinishMatchClick(currentLiveMatch.id)}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-headline font-black text-xs uppercase italic tracking-widest rounded-xl transition-all shadow-lg hover:shadow-emerald-500/10 cursor-pointer"
              >
                Encerrar Partida
              </button>
            </div>
          </div>

          {/* Súmula Cronológica Lateral */}
          <div className="flex flex-col gap-6">
            <div className="bg-slate-900/60 rounded-3xl border border-white/5 p-6 shadow-2xl flex-1 flex flex-col min-h-[380px]">
              <h3 className="text-xs font-black uppercase tracking-widest text-[#00f0ff] font-headline border-b border-white/5 pb-3 mb-4 flex items-center gap-2">
                <History className="w-4 h-4 text-[#00f0ff] shrink-0" />
                Linha de Eventos (Súmula)
              </h3>

              <div className="flex-1 overflow-y-auto pr-1 max-h-[340px]">
                <div className="flex flex-col gap-3">
                  {timelineEvents.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-slate-500">
                      <Award className="w-8 h-8 mb-2 opacity-30 select-none" />
                      <span className="text-xs select-none font-medium">Nenhum evento assinalado na súmula.</span>
                    </div>
                  ) : (
                    timelineEvents.map((evt) => {
                      const scorer = players.find(p => p.id === evt.player_id);
                      const scorerTeam = teams.find(t => t.id === evt.team_id);

                      if (evt.eventType === 'goal') {
                        return (
                          <div 
                            key={evt.id}
                            className="flex items-start gap-4 relative group text-left animate-slide-up"
                          >
                            {/* Icon bola */}
                            <div className="w-5 h-5 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 relative hover:border-blue-500 transition-colors">
                              <img 
                                src="/bola.png"
                                className="w-3.5 h-3.5 object-contain" 
                                alt="⚽"
                                onError={(e) => {
                                  e.currentTarget.src = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='40' fill='%23ffffff'/></svg>";
                                }}
                              />
                            </div>

                            {/* Caixa Informações */}
                            <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-3 flex-1 flex items-center justify-between gap-4 hover:border-blue-500/20 transition-all">
                              <div className="flex flex-col">
                                <span className="font-bold text-xs text-slate-200 leading-tight select-all">
                                  ⚽ {scorer?.name || 'Não cadastrado'}
                                </span>
                                <span className="font-mono text-[9px] text-slate-550 uppercase tracking-wide mt-0.5">
                                  {scorerTeam?.name} (GOL)
                                </span>
                              </div>

                              <button
                                onClick={() => handleRemoveGoal(evt.id)}
                                className="p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800/60 transition-colors cursor-pointer justify-self-end inline"
                                title="Desfazer gol"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      } else {
                        const cardType = (evt as any).type;
                        return (
                          <div 
                            key={evt.id}
                            className="flex items-start gap-4 relative group text-left animate-slide-up"
                          >
                            {/* Icon Cartão */}
                            <div className="w-5 h-5 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 relative hover:border-amber-500 transition-colors">
                              <span className={`w-2.5 h-3.5 rounded-sm ${cardType === 'yellow' ? 'bg-amber-400' : cardType === 'blue' ? 'bg-blue-500' : 'bg-red-500'} shadow`}></span>
                            </div>

                            {/* Caixa Informações */}
                            <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-3 flex-1 flex items-center justify-between gap-4 hover:border-amber-500/20 transition-all">
                              <div className="flex flex-col">
                                <span className="font-bold text-xs text-slate-200 leading-tight select-all">
                                  {cardType === 'yellow' ? '🟨' : cardType === 'blue' ? '🟦' : '🟥'} {scorer?.name || 'Não cadastrado'}
                                </span>
                                <span className="font-mono text-[9px] text-slate-550 uppercase tracking-wide mt-0.5">
                                  {scorerTeam?.name} ({cardType === 'yellow' ? 'AMARELO' : cardType === 'blue' ? 'AZUL' : 'VERMELHO'})
                                </span>
                              </div>

                              <button
                                onClick={() => handleRemoveCard(evt.id)}
                                className="p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800/60 transition-colors cursor-pointer justify-self-end inline"
                                title="Remover Disciplinar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      }
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
