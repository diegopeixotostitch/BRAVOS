import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Calendar, 
  Trash2, 
  Edit, 
  Plus, 
  Check, 
  AlertTriangle, 
  Play, 
  Sparkles,
  Award,
  Image as ImageIcon,
  Clock,
  Tv
} from 'lucide-react';
import { Team, Player, Match, Goal } from '../types';

interface MatchesViewProps {
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  onSaveMatch: (match: Partial<Match>) => Promise<any>;
  onDeleteMatch: (id: string) => Promise<any>;
  onAddGoal: (goal: Omit<Goal, 'id' | 'created_at'>) => Promise<any>;
  onDeleteGoal: (id: string) => Promise<any>;
  showAlert: (title: string, message: string) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function MatchesView({ 
  teams, 
  players, 
  matches, 
  goals, 
  onSaveMatch, 
  onDeleteMatch,
  onAddGoal,
  onDeleteGoal,
  showAlert,
  showConfirm,
  showToast
}: MatchesViewProps) {
  
  // Estado para cadastro / edição
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [homeTeamId, setHomeTeamId] = useState('');
  const [awayTeamId, setAwayTeamId] = useState('');
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [matchDate, setMatchDate] = useState('');
  const [status, setStatus] = useState<'scheduled' | 'live' | 'finished'>('scheduled');
  const [isCurrent, setIsCurrent] = useState(false);
  const [isNext, setIsNext] = useState(false);
  
  // Estado para modal de confirmação customizado para evitar restrição de iframe do window.confirm
  const [matchToDelete, setMatchToDelete] = useState<string | null>(null);

  // Controle de gols no jogo editado
  const [activeGoals, setActiveGoals] = useState<Goal[]>([]);
  const [selectedGoalTeamId, setSelectedGoalTeamId] = useState('');
  const [selectedGoalPlayerId, setSelectedGoalPlayerId] = useState('');
  const [selectedGoalMin, setSelectedGoalMin] = useState<string>('');

  // Sincronizar dados de edição
  useEffect(() => {
    if (editingMatch) {
      setHomeTeamId(editingMatch.home_team_id);
      setAwayTeamId(editingMatch.away_team_id);
      setHomeScore(editingMatch.home_score);
      setAwayScore(editingMatch.away_score);
      // Extrair data para input datetime-local
      const d = new Date(editingMatch.match_date);
      const timezoneOffset = d.getTimezoneOffset() * 60000; // offsets in ms
      const localISOTime = (new Date(d.getTime() - timezoneOffset)).toISOString().slice(0, 16);
      setMatchDate(localISOTime);
      setStatus(editingMatch.status);
      setIsCurrent(editingMatch.is_current_match);
      setIsNext(editingMatch.is_next_match);
      
      // Filtrar gols desta partida
      setActiveGoals(goals.filter((g) => g.match_id === editingMatch.id));
    } else {
      setHomeTeamId(teams[0]?.id || '');
      setAwayTeamId(teams[1]?.id || '');
      setHomeScore(0);
      setAwayScore(0);
      const d = new Date();
      const timezoneOffset = d.getTimezoneOffset() * 60000;
      const localISOTime = (new Date(d.getTime() - timezoneOffset)).toISOString().slice(0, 16);
      setMatchDate(localISOTime);
      setStatus('scheduled');
      setIsCurrent(false);
      setIsNext(false);
      setActiveGoals([]);
    }
  }, [editingMatch, goals, teams]);

  // Sempre que houver troca de time no form de gol, filtrar jogadores dele
  useEffect(() => {
    if (!selectedGoalTeamId && homeTeamId) {
      setSelectedGoalTeamId(homeTeamId);
    }
    const teamPlayers = players.filter((p) => p.team_id === selectedGoalTeamId);
    setSelectedGoalPlayerId(teamPlayers[0]?.id || '');
  }, [selectedGoalTeamId, homeTeamId, players]);

  // Alerta sobre discrepâncias entre quantidade de gols registrados e placar manual
  const homeGoalsCount = activeGoals.filter((g) => g.team_id === homeTeamId).length;
  const awayGoalsCount = activeGoals.filter((g) => g.team_id === awayTeamId).length;
  const isHomeDiscrepant = homeGoalsCount !== homeScore;
  const isAwayDiscrepant = awayGoalsCount !== awayScore;
  const hasDiscrepancy = isHomeDiscrepant || isAwayDiscrepant;

  // Submeter formulário principal de jogo
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (homeTeamId === awayTeamId) {
      showAlert('Atenção', 'Impossível agendar partida de uma seleção contra si mesma!');
      return;
    }

    try {
      const payload: Partial<Match> = {
        ...(editingMatch ? { id: editingMatch.id } : {}),
        home_team_id: homeTeamId,
        away_team_id: awayTeamId,
        home_score: homeScore,
        away_score: awayScore,
        match_date: new Date(matchDate).toISOString(),
        status: status,
        is_current_match: isCurrent,
        is_next_match: isNext
      };

      await onSaveMatch(payload);
      
      setEditingMatch(null);
      if (showToast) showToast('Jogo salvo com sucesso!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao salvar partida: ' + err.message);
    }
  };

