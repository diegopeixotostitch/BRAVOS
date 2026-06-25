import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  User, 
  Trash2, 
  Plus, 
  Search, 
  Check, 
  Shield, 
  AlertTriangle,
  Pencil,
  X
} from 'lucide-react';
import { Team, Player } from '../types';

interface PlayersViewProps {
  teams: Team[];
  players: Player[];
  onAddPlayer: (player: Omit<Player, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdatePlayer: (id: string, data: Partial<Player>) => Promise<any>;
  onDeletePlayer: (id: string) => Promise<any>;
  showAlert: (title: string, message: string) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function PlayersView({
  teams,
  players,
  onAddPlayer,
  onUpdatePlayer,
  onDeletePlayer,
  showAlert,
  showConfirm,
  showToast
}: PlayersViewProps) {
  
  // Cadastro de novo jogador isolado
  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState('');
  const [position, setPosition] = useState('Defensor');
  const [isStarter, setIsStarter] = useState(true);

  // Estado para Modal de Confirmação de Exclusão de Atleta
  const [deleteConfirmPlayer, setDeleteConfirmPlayer] = useState<Player | null>(null);

  // Estado para Modal de Edição de Atleta
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [editName, setEditName] = useState('');
  const [editPosition, setEditPosition] = useState('Defensor');
  const [editIsStarter, setEditIsStarter] = useState(true);

  const handleEditClick = (player: Player) => {
    setEditingPlayer(player);
    setEditName(player.name);
    setEditPosition(player.position);
    setEditIsStarter(player.is_starter);
  };

  const handleEditSubmit = async () => {
    if (!editingPlayer) return;
    if (!editName.trim()) {
      showAlert('Atenção', 'O nome do atleta não pode ficar vazio.');
      return;
    }
    try {
      await onUpdatePlayer(editingPlayer.id, {
        name: editName.trim(),
        position: editPosition,
        is_goalkeeper: editPosition === 'Goleiro',
        is_starter: editIsStarter,
        is_reserve: !editIsStarter
      });
      setEditingPlayer(null);
      if (showToast) showToast('Atleta atualizado com sucesso!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao atualizar atleta: ' + err.message);
    }
  };

  // Impedir rolagem da página de fundo quando o modal de confirmação estiver aberto
  useEffect(() => {
    if (deleteConfirmPlayer || editingPlayer) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [deleteConfirmPlayer, editingPlayer]);

  // Certificar que o time selecionado inicial mude quando a lista de seleções for carregada ou atualizada
  useEffect(() => {
    if (teams.length > 0 && !teamId) {
      setTeamId(teams[0].id);
    }
  }, [teams, teamId]);

  // Filtros de busca
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTeamId, setFilterTeamId] = useState('all');

  // Registrar atleta
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showAlert('Nome Requerido', 'Nome do jogador é obrigatório.');
      return;
    }
    if (!teamId) {
      showAlert('Atenção', 'Selecione uma seleção para o jogador.');
      return;
    }

    const isGoalkeeper = position === 'Goleiro';

    try {
      const teamPlayers = players.filter(p => p.team_id === teamId);
      
      if (isGoalkeeper && isStarter && teamPlayers.some(p => p.is_goalkeeper && p.is_starter)) {
        showAlert('Aviso de Elenco', 'Atenção: Esta equipe já possui 1 goleiro titular cadastrado. Ele foi adicionado, mas configure o elenco no painel de Seleções para evitar inconsistências.');
      }
      
      const lineStarters = teamPlayers.filter(p => !p.is_goalkeeper && p.is_starter);
      if (!isGoalkeeper && isStarter && lineStarters.length >= 5) {
        showAlert('Aviso de Elenco', 'Atenção: Esta equipe já atingiu o limite de 5 titulares de linha. Ele foi adicionado, mas configure o elenco no painel de Seleções para evitar inconsistências.');
      }

      await onAddPlayer({
        team_id: teamId,
        name: name.trim(),
        position: position,
        is_goalkeeper: isGoalkeeper,
        is_starter: isStarter,
        is_reserve: !isStarter
      });

      setName('');
      if (showToast) showToast('Jogador adicionado com sucesso!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro: ' + err.message);
    }
  };

