import React, { useState } from 'react';
import { 
  Settings, 
  RefreshCw, 
  Tv, 
  Trash2, 
  Database, 
  Check, 
  Hourglass,
  ToggleLeft,
  Palette,
  Printer,
  FileText
} from 'lucide-react';
import { Team, Player, Match, Goal } from '../types';

interface SettingsViewProps {
  currentModeSetting: 'live' | 'next' | 'matches' | 'standings' | 'scorers';
  autoRotateSetting: boolean;
  rotateIntervalSetting: number;
  tvThemeSetting: string;
  onUpdateTVSettings: (settings: {
    current_mode: 'live' | 'next' | 'matches' | 'standings' | 'scorers';
    auto_rotate: boolean;
    rotate_interval: number;
    tv_theme?: string;
  }) => Promise<any>;
  onResetDatabase: () => Promise<any>;
  onClearDatabase: () => Promise<any>;
  showAlert: (title: string, message: string) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function SettingsView({
  currentModeSetting,
  autoRotateSetting,
  rotateIntervalSetting,
  tvThemeSetting = 'neon_cyber',
  onUpdateTVSettings,
  onResetDatabase,
  onClearDatabase,
  showAlert,
  showConfirm,
  showToast
}: SettingsViewProps) {
  
  // Estados locais para formulário
  const [currentMode, setCurrentMode] = useState(currentModeSetting);
  const [autoRotate, setAutoRotate] = useState(autoRotateSetting);
  const [rotateInterval, setRotateInterval] = useState(rotateIntervalSetting);
  const [tvTheme, setTvTheme] = useState(tvThemeSetting);

  // Sincronizar se prop atualizar
  React.useEffect(() => {
    setTvTheme(tvThemeSetting);
  }, [tvThemeSetting]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onUpdateTVSettings({
        current_mode: currentMode,
        auto_rotate: autoRotate,
        rotate_interval: rotateInterval,
        tv_theme: tvTheme
      });
      if (showToast) showToast('Configurações da TV salvas com sucesso!', 'success');
    } catch (err: any) {
      showAlert('Erro', 'Erro ao salvar as configurações: ' + err.message);
    }
  };

  const handleResetData = () => {
    showConfirm(
      'Restaurar Padrões',
      'Tem certeza que deseja restaurar o banco de dados local com as configurações padrão? Isso apagará todas as modificações atuais!',
      async () => {
        try {
          await onResetDatabase();
          showAlert('Sucesso', 'Configurações padrão restauradas com sucesso!');
        } catch (err: any) {
          showAlert('Erro', 'Falha ao restaurar dados padrão: ' + err.message);
        }
      }
    );
  };

  const handleClearData = () => {
    showConfirm(
      'Resetar Campeonato',
      'ATENÇÃO: Isso limpará completamente o banco de dados (excluirá equipes, gols, jogadores e jogos). Esta alteração é permanente. Prosseguir?',
      async () => {
        try {
          await onClearDatabase();
          showAlert('Sucesso', 'Todos os dados foram excluídos. O banco de dados está pronto para uma nova temporada!');
        } catch (err: any) {
          showAlert('Erro', 'Erro ao limpar banco: ' + err.message);
        }
      }
    );
  };