  // Cadastrar gol diretamente na partida sendo editada
  const handleAddGoal = async () => {
    if (!editingMatch) {
      showAlert('Atenção', 'Salve o jogo antes de cadastrar gols nele.');
      return;
    }
    if (!selectedGoalPlayerId) {
      showAlert('Atenção', 'Por favor selecione o jogador autor do gol.');
      return;
    }

    try {
      const minVal = selectedGoalMin.trim() ? Number(selectedGoalMin) : undefined;
      await onAddGoal({
        match_id: editingMatch.id,
        team_id: selectedGoalTeamId,
        player_id: selectedGoalPlayerId,
        minute: minVal
      });

      setSelectedGoalMin('');
      // Atualizar o placar na interface para corresponder ao gol adicionado
      if (selectedGoalTeamId === homeTeamId) {
        setHomeScore(prev => prev + 1);
      } else {
        setAwayScore(prev => prev + 1);
      }
      if (showToast) showToast('Gol registrado na súmula!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao registrar gol: ' + err.message);
    }
  };

  // Remover gol
  const handleRemoveGoal = (goalId: string, teamId: string) => {
    showConfirm(
      'Remover Gol',
      'Deseja realmente remover este gol registrado?',
      async () => {
        try {
          await onDeleteGoal(goalId);
          // Ajustar placar correspondente
          if (teamId === homeTeamId) {
            setHomeScore(prev => Math.max(0, prev - 1));
          } else {
            setAwayScore(prev => Math.max(0, prev - 1));
          }
          if (showToast) showToast('Gol removido da súmula!', 'warning');
        } catch (err: any) {
          showAlert('Erro', 'Erro ao deletar gol: ' + err.message);
        }
      }
    );
  };

  // Deletar partida
  const handleDeleteMatch = (id: string) => {
    setMatchToDelete(id);
  };

  const confirmDeleteMatch = async () => {
    if (!matchToDelete) return;
    try {
      await onDeleteMatch(matchToDelete);
      setMatchToDelete(null);
      if (showToast) showToast('Confronto excluído!', 'warning');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao excluir: ' + err.message);
    }
  };

  // Formatar data localmente legível em PT-BR
  const formatDateTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div id="matches-view-container" className="grid grid-cols-1 xl:grid-cols-12 gap-8 w-full animate-fade-in text-left">
      
      {/* Coluna Esquerda: Formulário de Jogo */}
      <div className="xl:col-span-5 flex flex-col gap-6">
        <div className="bg-slate-900/60 rounded-3xl p-6 relative overflow-hidden border border-white/5 shadow-2xl group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-bl-full -z-10 group-hover:bg-blue-600/10 transition-colors"></div>
          