  // Iniciar fluxo de exclusão de atleta
  const handleDeleteClick = (player: Player) => {
    setDeleteConfirmPlayer(player);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmPlayer) return;
    try {
      await onDeletePlayer(deleteConfirmPlayer.id);
      setDeleteConfirmPlayer(null);
      if (showToast) showToast('Jogador excluído com sucesso!', 'warning');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao excluir atleta: ' + err.message);
      setDeleteConfirmPlayer(null);
    }
  };

  // Filtrar lista de atletas exibida
  const filteredPlayers = players.filter((player) => {
    const matchesSearch = player.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTeam = filterTeamId === 'all' || player.team_id === filterTeamId;
    return matchesSearch && matchesTeam;
  });

  return (
    <div id="players-view-container" className="grid grid-cols-1 xl:grid-cols-12 gap-8 w-full animate-fade-in text-left">
      
      {/* Coluna Esquerda: Cadastro de Jogador */}
      <div className="xl:col-span-4 flex flex-col gap-6">
        <div className="bg-slate-900/60 rounded-3xl p-6 relative overflow-hidden border border-white/5 shadow-2xl group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-bl-full -z-10 group-hover:bg-blue-600/10 transition-colors"></div>
          
          <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline mb-6 flex items-center gap-2">
            <User className="w-5 h-5 text-blue-400" />
            Adicionar Atleta
          </h4>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            
            {/* Nome Atleta */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Nome do Atleta
              </label>
              <input 
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Cristiano Ronaldo, Lionel Messi..."
                className="w-full bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-slate-100 outline-none focus:border-blue-500/50 transition-all placeholder:text-slate-600"
                required
              />
            </div>

            {/* Seleção do Atleta */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Seleção / Clube
              </label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-150 outline-none focus:border-blue-500/50 transition-all font-medium"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            {/* Posição de Campo */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Posição de Campo
              </label>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-150 outline-none focus:border-blue-500/50 transition-all font-medium"
              >
                <option value="Goleiro">Goleiro</option>
                <option value="Defensor">Defensor</option>
                <option value="Meia">Meia</option>
                <option value="Atacante">Atacante</option>
              </select>
            </div>

            {/* Atributo Escalação */}
            <div className="flex flex-col gap-1.5 select-none">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Status da Atividade
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsStarter(true)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold uppercase transition-all cursor-pointer font-headline italic tracking-wider ${
                    isStarter 
                      ? 'bg-blue-600/10 border-blue-500/30 text-blue-400 font-bold' 
                      : 'border-white/5 text-slate-500'
                  }`}
                >
                  Titular
                </button>
                <button
                  type="button"
                  onClick={() => setIsStarter(false)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold uppercase transition-all cursor-pointer font-headline italic tracking-wider ${
                    !isStarter 
                      ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400 font-bold' 
                      : 'border-white/5 text-slate-500'
                  }`}
                >
                  Reserva
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              className="w-full mt-2 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-headline text-xs font-black uppercase italic tracking-wider rounded-xl hover:shadow-lg hover:shadow-blue-500/10 transition-all cursor-pointer"
            >
              Adicionar Atleta
            </button>
          </form>
        </div>
      </div>

      {/* Coluna Direita: Tabela de Atletas */}
      <div className="xl:col-span-8 flex flex-col">
        <div className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 flex-1 flex flex-col shadow-2xl backdrop-blur-md">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline flex items-center gap-2">
              <User className="w-5 h-5 text-blue-400" />
              Elenco Geral
            </h4>

            {/* Barra de Filtros rápidos */}
            <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
              <div className="relative flex-1 md:w-48">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-550 w-3.5 h-3.5" />
                <input 
                  type="text"
                  placeholder="Pesquisar..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-white/5 rounded-lg text-xs text-slate-100 outline-none focus:border-blue-500/20 placeholder:text-slate-600"
                />
              </div>

              <select
                value={filterTeamId}
                onChange={(e) => setFilterTeamId(e.target.value)}
                className="bg-slate-950 border border-white/5 rounded-lg px-2 py-1.5 text-xs text-slate-300 outline-none"
              >
                <option value="all">Filtro: Todas seleções</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Tabela */}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-[10px] text-slate-500 uppercase font-mono font-bold tracking-widest">
                  <th className="py-2.5 px-4">Nome do Atleta</th>
                  <th className="py-2.5 px-4">Seleção</th>
                  <th className="py-2.5 px-4 text-center">Posição</th>
                  <th className="py-2.5 px-4 text-center">Escalação</th>
                  <th className="py-2.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="text-sm text-slate-200 divide-y divide-white/5">
                {filteredPlayers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500 font-medium">
                      Nenhum atleta cadastrado com os filtros ativos.
                    </td>
                  </tr>
                ) : (
                  filteredPlayers.map((player) => {
                    const team = teams.find((t) => t.id === player.team_id);
                    return (
                      <tr key={player.id} className="hover:bg-slate-800/20 transition-colors group">
                        <td className="py-3 px-4 font-bold select-all text-slate-100">
                          {player.name}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 select-all">
                            {team?.flag_path && (
                              <span className="w-4.5 h-4.5 rounded-full overflow-hidden border border-white/10 shrink-0">
                                <img src={team?.flag_path} className="w-full h-full object-cover" alt="" />
                              </span>
                            )}
                            <span className="font-headline font-black uppercase tracking-tight italic text-xs text-slate-300">{team?.name || 'Não escalado'}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-xs text-slate-400">
                          {player.position}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {player.is_starter ? (
                            <span className="inline-block px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-mono text-[9px] uppercase tracking-wide font-bold">
                              Titular
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-mono text-[9px] uppercase tracking-wide font-bold">
                              Reserva
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEditClick(player)}
                              className="p-1.5 rounded-lg hover:bg-blue-500/15 text-slate-400 hover:text-blue-400 transition-all cursor-pointer inline-flex items-center justify-center"
                              title="Editar jogador"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteClick(player)}
                              className="p-1.5 rounded-lg hover:bg-slate-850/60 text-slate-400 hover:text-red-400 transition-all cursor-pointer inline-flex items-center justify-center"
                              title="Remover jogador"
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

      {/* Modal de Edição de Atleta */}
      {editingPlayer && createPortal(
        <div id="edit-player-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fade-in text-left">
          <div className="bg-slate-900 border border-[#0026D9]/30 rounded-3xl max-w-md w-full p-6 shadow-2xl relative overflow-hidden flex flex-col gap-5">
            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-bl-full pointer-events-none"></div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h5 className="text-lg font-black uppercase font-headline tracking-tight text-white italic leading-none">Editar Atleta</h5>
                  <p className="text-xs text-slate-400 mt-0.5">Altere os dados do atleta abaixo</p>
                </div>
              </div>
              <button onClick={() => setEditingPlayer(null)} className="p-1.5 rounded-xl text-slate-500 hover:text-white hover:bg-slate-800 transition-all cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Nome */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">Nome do Atleta</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-slate-100 outline-none focus:border-blue-500/50 transition-all placeholder:text-slate-600 text-sm"
                  autoFocus
                />
              </div>

              {/* Posição */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">Posição de Campo</label>
                <select
                  value={editPosition}
                  onChange={(e) => setEditPosition(e.target.value)}
                  className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-100 outline-none focus:border-blue-500/50 transition-all"
                >
                  <option value="Goleiro">Goleiro</option>
                  <option value="Defensor">Defensor</option>
                  <option value="Meia">Meia</option>
                  <option value="Atacante">Atacante</option>
                </select>
              </div>

              {/* Status */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">Status da Atividade</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditIsStarter(true)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold uppercase transition-all cursor-pointer font-headline italic tracking-wider ${editIsStarter ? 'bg-blue-600/10 border-blue-500/30 text-blue-400' : 'border-white/5 text-slate-500'}`}
                  >Titular</button>
                  <button
                    type="button"
                    onClick={() => setEditIsStarter(false)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold uppercase transition-all cursor-pointer font-headline italic tracking-wider ${!editIsStarter ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' : 'border-white/5 text-slate-500'}`}
                  >Reserva</button>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-1">
              <button
                type="button"
                onClick={() => setEditingPlayer(null)}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-headline font-bold uppercase tracking-wider transition-all cursor-pointer"
              >Cancelar</button>
              <button
                type="button"
                onClick={handleEditSubmit}
                className="flex-1 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-headline font-bold uppercase tracking-wider shadow-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal de Confirmação de Exclusão de Atleta */}
      {deleteConfirmPlayer && createPortal(
        <div id="delete-player-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-fade-in text-left">
          <div className="bg-slate-900 border border-[#0026D9]/30 rounded-3xl max-w-md w-full p-6 shadow-2xl relative overflow-hidden flex flex-col gap-5">
            <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-bl-full pointer-events-none"></div>
            
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-red-500/10 text-red-500 border border-red-500/20">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h5 className="text-lg font-black uppercase font-headline tracking-tight text-white italic leading-none">
                  Excluir Atleta?
                </h5>
                <p className="text-xs text-slate-400 mt-1">
                  Esta ação é do sistema e não pode ser desfeita.
                </p>
              </div>
            </div>

            <div className="text-sm text-slate-300 leading-relaxed bg-slate-950/40 border border-white/5 p-4 rounded-2xl font-medium">
              Tem certeza de que deseja remover o atleta <strong className="text-white uppercase italic">{deleteConfirmPlayer.name}</strong>?
              <div className="mt-3 pt-3 border-t border-white/5 flex flex-col gap-1 text-xs text-slate-400 font-sans">
                <div>Posição: <span className="text-slate-200 font-bold">{deleteConfirmPlayer.position}</span></div>
                <div>Função: <span className="text-slate-200 font-bold">{deleteConfirmPlayer.is_starter ? 'Titular' : 'Reserva'}</span></div>
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmPlayer(null)}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-headline font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-3 px-4 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl text-xs font-headline font-bold uppercase tracking-wider shadow-lg shadow-red-950/50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Confirmar
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