  return (
    <div id="settings-view-box" className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full animate-fade-in text-left">
      
      {/* Bloco 1: Configurações da TV Digital Signage */}
      <div className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 shadow-2xl flex flex-col justify-between backdrop-blur-md">
        <form onSubmit={handleSaveSettings} className="flex flex-col gap-5">
          <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline mb-2 flex items-center gap-2">
            <Tv className="w-5 h-5 text-blue-400" />
            Configuração da TV
          </h4>

          {/* Seletor de Modo Fixo Ativo */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
              Modo de Exibição Fixo da TV
            </label>
            <select
              value={currentMode}
              onChange={(e) => {
                setCurrentMode(e.target.value as any);
              }}
              className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-150 outline-none focus:border-blue-500/50 transition-all font-medium"
            >
              <option value="live">Jogo Ao Vivo (Scoreboard Principal)</option>
              <option value="next">Próximo Jogo (VS e Horários)</option>
              <option value="matches">Tabela Geral do Campeonato (Rodada)</option>
              <option value="standings">Classificação das Equipes (Tabela Completa)</option>
              <option value="scorers">Artilharia (Goleadores)</option>
            </select>
          </div>

          {/* Seletor de DESIGN / TEMA Dinâmico da TV */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-blue-400" />
              Design Arquitetônico da TV
            </label>
            <select
              value={tvTheme}
              onChange={(e) => setTvTheme(e.target.value)}
              className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-150 outline-none focus:border-blue-500/50 transition-all font-medium border-l-4 border-l-blue-500"
            >
              <option value="neon_cyber">⚡ Neon Cyber (Futurista e Vibrante)</option>
              <option value="carbon_sport">🏁 Carbon Sport (Fosco e Alto Contraste)</option>
              <option value="classic_broadcasting">📺 Clássico Sportv (Luminoso e Profissional)</option>
              <option value="sunset_glow">🌅 Sunset Glow (Gradientes Quentes e Elegantes)</option>
            </select>
          </div>

          {/* Toggle Auto Rotação */}
          <div className="flex items-center gap-3 mt-1 cursor-pointer select-none">
            <input 
              type="checkbox"
              id="tv-auto-rotate-checkbox"
              checked={autoRotate}
              onChange={(e) => setAutoRotate(e.target.checked)}
              className="rounded bg-slate-950 border-white/5 text-blue-500 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
            />
            <label htmlFor="tv-auto-rotate-checkbox" className="text-xs text-slate-300 font-semibold cursor-pointer">
              Ativar Rotação Automática de Telas (Auto-Rotate)
            </label>
          </div>

          {/* Intervalo em segundos */}
          {autoRotate && (
            <div className="flex flex-col gap-1.5 animate-fade-in text-left">
              <label className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">
                Tempo Transição de Telas (Segundos)
              </label>
              <input 
                type="number"
                min="3"
                max="300"
                value={rotateInterval}
                onChange={(e) => setRotateInterval(Math.max(3, Number(e.target.value)))}
                className="bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm text-slate-100 font-bold font-mono outline-none focus:border-blue-500/50"
              />
              <span className="text-[10px] text-slate-500">
                A TV passará por cada aba em loop a cada {rotateInterval} segundos.
              </span>
            </div>
          )}

          <button
            type="submit"
            className="w-full mt-4 py-3 h-11 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-headline text-xs font-black uppercase italic tracking-wider rounded-xl hover:shadow-lg hover:shadow-blue-500/10 transition-all cursor-pointer"
          >
            Salvar e Transmitir
          </button>
        </form>
      </div>

      {/* Bloco 2: Gestão de Dados e Seed local */}
      <div className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 shadow-2xl flex flex-col justify-between backdrop-blur-md">
        <div className="flex flex-col gap-4">
          <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline mb-2 flex items-center gap-2">
            <Database className="text-blue-400 w-5 h-5" />
            Banco de Dados do Campeonato
          </h4>
          <p className="text-xs text-slate-500 leading-relaxed font-semibold">
            O Futebol dos Bravos armazena todas as tabelas em um banco de dados local no contêiner, operando offline de forma altamente ágil e responsiva.
          </p>

          <div className="flex flex-col gap-2.5 mt-2">
            {/* Seed mock */}
            <button
              onClick={handleResetData}
              className="w-full py-3.5 px-4 bg-slate-950 border border-white/5 hover:border-blue-500/30 text-blue-400 font-headline text-xs font-black uppercase italic tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Restaurar Configurações Padrão
            </button>

            {/* Clear completely */}
            <button
              onClick={handleClearData}
              className="w-full py-3.5 px-4 bg-slate-950 border border-white/5 hover:border-red-500/30 text-red-400 font-headline text-xs font-black uppercase italic tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Resetar Todo o Campeonato
            </button>
          </div>
        </div>

        <div className="mt-8 p-3.5 bg-slate-950/40 border border-white/5 rounded-2xl flex items-center gap-2.5 select-none justify-center">
          <Check className="text-emerald-400 w-4.5 h-4.5 shrink-0" />
          <span className="text-[10px] text-slate-500 font-mono font-bold uppercase tracking-wider">
            SQLite Conectado & Sincronizado
          </span>
        </div>
      </div>

      {/* Bloco 3: Relatórios e Impressão (Pilar 3) */}
      <div className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 shadow-2xl flex flex-col justify-between backdrop-blur-md md:col-span-2">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-blue-500/10 rounded-2xl border border-blue-500/20 shrink-0">
              <Printer className="text-blue-400 w-6 h-6" />
            </div>
            <div>
              <h4 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline mb-1">
                Relatório de Fechamento (PDF / Impressão)
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed font-semibold max-w-2xl">
                Gere um relatório limpo e profissional contendo a classificação consolidada, a artilharia (Chuteira de Ouro) e todos os confrontos finalizados e agendados do campeonato. Ideal para apresentar a patrocinadores, organizadores e equipes do torneio.
              </p>
            </div>
          </div>
          
          <button
            onClick={() => window.print()}
            className="w-full md:w-auto px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-headline text-xs font-black uppercase italic tracking-widest rounded-xl transition-all shadow-lg hover:shadow-emerald-500/10 cursor-pointer flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Imprimir Relatório
          </button>
        </div>
      </div>

    </div>
  );
}