          <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline mb-6 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-400" />
            {editingMatch ? 'Editar Jogo' : 'Criar Novo Jogo'}
          </h4>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            
            {/* Seleção do Mandante */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Seleção Mandante (Home)
              </label>
              <select
                value={homeTeamId}
                onChange={(e) => setHomeTeamId(e.target.value)}
                className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-150 outline-none focus:border-blue-500/50 transition-all font-medium"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            {/* Seleção do Visitante */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Seleção Visitante (Away)
              </label>
              <select
                value={awayTeamId}
                onChange={(e) => setAwayTeamId(e.target.value)}
                className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-150 outline-none focus:border-blue-500/50 transition-all font-medium"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            {/* Placar Informativo Calculado Automaticamente */}
            <div className="bg-slate-950/60 border border-white/5 rounded-xl p-4 text-center select-none shadow-inner">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono block mb-1">
                Placar do Confronto
              </span>
              <span className="font-headline font-black text-2xl text-blue-400">
                {homeScore} <span className="text-slate-600 text-sm font-normal mx-2">x</span> {awayScore}
              </span>
              <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                ⚽ Os gols deste confronto são calculados automaticamente com base na súmula oficial. Para adicionar ou remover gols de atletas, utilize a aba <span className="text-blue-400 font-semibold">"Ao Vivo"</span>!
              </p>
            </div>

            {/* Data e Horário */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Data & Horário do Confronto
              </label>
              <input 
                type="datetime-local"
                value={matchDate}
                onChange={(e) => setMatchDate(e.target.value)}
                className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-100 font-mono outline-none focus:border-blue-500/50"
                required
              />
            </div>

            {/* Status e Exibição do Jogo */}
            <div className="flex flex-col gap-2">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Status e Destino do Confronto
              </label>
              
              <div className="grid grid-cols-2 gap-2 mt-1">
                {[
                  {
                    id: 'scheduled',
                    label: 'Agendado',
                    desc: 'Apenas na tabela geral',
                    icon: <Calendar className="w-4 h-4 text-slate-400" />,
                    activeClass: 'border-slate-500/50 bg-slate-500/5 text-slate-200'
                  },
                  {
                    id: 'next',
                    label: 'Próximo Jogo',
                    desc: 'Escalações e VS na TV',
                    icon: <Clock className="w-4 h-4 text-amber-500" />,
                    activeClass: 'border-amber-500/50 bg-amber-500/5 text-amber-300'
                  },
                  {
                    id: 'live',
                    label: 'Jogo da TV (Ao Vivo)',
                    desc: 'Placar ativo e transmissão',
                    icon: <Tv className="w-4 h-4 text-blue-500" />,
                    activeClass: 'border-blue-500/50 bg-blue-500/5 text-blue-300'
                  },
                  {
                    id: 'finished',
                    label: 'Finalizado',
                    desc: 'Pontua na classificação',
                    icon: <Award className="w-4 h-4 text-emerald-500" />,
                    activeClass: 'border-emerald-500/50 bg-emerald-500/5 text-emerald-300'
                  }
                ].map((opt) => {
                  // Determinar status de exibição atual no form
                  const getExhibitionStatus = (): 'scheduled' | 'next' | 'live' | 'finished' => {
                    if (isCurrent || status === 'live') return 'live';
                    if (isNext) return 'next';
                    if (status === 'finished') return 'finished';
                    return 'scheduled';
                  };

                  const handleSelectStatus = (option: 'scheduled' | 'next' | 'live' | 'finished') => {
                    if (option === 'scheduled') {
                      setStatus('scheduled');
                      setIsCurrent(false);
                      setIsNext(false);
                    } else if (option === 'next') {
                      setStatus('scheduled');
                      setIsCurrent(false);
                      setIsNext(true);
                    } else if (option === 'live') {
                      setStatus('live');
                      setIsCurrent(true);
                      setIsNext(false);
                    } else if (option === 'finished') {
                      setStatus('finished');
                      setIsCurrent(false);
                      setIsNext(false);
                    }
                  };

                  const isActive = getExhibitionStatus() === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectStatus(opt.id as any)}
                      className={`p-3 rounded-2xl border text-left flex flex-col gap-1 transition-all cursor-pointer group ${
                        isActive
                          ? opt.activeClass + ' shadow-lg border-opacity-100 shadow-slate-900/40'
                          : 'border-white/5 bg-slate-900/40 text-slate-400 hover:border-white/10 hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {opt.icon}
                        <span className="text-xs font-headline font-black uppercase tracking-wider italic">
                          {opt.label}
                        </span>
                      </div>
                      <span className="text-[10px] opacity-70 font-sans leading-tight">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aviso de Discrepância */}
            {hasDiscrepancy && editingMatch && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-2xl flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex flex-col">
                  <span className="font-bold">Aviso de Discrepância</span>
                  <span className="text-[10px]">
                    O placar manual ({homeScore}x{awayScore}) difere da timeline ({homeGoalsCount}x{awayGoalsCount}). Salve para recalcular.
                  </span>
                </div>
              </div>
            )}

            {/* Salvar Botão */}
            <div className="mt-2">
              <button
                type="submit"
                className="w-full py-3 h-11 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-headline text-xs font-black uppercase italic tracking-wider rounded-xl hover:shadow-lg hover:shadow-blue-500/10 transition-all cursor-pointer"
              >
                {editingMatch ? 'Atualizar Confronto' : 'Cadastrar Partida'}
              </button>
              {editingMatch && (
                <button
                  type="button"
                  onClick={() => setEditingMatch(null)}
                  className="w-full mt-2 py-2 border border-white/10 hover:border-red-500/30 text-slate-400 hover:text-red-400 rounded-xl text-xs font-headline font-bold uppercase italic tracking-wider transition-all cursor-pointer"
                >
                  Cancelar Edição
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Coluna Direita: Tabela Jogos Cadastrados */}
      <div className="xl:col-span-7 flex flex-col">
        <div className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 flex-1 flex flex-col shadow-2xl backdrop-blur-md">
          <div className="flex justify-between items-center mb-6">
            <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              Confrontos da Temporada
            </h4>
            <span className="bg-slate-950 px-3.5 py-1 rounded-xl border border-white/5 font-mono text-xs text-blue-400 font-bold">
              Total: {matches.length}
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-[10px] text-slate-500 uppercase font-mono font-bold tracking-widest">
                  <th className="py-3 px-4">Partida</th>
                  <th className="py-3 px-4 text-center">Placar / Data</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Destaque</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="text-sm text-slate-200 divide-y divide-white/5">
                {matches.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500 font-medium">
                      Nenhum confronto cadastrado sob o banco SQLite.
                    </td>
                  </tr>
                ) : (
                  matches.map((match) => {
                    const home = teams.find((t) => t.id === match.home_team_id);
                    const away = teams.find((t) => t.id === match.away_team_id);

                    return (
                      <tr key={match.id} className="hover:bg-slate-800/20 transition-all group">
                        
                        {/* Equipes */}
                        <td className="py-3.5 px-4 font-bold">
                          <div className="flex flex-col gap-1.5 select-all">
                            <span className="flex items-center gap-2">
                              {home?.flag_path && (
                                <span className="w-4 h-4 rounded-full overflow-hidden border border-white/10 shrink-0">
                                  <img src={home?.flag_path} className="w-full h-full object-cover" alt="" />
                                </span>
                              )}
                              <span className="font-headline font-black uppercase tracking-tight italic text-xs text-slate-200">{home?.name}</span>
                            </span>
                            <span className="flex items-center gap-2">
                              {away?.flag_path && (
                                <span className="w-4 h-4 rounded-full overflow-hidden border border-white/10 shrink-0">
                                  <img src={away?.flag_path} className="w-full h-full object-cover" alt="" />
                                </span>
                              )}
                              <span className="font-headline font-black uppercase tracking-tight italic text-xs text-slate-300">{away?.name}</span>
                            </span>
                          </div>
                        </td>

                        {/* Placar ou Data */}
                        <td className="py-3.5 px-4 text-center font-mono">
                          {match.status === 'scheduled' ? (
                            <span className="text-slate-400 text-xs font-semibold">
                              {formatDateTime(match.match_date)}
                            </span>
                          ) : (
                            <span className="text-base font-black text-blue-400 font-headline italic">
                              {match.home_score} x {match.match_date ? match.away_score : 0}
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 text-center">
                          {match.status === 'finished' ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-slate-800 border border-white/5 text-slate-400 font-mono text-[9px] uppercase font-bold tracking-wider">
                              FINAL
                            </span>
                          ) : match.status === 'live' ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 font-mono text-[9px] uppercase font-bold tracking-wider animate-pulse">
                              AO VIVO
                            </span>
                          ) : (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 font-mono text-[9px] uppercase font-bold tracking-wider">
                              AGENDADO
                            </span>
                          )}
                        </td>

                        {/* Marcas de Jogo Atual / Próximo */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex flex-col gap-1 items-center">
                            {match.is_current_match && (
                              <span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/30 text-[9px] font-bold rounded-lg uppercase tracking-wide">
                                Jogo Atual
                              </span>
                            )}
                            {match.is_next_match && (
                              <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 text-[9px] font-bold rounded-lg uppercase tracking-wide">
                                Próximo
                              </span>
                            )}
                            {!match.is_current_match && !match.is_next_match && (
                              <span className="text-xs text-slate-600">-</span>
                            )}
                          </div>
                        </td>

                        {/* Ações */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex justify-end gap-2 transition-opacity">
                            <button
                              onClick={() => {
                                setEditingMatch(match);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="p-1.5 rounded-lg hover:bg-slate-850 text-slate-400 hover:text-blue-400 transition-all cursor-pointer"
                              title="Editar partida"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteMatch(match.id)}
                              className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-all cursor-pointer"
                              title="Excluir partida"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal de Confirmação de Exclusão Customizado para evitar limitação do Iframe */}
      {matchToDelete && createPortal(
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in text-center">
          <div className="bg-slate-900 border border-red-500/30 rounded-3xl p-6 max-w-sm w-full shadow-2xl transform scale-100 transition-all duration-300">
            <div className="w-12 h-12 bg-red-500/10 border border-red-500/30 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            
            <h3 className="text-lg font-black uppercase tracking-tight italic text-slate-100 mb-2 font-headline">
              Deseja realmente excluir?
            </h3>
            
            <p className="text-sm text-slate-400 mb-6 font-medium leading-relaxed">
              Tem certeza que deseja excluir este confronto permanentemente? Todos os gols associados a este jogo serão removidos do banco. Tem certeza de que deseja mesmo?
            </p>
            
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => setMatchToDelete(null)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-755 text-slate-300 font-bold rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDeleteMatch}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 hover:shadow-lg hover:shadow-red-500/20 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
