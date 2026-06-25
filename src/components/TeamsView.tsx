import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Users, 
  Trash2, 
  Edit, 
  Plus, 
  AlertTriangle, 
  User, 
  Check, 
  Image as ImageIcon,
  CheckCircle,
  FileText
} from 'lucide-react';
import { Team, Player } from '../types';

interface TeamsViewProps {
  teams: Team[];
  players: Player[];
  onSaveTeam: (team: Partial<Team> & { players: Player[] }) => Promise<any>;
  onDeleteTeam: (id: string, force?: boolean) => Promise<any>;
  showAlert: (title: string, message: string) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function TeamsView({ 
  teams, 
  players, 
  onSaveTeam, 
  onDeleteTeam,
  showAlert,
  showConfirm,
  showToast
}: TeamsViewProps) {
  
  // Estado para cadastro / edição
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [teamName, setTeamName] = useState('');
  const [flagPath, setFlagPath] = useState('');
  const [teamPlayers, setTeamPlayers] = useState<Player[]>([]);
  
  // Estados para Modal de Confirmação de Exclusão de Seleção
  const [deleteConfirmTeam, setDeleteConfirmTeam] = useState<Team | null>(null);
  const [deleteErrorWithMatches, setDeleteErrorWithMatches] = useState<string | null>(null);

  // Impedir rolagem da página de fundo quando o modal de confirmação estiver aberto
  useEffect(() => {
    if (deleteConfirmTeam) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [deleteConfirmTeam]);
  
  // Estado para adicionar um jogador temporário no form
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerStatus, setNewPlayerStatus] = useState<'Titular' | 'Reserva'>('Titular');
  const [newPlayerPosition, setNewPlayerPosition] = useState<'Goleiro' | 'Defensor' | 'Meia' | 'Atacante'>('Atacante');

  // Controle de erros e validações
  const [validationError, setValidationError] = useState('');
  const [isSubmitDisabled, setIsSubmitDisabled] = useState(true);

  // Carregar dados de edição quando houver mudança do time sendo editado
  useEffect(() => {
    if (editingTeam) {
      setTeamName(editingTeam.name);
      setFlagPath(editingTeam.flag_path);
      // Filtrar jogadores que pertencem a essa seleção
      const existingPlayers = players.filter((p) => p.team_id === editingTeam.id);
      setTeamPlayers(existingPlayers);
    } else {
      setTeamName('');
      setFlagPath('');
      setTeamPlayers([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingTeam]);

  // Validar elenco em tempo real
  useEffect(() => {
    const goalkeepers = teamPlayers.filter(p => p.is_goalkeeper && p.is_starter);
    const lineStarters = teamPlayers.filter(p => !p.is_goalkeeper && p.is_starter);
    const reserves = teamPlayers.filter(p => p.is_reserve);

    const gkCount = goalkeepers.length;
    const lineCount = lineStarters.length;
    const resCount = reserves.length;

    let errorMsg = '';
    let disabled = false;

    if (!teamName.trim()) {
      errorMsg = 'Informe o nome da seleção.';
      disabled = true;
    } else if (gkCount !== 1) {
      errorMsg = `Nota: Requer exatamente 1 Goleiro Titular (Atuais: ${gkCount}/1) para ser Elegível.`;
    } else if (lineCount !== 5) {
      errorMsg = `Nota: Requer exatamente 5 Titulares de Linha (Atuais: ${lineCount}/5) para ser Elegível.`;
    } else if (resCount > 2) {
      errorMsg = `Nota: O limite de reservas é de no máximo 2 jogadores (Atuais: ${resCount}/2) para ser Elegível.`;
    }

    setValidationError(errorMsg);
    setIsSubmitDisabled(disabled);
  }, [teamPlayers, teamName]);

  // Processar upload local da bandeira via Base64
  const handleFlagUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      showAlert('Formato de Imagem', 'Formato de mídia inválido. Por favor use imagens PNG, JPG ou WEBP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showAlert('Arquivo Muito Grande', 'O arquivo excedeu o limite máximo de 2MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setFlagPath(event.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  // Adicionar jogador ao elenco temporário
  const handleAddPlayerToTeam = () => {
    if (!newPlayerName.trim()) {
      showAlert('Nome Requerido', 'Informe o nome do jogador.');
      return;
    }

    const isGoalkeeper = newPlayerPosition === 'Goleiro';
    const isStarter = newPlayerStatus === 'Titular';
    const isReserve = newPlayerStatus === 'Reserva';

    // Se já tiver 1 goleiro e estiver tentando adicionar outro...
    if (isGoalkeeper && isStarter && teamPlayers.some(p => p.is_goalkeeper && p.is_starter)) {
      showAlert('Aviso de Elenco', 'A seleção já possui 1 goleiro titular. Remova o atual antes de trocar.');
      return;
    }

    // Se já tiver 5 titulares de linha...
    if (!isGoalkeeper && isStarter && teamPlayers.filter(p => !p.is_goalkeeper && p.is_starter).length >= 5) {
      showAlert('Aviso de Elenco', 'A seleção já possui o limite máximo de 5 titulares de linha.');
      return;
    }

    // Se já tiver 2 reservas...
    if (isReserve && teamPlayers.filter(p => p.is_reserve).length >= 2) {
      showAlert('Aviso de Elenco', 'A seleção já possui o limite máximo de 2 reservas.');
      return;
    }

    const tempPlayer: Player = {
      id: 'p_temp_' + Math.random().toString(36).substr(2, 9),
      team_id: editingTeam?.id || '',
      name: newPlayerName.trim(),
      position: newPlayerPosition,
      is_goalkeeper: isGoalkeeper,
      is_starter: isStarter,
      is_reserve: isReserve,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    setTeamPlayers([...teamPlayers, tempPlayer]);
    setNewPlayerName('');
  };

  // Remover jogador do elenco temporário
  const handleRemovePlayerFromTeam = (id: string) => {
    setTeamPlayers(teamPlayers.filter((p) => p.id !== id));
  };

  // Submeter formulário principal
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;

    try {
      const payload = {
        ...(editingTeam ? { id: editingTeam.id } : {}),
        name: teamName.trim(),
        flag_path: flagPath,
        players: teamPlayers.map(p => ({
          ...p,
          id: (p.id && typeof p.id === 'string' && p.id.startsWith('p_temp_')) ? '' : p.id
        }))
      };

      await onSaveTeam(payload);
      
      setEditingTeam(null);
      setTeamName('');
      setFlagPath('');
      setTeamPlayers([]);
      if (showToast) showToast('Seleção salva com sucesso!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Ocorreu um erro ao salvar a seleção: ' + err.message);
    }
  };

  // Iniciar fluxo de exclusão de seleção
  const handleDeleteClick = (teamId: string) => {
    const target = teams.find(t => t.id === teamId);
    if (!target) return;
    setDeleteConfirmTeam(target);
    setDeleteErrorWithMatches(null);
  };

  const handleConfirmDelete = async (force: boolean) => {
    if (!deleteConfirmTeam) return;
    try {
      await onDeleteTeam(deleteConfirmTeam.id, force);
      setDeleteConfirmTeam(null);
      setDeleteErrorWithMatches(null);
      if (showToast) showToast('Seleção excluída com sucesso!', 'warning');
    } catch (err: any) {
      if (err.message && (err.message.includes('jogos') || err.message.includes('registrados'))) {
        setDeleteErrorWithMatches(err.message);
      } else {
        showAlert('Erro', 'Falha ao excluir: ' + err.message);
        setDeleteConfirmTeam(null);
        setDeleteErrorWithMatches(null);
      }
    }
  };

  return (
    <div id="teams-view-container" className="grid grid-cols-1 xl:grid-cols-12 gap-8 w-full animate-fade-in text-left">
      {/* Coluna Esquerda: Formulário Cadastro */}
      <div className="xl:col-span-5 flex flex-col gap-6">
        <div id="form-card-team" className="bg-slate-900/60 rounded-3xl p-6 relative overflow-hidden border border-white/5 shadow-2xl group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-bl-full -z-10 group-hover:bg-blue-600/10 transition-colors"></div>
          
          <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline mb-6 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-400" />
            {editingTeam ? 'Editar Seleção' : 'Nova Seleção'}
          </h4>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Nome da Seleção */}
            <div className="flex flex-col gap-2">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Nome da Seleção
              </label>
              <input 
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Ex: Brasil, Alemanha, Tigers FC..."
                className="w-full bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-slate-100 outline-none focus:border-blue-500/50 transition-all placeholder:text-slate-600"
                required
              />
            </div>

            {/* Upload Bandeira */}
            <div className="flex flex-col gap-2">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Bandeira / Escudo
              </label>
              <div className="flex items-center gap-4 p-4 rounded-2xl border border-dashed border-white/10 bg-slate-950/40">
                <div className="w-16 h-16 rounded-full border border-white/10 overflow-hidden flex items-center justify-center bg-slate-950 relative group cursor-pointer shrink-0">
                  {flagPath ? (
                    <img 
                      referrerPolicy="no-referrer"
                      src={flagPath} 
                      alt="Flag Preview" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="text-slate-500 w-6 h-6 group-hover:text-blue-400 transition-colors" />
                  )}
                  <input 
                    type="file"
                    accept="image/*"
                    onChange={handleFlagUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-slate-300">
                    Clique no círculo para subir imagem
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    PNG, JPG ou WEBP. Máx 2MB.
                  </p>
                </div>
              </div>
            </div>

            <hr className="border-white/5 my-1" />

            {/* Construtor de Elenco */}
            <div className="flex flex-col gap-2.5">
              <div className="flex justify-between items-center mb-1 select-none">
                <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                  Adicionar Integrantes
                </label>
                {validationError ? (
                  <span className="px-2.5 py-1.5 rounded-full bg-red-500/10 border border-red-500/25 text-red-400 font-mono text-[9px] flex items-center gap-1 uppercase font-bold tracking-widest">
                    <AlertTriangle className="w-3 h-3" /> Incompleto
                  </span>
                ) : (
                  <span className="px-2.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono text-[9px] flex items-center gap-1 uppercase font-bold tracking-widest animate-pulse">
                    <CheckCircle className="w-3 h-3" /> Elegível
                  </span>
                )}
              </div>

              {/* Registro Form Jogador */}
              <div className="flex flex-wrap gap-2">
                <input 
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  placeholder="Nome do Atleta..."
                  className="flex-1 min-w-[130px] bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-blue-500/50 transition-all placeholder:text-slate-600"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddPlayerToTeam();
                    }
                  }}
                />
                
                <select
                  value={newPlayerStatus}
                  onChange={(e) => {
                    setNewPlayerStatus(e.target.value as 'Titular' | 'Reserva');
                  }}
                  className="bg-slate-950 border border-white/5 rounded-xl px-2 py-2 text-xs text-slate-300 focus:border-blue-500/50 outline-none"
                >
                  <option value="Titular">Titular</option>
                  <option value="Reserva">Reserva</option>
                </select>

                <select
                  value={newPlayerPosition}
                  onChange={(e) => {
                    setNewPlayerPosition(e.target.value as any);
                  }}
                  className="bg-slate-950 border border-white/5 rounded-xl px-2 py-2 text-xs text-slate-300 focus:border-blue-500/50 outline-none"
                >
                  <option value="Goleiro">Goleiro</option>
                  <option value="Defensor">Defensor</option>
                  <option value="Meia">Meia</option>
                  <option value="Atacante">Atacante</option>
                </select>

                <button
                  type="button"
                  onClick={handleAddPlayerToTeam}
                  className="bg-slate-950 border border-white/5 hover:border-blue-500/30 text-blue-400 p-2 rounded-xl transition-all flex items-center justify-center w-10 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Lista Visual dos jogadores adicionados para a seleção sendo editada */}
              <div className="mt-3 border border-white/5 rounded-2xl bg-slate-950/40 p-2 max-h-[220px] overflow-y-auto flex flex-col gap-1 text-left">
                {teamPlayers.length === 0 ? (
                  <div className="py-8 text-center text-slate-500 flex flex-col items-center select-none">
                    <User className="w-8 h-8 mb-1.5 opacity-40 text-slate-400" />
                    <span className="text-xs font-semibold">Sem elenco cadastrado</span>
                    <span className="text-[10px] mt-1 font-mono text-center max-w-[220px] leading-relaxed">
                      Requer 1 Goleiro titular, 5 Titulares de Linha e no máximo 2 Reservas.
                    </span>
                  </div>
                ) : (
                  teamPlayers.map((player) => (
                    <div 
                      key={player.id}
                      className="flex items-center justify-between text-xs bg-slate-950/60 p-2.5 rounded-xl border border-white/5 hover:border-blue-500/20 transition-all text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${
                          player.is_goalkeeper 
                            ? 'bg-amber-500' 
                            : player.is_reserve 
                              ? 'bg-indigo-400' 
                              : 'bg-blue-400' 
                        }`}></span>
                        <span className="font-bold text-slate-200">{player.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">({player.position})</span>
                      </div>
                      
                      <button
                        type="button"
                        onClick={() => handleRemovePlayerFromTeam(player.id)}
                        className="text-slate-500 hover:text-red-400 transition-colors p-1"
                        title="Remover Jogador"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Aviso de erro de validação */}
            {validationError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-2xl flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-medium text-[11px] text-left">{validationError}</span>
              </div>
            )}

            {/* Submit */}
            <div className="mt-2">
              <button
                type="submit"
                disabled={isSubmitDisabled}
                className={`w-full py-3 rounded-xl font-headline text-xs font-black uppercase italic tracking-wider transition-all ${
                  isSubmitDisabled
                    ? 'bg-slate-800 text-slate-600 border border-transparent cursor-not-allowed opacity-[0.4]'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:shadow-lg hover:shadow-blue-500/10 cursor-pointer'
                }`}
              >
                {editingTeam ? 'Atualizar Seleção' : 'Salvar Seleção'}
              </button>
              {editingTeam && (
                <button
                  type="button"
                  onClick={() => setEditingTeam(null)}
                  className="w-full mt-2 py-2 border border-white/5 hover:border-red-500/30 text-slate-400 hover:text-red-400 rounded-xl text-xs font-headline font-bold uppercase italic tracking-wider transition-all cursor-pointer"
                >
                  Cancelar Edição
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Coluna Direita: Tabela Seleções Cadastradas */}
      <div className="xl:col-span-7 flex flex-col min-w-0">
        <div id="table-card-teams" className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 flex-1 flex flex-col shadow-2xl backdrop-blur-md min-w-0">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
            <h4 className="text-lg sm:text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline flex items-center gap-2 whitespace-nowrap min-w-0">
              <Users className="w-5 h-5 text-blue-400 flex-shrink-0" />
              Seleções Cadastradas
            </h4>
            <span className="bg-slate-950 px-3.5 py-1 rounded-xl border border-white/5 font-mono text-xs text-blue-400 font-bold flex-shrink-0">
              Total: {teams.length}
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-[10px] text-slate-500 uppercase font-mono font-bold tracking-widest">
                  <th className="py-3 px-4 w-16">Escudo</th>
                  <th className="py-3 px-4">Nome da Seleção</th>
                  <th className="py-3 px-4 text-center">Atletas registrados</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="text-sm text-slate-200 divide-y divide-white/5">
                {teams.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500 font-medium">
                      Nenhuma seleção cadastrada no banco SQLite local.
                    </td>
                  </tr>
                ) : (
                  teams.map((team) => {
                    const teamAtletas = players.filter((p) => p.team_id === team.id);
                    const isGKValid = teamAtletas.filter(p => p.is_goalkeeper && p.is_starter).length === 1;
                    const isLineValid = teamAtletas.filter(p => !p.is_goalkeeper && p.is_starter).length === 5;
                    const isReservesValid = teamAtletas.filter(p => p.is_reserve).length <= 2;
                    const isSquadComplete = isGKValid && isLineValid && isReservesValid;

                    return (
                      <tr 
                        key={team.id}
                        id={`team-row-${team.id}`}
                        className="hover:bg-slate-800/20 transition-all group"
                      >
                        <td className="py-3.5 px-4">
                          <div className="w-10 h-10 rounded-full border border-white/10 overflow-hidden flex items-center justify-center bg-slate-950">
                            {team.flag_path ? (
                              <img 
                                referrerPolicy="no-referrer"
                                src={team.flag_path} 
                                alt={team.name} 
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="text-slate-600 w-5 h-5" />
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-bold select-all">
                          <span className="font-headline font-black uppercase tracking-tight italic text-base text-slate-200">{team.name}</span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-300">
                          {teamAtletas.length}/8
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {isSquadComplete ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-[9px] uppercase tracking-wider font-bold">
                              Elegível
                            </span>
                          ) : (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-400 font-mono text-[9px] uppercase tracking-wider font-bold">
                              Incompleto
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex justify-end gap-2 transition-opacity">
                            <button
                              onClick={() => {
                                setEditingTeam(team);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="p-1.5 rounded-lg hover:bg-slate-850 text-slate-400 hover:text-blue-400 transition-all cursor-pointer"
                              title="Editar Seleção"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteClick(team.id)}
                              className="p-1.5 rounded-lg hover:bg-slate-850 text-slate-400 hover:text-red-400 transition-all cursor-pointer"
                              title="Excluir Seleção"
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

      {/* Modal de Confirmação de Exclusão */}
      {deleteConfirmTeam && createPortal(
        <div id="delete-team-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-fade-in text-left">
          <div className="bg-slate-900 border border-[#0026D9]/30 rounded-3xl max-w-md w-full p-6 shadow-2xl relative overflow-hidden flex flex-col gap-5">
            <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-bl-full pointer-events-none"></div>
            
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-red-500/10 text-red-500 border border-red-500/20">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h5 className="text-lg font-black uppercase font-headline tracking-tight text-white italic leading-none">
                  Excluir Seleção?
                </h5>
                <p className="text-xs text-slate-400 mt-1">
                  Esta ação é do sistema e não pode ser desfeita.
                </p>
              </div>
            </div>

            <div className="text-sm text-slate-300 leading-relaxed bg-slate-950/40 border border-white/5 p-4 rounded-2xl font-medium">
              Tem certeza de que deseja remover a seleção <strong className="text-white uppercase italic">{deleteConfirmTeam.name}</strong>?
              {deleteConfirmTeam.flag_path && (
                <div className="flex items-center gap-3 mt-3 pt-3 border-t border-white/5">
                  <div className="w-8 h-8 rounded-full overflow-hidden border border-white/10 bg-black">
                    <img src={deleteConfirmTeam.flag_path} alt="" className="w-full h-full object-cover" />
                  </div>
                  <span className="text-xs text-slate-400">Escudo e atletas vinculados serão desassociados.</span>
                </div>
              )}
            </div>

            {/* Caso haja jogos vinculados e necessite confirmação forçada */}
            {deleteErrorWithMatches ? (
              <div className="flex flex-col gap-3 p-4 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs">
                <div className="flex gap-2 font-bold uppercase tracking-wider font-mono">
                  <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                  Atenção: Jogos Existentes!
                </div>
                <p className="leading-relaxed">
                  {deleteErrorWithMatches}
                </p>
                <p className="font-semibold text-slate-300">
                  Deseja realmente prosseguir com a exclusão forçada? Isso apagará também todo o histórico de confrontos e gols desta seleção.
                </p>
              </div>
            ) : null}

            <div className="flex gap-3 justify-end mt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmTeam(null);
                  setDeleteErrorWithMatches(null);
                }}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-headline font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Cancelar
              </button>
              
              {deleteErrorWithMatches ? (
                <button
                  type="button"
                  onClick={() => handleConfirmDelete(true)}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl text-xs font-headline font-bold uppercase tracking-wider shadow-lg shadow-red-950/50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Forçar Exclusão
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleConfirmDelete(false)}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl text-xs font-headline font-bold uppercase tracking-wider shadow-lg shadow-red-950/50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
