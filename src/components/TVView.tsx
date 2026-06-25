import React, { useState, useEffect, useRef } from 'react';
import { 
  Trophy, 
  Tv, 
  Clock, 
  User, 
  CircleDot, 
  ArrowLeft, 
  Flame, 
  Award, 
  ChevronRight, 
  Palette,
  RefreshCw,
  Star
} from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'motion/react';
import { Team, Player, Match, Goal, MatchCard } from '../types';
import { calculateStandings, calculateTopScorers } from '../utils/calculations';

// Ícone de Bola de Futebol Customizado conforme solicitação do usuário (/bola.png)
const SoccerBallIcon = ({ className = 'w-4 h-4', style }: { className?: string; style?: React.CSSProperties }) => (
  <img 
    src="/bola.png"
    className={`${className} object-contain shrink-0`}
    style={style}
    alt="⚽"
    onError={(e) => {
      const target = e.currentTarget;
      // Fallback simples se a imagem falhar ao carregar no container
      target.src = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='40' fill='%23ffffff' stroke='%23334155' stroke-width='8'/><path d='M30,30 L70,70 M70,30 L30,70' stroke='%23334155' stroke-width='6'/></svg>";
    }}
  />
);

interface FloatingDockItem {
  title: string;
  icon: React.ReactNode;
  onClick: () => void;
  active: boolean;
}

// Componente de Dock de Ícones macOS-style com Ampliação por Proximidade (Floating Dock)
function FloatingDock({
  items
}: {
  items: FloatingDockItem[];
}) {
  const mouseX = useMotionValue(Infinity);

  return (
    <motion.div
      onMouseMove={(e) => mouseX.set(e.pageX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      className="flex h-16 items-end gap-3.5 rounded-2xl bg-slate-950/60 border border-white/5 px-4 pb-2.5 shadow-2xl backdrop-blur-xl relative z-50 transition-all select-none"
    >
      {items.map((item, idx) => (
        <FloatingDockIcon key={idx} mouseX={mouseX} item={item} />
      ))}
    </motion.div>
  );
}

function FloatingDockIcon({
  mouseX,
  item
}: {
  mouseX: any;
  item: FloatingDockItem;
  key?: React.Key;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const distance = useTransform(mouseX, (val: number) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  // Mapeamento da distância (entre -150px e +150px) para o tamanho do container (entre 40px e 56px)
  const sizeTransform = useTransform(distance, [-150, 0, 150], [40, 56, 40]);
  const size = useSpring(sizeTransform, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  const [hovered, setHovered] = useState(false);

  return (
    <div className="relative">
      <motion.div
        ref={ref}
        style={{ width: size, height: size }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={item.onClick}
        className={`flex items-center justify-center rounded-full border transition-all duration-200 cursor-pointer select-none active:scale-95 ${
          item.active
            ? 'bg-[#0026D9] border-[#0026D9] text-white shadow-lg shadow-[#0026D9]/40'
            : 'bg-slate-900 border-white/5 text-slate-400 hover:text-white hover:bg-slate-800'
        }`}
      >
        <div className="flex h-5 w-5 items-center justify-center shrink-0">
          {item.icon}
        </div>
      </motion.div>
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, y: 10, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 2, x: '-50%' }}
            className="absolute left-1/2 top-[-36px] -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-950 border border-white/10 px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-widest text-slate-200 shadow-xl"
          >
            {item.title}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface TVViewProps {
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  cards?: MatchCard[];
  currentModeSetting: 'live' | 'next' | 'matches' | 'standings' | 'scorers';
  autoRotateSetting: boolean;
  rotateIntervalSetting: number;
  tvThemeSetting?: string;
}

export default function TVView({
  teams,
  players,
  matches,
  goals,
  cards = [],
  currentModeSetting,
  autoRotateSetting,
  rotateIntervalSetting,
  tvThemeSetting = 'neon_cyber'
}: TVViewProps) {
  
  const [currentMode, setCurrentMode] = useState<'live' | 'next' | 'matches' | 'standings' | 'scorers'>('live');
  const [activeTab, setActiveTab] = useState<'classificacao' | 'artilharia'>('classificacao');
  const [goalOverlay, setGoalOverlay] = useState<{ active: boolean; scorer: string; team: string; logoUrl?: string } | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [tvOverlayMode, setTvOverlayMode] = useState<'none' | 'standings' | 'scorers'>('none');

  // Alternador automático de destaque entre tabela e artilharia na parte inferior do modo live
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTab((prev) => (prev === 'classificacao' ? 'artilharia' : 'classificacao'));
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  // Relógio em tempo real para a contagem regressiva da tela de próximo jogo
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Estado para rodar o vídeo de comemoração de gol no card inferior direito (Pilar 2)
  const [showGoalVideo, setShowGoalVideo] = useState(false);

  const teamsRef = useRef(teams);
  const playersRef = useRef(players);

  useEffect(() => {
    teamsRef.current = teams;
    playersRef.current = players;
  }, [teams, players]);

  // Sincronizar currentMode com a prop currentModeSetting
  useEffect(() => {
    if (currentModeSetting) {
      setCurrentMode(currentModeSetting);
      if (currentModeSetting === 'standings' || currentModeSetting === 'scorers') {
        setTvOverlayMode(currentModeSetting);
      } else {
        setTvOverlayMode('none');
      }
    }
  }, [currentModeSetting]);

  // Implementar Rotação Automática de Telas (Auto-Rotate)
  useEffect(() => {
    if (!autoRotateSetting) return;

    const modes: ('live' | 'next' | 'matches' | 'standings' | 'scorers')[] = ['live', 'next', 'matches', 'standings', 'scorers'];
    let currentIndex = modes.indexOf(currentMode);
    if (currentIndex === -1) currentIndex = 0;

    const timer = setInterval(() => {
      currentIndex = (currentIndex + 1) % modes.length;
      const nextMode = modes[currentIndex];
      
      setCurrentMode(nextMode);
      if (nextMode === 'standings' || nextMode === 'scorers') {
        setTvOverlayMode(nextMode);
      } else {
        setTvOverlayMode('none');
      }

      // Propagar para outros componentes via BroadcastChannel
      try {
        const bc = new BroadcastChannel('futebol_dos_bravos_channel');
        bc.postMessage({ type: 'tv_display_mode', mode: nextMode });
        bc.close();
      } catch {}
    }, rotateIntervalSetting * 1000);

    return () => clearInterval(timer);
  }, [autoRotateSetting, rotateIntervalSetting, currentMode]);

  // Escutar eventos locais de GOOL e mudanças de modo via BroadcastChannel
  useEffect(() => {
    let timeoutId: any = null;
    try {
      const bc = new BroadcastChannel('futebol_dos_bravos_channel');
      
      const handleBroadcastMessage = (e: MessageEvent) => {
        if (e.data && e.data.type === 'gool') {
          const { teamId, playerId } = e.data;
          const scoringTeam = teamsRef.current.find(t => t.id === teamId);
          const scoringPlayer = playersRef.current.find(p => p.id === playerId);
          
          if (scoringTeam && scoringPlayer) {
            if (timeoutId) {
              clearTimeout(timeoutId);
            }
            // Garante que o vídeo do card esteja desligado durante o splash
            setShowGoalVideo(false);

            // Toca o áudio gool.mp3
            try {
              const audio = new Audio('/gool.mp3');
              audio.play().catch(err => console.log('Erro ao tocar gool.mp3:', err));
            } catch (err) {
              console.log('Erro ao carregar áudio:', err);
            }

            setGoalOverlay({
              active: true,
              scorer: scoringPlayer.name,
              team: scoringTeam.name,
              logoUrl: scoringTeam.flag_path
            });

            // Ativa o vídeo no card inferior direito apenas após o splash terminar (6 segundos de duração)
            timeoutId = setTimeout(() => {
              setGoalOverlay(null);
              setShowGoalVideo(true);
            }, 6000);
          }
        } else if (e.data && e.data.type === 'tv_display_mode') {
          const newMode = e.data.mode;
          if (newMode === 'live' || newMode === 'next' || newMode === 'matches') {
            setCurrentMode(newMode);
            setTvOverlayMode('none');
          } else {
            setTvOverlayMode(newMode);
          }
        }
      };

      bc.addEventListener('message', handleBroadcastMessage);
      return () => {
        bc.removeEventListener('message', handleBroadcastMessage);
        if (timeoutId) clearTimeout(timeoutId);
        try { bc.close(); } catch {}
      };
    } catch {
      // Sem suporte local para canais de broadcast
    }
  }, []);

  const handleBackToDashboard = () => {
    window.location.hash = '#/dashboard';
  };

  const dockItems: FloatingDockItem[] = [
    {
      title: "Ao Vivo",
      icon: <CircleDot className="w-5 h-5" />,
      onClick: () => {
        setTvOverlayMode('none');
        setCurrentMode('live');
        try {
          const bc = new BroadcastChannel('futebol_dos_bravos_channel');
          bc.postMessage({ type: 'tv_display_mode', mode: 'live' });
          bc.close();
        } catch {}
      },
      active: (tvOverlayMode === 'none' || !tvOverlayMode) && currentMode === 'live'
    },
    {
      title: "Classificação",
      icon: <Trophy className="w-5 h-5" />,
      onClick: () => {
        setTvOverlayMode('standings');
        try {
          const bc = new BroadcastChannel('futebol_dos_bravos_channel');
          bc.postMessage({ type: 'tv_display_mode', mode: 'standings' });
          bc.close();
        } catch {}
      },
      active: tvOverlayMode === 'standings' || ((tvOverlayMode === 'none' || !tvOverlayMode) && currentMode === 'standings')
    },
    {
      title: "Artilheiros",
      icon: <Star className="w-5 h-5" />,
      onClick: () => {
        setTvOverlayMode('scorers');
        try {
          const bc = new BroadcastChannel('futebol_dos_bravos_channel');
          bc.postMessage({ type: 'tv_display_mode', mode: 'scorers' });
          bc.close();
        } catch {}
      },
      active: tvOverlayMode === 'scorers' || ((tvOverlayMode === 'none' || !tvOverlayMode) && currentMode === 'scorers')
    }
  ];

  // Cálculos dinâmicos
  const standings = calculateStandings(teams, matches);
  const topScorers = calculateTopScorers(teams, players, matches, goals).slice(0, 3);

  // Encontrar o jogo em andamento principal (Live Match)
  const liveMatch = matches.find((m) => m.status === 'live') || matches.find((m) => m.is_current_match) || matches[0];

  // Filtrar e preparar próximos jogos
  const upcomingMatchesFull = matches
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => new Date(a.match_date).getTime() - new Date(b.match_date).getTime());

  const upcomingMatches = upcomingMatchesFull.length > 0
    ? upcomingMatchesFull.slice(0, 2)
    : matches
        .filter((m) => m.id !== (liveMatch ? liveMatch.id : ''))
        .slice(0, 2);

  const homeTeam = liveMatch ? teams.find((t) => t.id === liveMatch.home_team_id) : null;
  const awayTeam = liveMatch ? teams.find((t) => t.id === liveMatch.away_team_id) : null;

  // Filtrar gols e cartões do jogo principal
  const liveMatchGoals = liveMatch ? goals.filter((g) => g.match_id === liveMatch.id) : [];
  const homeGoals = liveMatchGoals.filter((g) => g.team_id === liveMatch.home_team_id);
  const awayGoals = liveMatchGoals.filter((g) => g.team_id === liveMatch.away_team_id);

  const liveMatchCards = liveMatch ? cards.filter((c) => c.match_id === liveMatch.id) : [];
  const homeCards = liveMatchCards.filter((c) => c.team_id === liveMatch.home_team_id);
  const awayCards = liveMatchCards.filter((c) => c.team_id === liveMatch.away_team_id);

  // Helper para agrupar scorers do time de forma ultra-organizada sem repetições
  const getGroupedScorers = (teamGoals: Goal[]) => {
    const counts: { [playerId: string]: number } = {};
    teamGoals.forEach((g) => {
      counts[g.player_id] = (counts[g.player_id] || 0) + 1;
    });
    return Object.entries(counts).map(([playerId, count]) => {
      const playerObj = players.find((p) => p.id === playerId);
      return {
        id: playerId,
        name: playerObj?.name || 'Jogador',
        goalsCount: count,
      };
    });
  };

  const homeScorersGrouped = getGroupedScorers(homeGoals);
  const awayScorersGrouped = getGroupedScorers(awayGoals);

  // Helper para agrupar cartões do time
  const getGroupedCards = (teamCards: MatchCard[]) => {
    const counts: { [playerId: string]: { yellow: number, red: number, blue: number } } = {};
    teamCards.forEach((c) => {
      if (!counts[c.player_id]) {
        counts[c.player_id] = { yellow: 0, red: 0, blue: 0 };
      }
      if (c.type === 'yellow') counts[c.player_id].yellow += 1;
      else if (c.type === 'red') counts[c.player_id].red += 1;
      else if (c.type === 'blue') counts[c.player_id].blue += 1;
    });
    return Object.entries(counts).map(([playerId, val]) => {
      const playerObj = players.find((p) => p.id === playerId);
      return {
        id: playerId,
        name: playerObj?.name || 'Jogador',
        ...val
      };
    });
  };

  const homeCardsGrouped = getGroupedCards(homeCards);
  const awayCardsGrouped = getGroupedCards(awayCards);

  // RESOLVER TEMAS DINÂMICOS DA TV - TODOS SINTONIZADOS COM A MARCA CORPORATIVA "BRAVOS"
  const theme = {
    neon_cyber: {
      bgStyle: {
        backgroundColor: '#0E0E0E', /* Preto Oficial Bravos */
        backgroundImage: 'radial-gradient(circle at 50% 30%, rgba(0, 38, 217, 0.35) 0%, transparent 75%)'
      },
      borderColor: 'border-[#0026D9]/55', /* Azul Oficial Bravos */
      tagColor: 'text-[#E6E6E6] bg-[#0026D9]/20 border border-[#0026D9]/40 shadow-[0_0_15px_rgba(0,38,217,0.3)]',
      cardStyle: 'bg-[#0E0E0E]/92 border border-[#0026D9]/25 shadow-2xl hover:border-[#0026D9]/50 transition-colors',
      cardTitleColor: 'text-transparent bg-clip-text bg-gradient-to-r from-white via-blue-200 to-blue-400',
      accentColor: 'text-blue-500',
      scoreColor: 'text-white drop-shadow-[0_0_20px_rgba(0,38,217,0.7)]',
      standingsFirst: 'bg-[#0026D9]/25 border border-[#0026D9]/35 text-white font-bold',
      scorersFirst: 'bg-[#0026D9]/25 border border-[#0026D9]/35 text-white font-bold',
      badgeBorder: 'border-[#0026D9]/30'
    },
    carbon_sport: {
      bgStyle: {
        backgroundColor: '#0c0c0e',
        backgroundImage: 'radial-gradient(circle at 50% 40%, rgba(0, 38, 217, 0.3) 0%, transparent 75%)'
      },
      borderColor: 'border-[#0026D9]/40',
      tagColor: 'text-blue-400 bg-[#0026D9]/20 border border-neutral-800',
      cardStyle: 'bg-[#0e0e0e]/95 border border-neutral-800 shadow-2xl hover:border-[#0026D9]/40 transition-colors',
      cardTitleColor: 'text-transparent bg-clip-text bg-gradient-to-r from-white to-blue-300',
      accentColor: 'text-blue-500',
      scoreColor: 'text-blue-500 drop-shadow-[0_0_15px_rgba(0,38,217,0.5)]',
      standingsFirst: 'bg-[#0026D9]/20 border border-[#0026D9]/30 text-white font-bold',
      scorersFirst: 'bg-blue-600/20 border border-blue-500/25 text-white font-bold',
      badgeBorder: 'border-neutral-800'
    },
    classic_broadcasting: {
      bgStyle: {
        backgroundColor: '#0E0E0E',
        backgroundImage: 'radial-gradient(circle at 50% 30%, rgba(0, 38, 217, 0.32) 0%, transparent 75%)'
      },
      borderColor: 'border-[#0026D9]/40',
      tagColor: 'text-[#E6E6E6] bg-[#0026D9]/25 border border-white/10',
      cardStyle: 'bg-[#0E0E0E]/90 border border-white/5 shadow-2xl hover:border-[#0026D9]/30 transition-colors',
      cardTitleColor: 'text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-blue-400',
      accentColor: 'text-blue-500',
      scoreColor: 'text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]',
      standingsFirst: 'bg-[#0026D9]/20 border border-emerald-500/30 text-emerald-400 font-bold',
      scorersFirst: 'bg-blue-500/15 border border-[#0026D9]/30 text-white font-bold',
      badgeBorder: 'border-white/10'
    },
    sunset_glow: {
      bgStyle: {
        backgroundColor: '#0E0E0E',
        backgroundImage: 'radial-gradient(circle at 50% 30%, rgba(244, 63, 94, 0.18) 0%, rgba(0, 38, 217, 0.18) 100%)'
      },
      borderColor: 'border-[#0026D9]/50',
      tagColor: 'text-rose-400 bg-rose-500/10 border border-rose-500/30',
      cardStyle: 'bg-[#0E0E0E]/90 border border-rose-500/15 shadow-2xl hover:border-[#0026D9]/40 transition-colors',
      cardTitleColor: 'text-transparent bg-clip-text bg-gradient-to-r from-rose-50 via-rose-200 to-[#0026D9]',
      accentColor: 'text-rose-400',
      scoreColor: 'text-rose-400 drop-shadow-[0_0_15px_rgba(244,63,94,0.4)]',
      standingsFirst: 'bg-rose-500/10 border border-[#0026D9]/25 text-rose-400 font-bold',
      scorersFirst: 'bg-[#0026D9]/10 border border-[#0026D9]/25 text-white font-bold',
      badgeBorder: 'border-[#0026D9]/20'
    }
  }[tvThemeSetting === 'carbon_sport' || tvThemeSetting === 'classic_broadcasting' || tvThemeSetting === 'sunset_glow' ? tvThemeSetting : 'neon_cyber'];

  return (
    <div 
      className="fixed inset-0 w-screen h-screen overflow-hidden text-white flex flex-col font-sans select-none relative transition-all duration-700"
      style={theme.bgStyle}
    >
      {/* Imagem de Fundo do Estádio (public/tv-bg.png ou public/tv-bg.jpg) com Fallback Inteligente */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none">
        <img 
          src="/tv-bg.png" 
          alt="" 
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src.endsWith('/tv-bg.png')) {
              target.src = '/tv-bg.jpg';
            } else {
              target.style.display = 'none';
            }
          }}
          className="w-full h-full object-cover opacity-[0.92] transition-all duration-1000"
          style={{ transform: 'scale(1.05) translateX(15px)', objectPosition: '51.3% 51.3%' }}
          referrerPolicy="no-referrer"
        />
        {/* Camada de Gradiente Escuro Suave para Contraste das Informações (Sem abafar a beleza das cores da imagem) */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75 pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_35%,black_90%)] opacity-40 pointer-events-none" />
      </div>

      {/* Botão sutil de voltar se flutuar sobre a TV */}
      <button 
        onClick={handleBackToDashboard}
        className="absolute top-4 left-4 z-50 p-2.5 rounded-full bg-slate-900/60 hover:bg-slate-900 border border-white/5 text-slate-400 hover:text-white transition-all cursor-pointer opacity-0 hover:opacity-100 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider font-mono"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Painel
      </button>

      {/* CABEÇALHO DA TRANSMISSÃO */}
      <header className="flex justify-between items-center w-full px-16 py-6 z-50 absolute top-0 left-0">
        <div className="flex flex-col">
          <div className="font-mono text-[10px] tracking-[0.3em] uppercase font-black text-slate-400 leading-snug">
            FUTEBOL DOS BRAVOS - PIEDADE
          </div>
          <div className="font-headline font-black uppercase text-2xl lg:text-3.5xl tracking-tighter italic text-slate-100 pr-8 py-1 select-none leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
            Mundial de Seleções
          </div>
        </div>

        {/* Dock Flutuante no Centro */}
        <div className="flex justify-center flex-1 mx-4">
          <FloatingDock items={dockItems} />
        </div>

        {/* Logo de Transmissão da TV (public/bravo.png) com o nome PIEDADE alinhado exatamente embaixo da logotipo, bem próximo e em branco */}
        <div className="flex flex-col items-end select-none shrink-0 text-right">
          <img 
            src="/bravo.png" 
            onError={(e) => {
              const target = e.currentTarget;
              if (target.src.endsWith('/bravo.png')) {
                // Se der erro ao carregar o local, usa a logo do SporTV clássico como fallback
                target.src = 'https://logodownload.org/wp-content/uploads/2017/07/sportv-logo-8.png';
              }
            }}
            className="h-16 md:h-20 w-auto object-contain select-none transition-all duration-500 filter brightness-110" 
            alt="Logo TV"
            referrerPolicy="no-referrer"
          />
          <div className="font-headline font-black uppercase italic tracking-[0.25em] text-white text-[8px] md:text-[10px] leading-none -mt-2.5 md:-mt-3.5 mr-2.5 md:mr-3.5 select-none">
            PIEDADE
          </div>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL DINÂMICO COM SELETOR DE MODOS OPERACIONAIS */}
      <main className="flex-1 flex flex-col w-full h-full pt-24 pb-14 px-10 gap-4 relative z-10 justify-between items-stretch overflow-hidden">
        
        {/* MODO 1: LIVE (AO VIVO) */}
        {currentMode === 'live' && (
          <>
            {/* PARTE SUPERIOR: PLACAR MONUMENTAL E EVENTOS */}
            <section className="flex-1 flex flex-col justify-center items-center w-full max-w-7xl mx-auto py-2">
              {liveMatch ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="flex flex-col items-center justify-center w-full gap-4"
            >
              {/* Grid Central do Placar Monumental com Centramento Garantido */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-16 w-full max-w-7xl px-4">
                
                {/* Mandante (Coluna 1) - Escudo em Cima, Nome em Baixo */}
                <div className="flex flex-col items-center justify-center gap-5 text-center min-w-0">
                  <motion.div 
                    animate={{ y: [0, -4, 0] }}
                    transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                    className={`relative w-44 h-44 lg:w-60 lg:h-60 rounded-full p-1.5 bg-gradient-to-tr from-blue-600 via-indigo-600 to-[#00f0ff] shadow-2xl shrink-0 overflow-hidden border ${theme.badgeBorder}`}
                  >
                    <img 
                      referrerPolicy="no-referrer"
                      alt={homeTeam?.name} 
                      className="w-full h-full object-cover rounded-full border-4 border-slate-950 bg-slate-950" 
                      src={homeTeam?.flag_path || ''}
                    />
                  </motion.div>
                  <span 
                    className="font-headline font-black uppercase tracking-tight italic text-slate-100 drop-shadow-lg leading-none text-center max-w-[550px] w-full px-4 mt-2.5"
                    style={{ 
                      fontSize: homeTeam?.name 
                        ? `clamp(1.5rem, ${Math.min(4.5, Math.max(2.0, 45 / homeTeam.name.length))}vw, 3.5rem)` 
                        : '3.5rem' 
                    }}
                  >
                    {homeTeam?.name || 'MANDANTE'}
                  </span>
                </div>

                {/* Scoreboard Central e Tag Alinhados (Coluna 2) - Centrado Absoluto */}
                <div className="flex flex-col items-center justify-center shrink-0">
                  {/* Score Monumental - Com alta transparência (bg-slate-950/10) e desfoque sutil para revelar a imagem de fundo de forma maravilhosa */}
                  <div className="flex items-center gap-16 bg-slate-950/10 border border-white/10 px-20 py-12 rounded-[56px] backdrop-blur-[2px] shadow-2xl relative min-w-[480px] justify-center">
                    <span className={`font-sans text-9xl lg:text-[180px] font-black select-none leading-none ${theme.scoreColor} tracking-tighter`}>
                      {liveMatch.home_score}
                    </span>
                    
                    <div className="flex flex-col gap-4 shrink-0 px-3">
                      <span className="w-4.5 h-4.5 bg-[#00f0ff] rounded-full shadow-[0_0_24px_rgba(0,240,255,0.9)] animate-pulse"></span>
                      <span className="w-4.5 h-4.5 bg-[#00f0ff] rounded-full shadow-[0_0_24px_rgba(0,240,255,0.9)] animate-pulse"></span>
                    </div>
                    
                    <span className="font-sans text-9xl lg:text-[180px] font-black text-slate-100 select-none leading-none drop-shadow-[0_0_30px_rgba(255,255,255,0.3)] tracking-tighter">
                      {liveMatch.away_score}
                    </span>
                  </div>
                </div>

                {/* Visitante (Coluna 3) - Escudo em Cima, Nome em Baixo */}
                <div className="flex flex-col items-center justify-center gap-5 text-center min-w-0">
                  <motion.div 
                    animate={{ y: [0, 4, 0] }}
                    transition={{ repeat: Infinity, duration: 4.2, ease: "easeInOut" }}
                    className={`relative w-44 h-44 lg:w-60 lg:h-60 rounded-full p-1.5 bg-gradient-to-tr from-[#0026D9] via-indigo-650 to-indigo-805 shadow-2xl shrink-0 overflow-hidden border ${theme.badgeBorder}`}
                  >
                    <img 
                      referrerPolicy="no-referrer"
                      alt={awayTeam?.name} 
                      className="w-full h-full object-cover rounded-full border-4 border-slate-950 bg-slate-950" 
                      src={awayTeam?.flag_path || ''}
                    />
                  </motion.div>
                  <span 
                    className="font-headline font-black uppercase tracking-tight italic text-slate-100 drop-shadow-lg leading-none text-center max-w-[550px] w-full px-4 mt-2.5"
                    style={{ 
                      fontSize: awayTeam?.name 
                        ? `clamp(1.5rem, ${Math.min(4.5, Math.max(2.0, 45 / awayTeam.name.length))}vw, 3.5rem)` 
                        : '3.5rem' 
                    }}
                  >
                    {awayTeam?.name || 'VISITANTE'}
                  </span>
                </div>

              </div>

              {/* AUTORES DOS GOLS e CARTÕES (Sem scrollbar, em duas colunas organizadas) */}
              <div className="flex gap-20 justify-between w-full max-w-6xl mt-8 border-t border-white/10 pt-6">
                
                {/* Eventos do Mandante */}
                <div className="w-[45%] flex flex-col gap-2 select-none">
                  {/* Gols (com múltiplas bolinhas para múltiplos gols) */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-right">
                    {homeScorersGrouped.map((s, si) => (
                      <div key={si} className="flex items-center gap-3 py-0.5 font-sans justify-end">
                        <span className="truncate max-w-[240px] uppercase font-headline italic tracking-wider text-slate-100 text-lg md:text-xl leading-none">
                          {s.name}
                        </span>
                        <div className="flex gap-1.5 shrink-0">
                          {Array.from({ length: s.goalsCount }).map((_, i) => (
                            <span key={i} className="w-7 h-7 rounded-full bg-slate-950 border border-white/20 flex items-center justify-center shrink-0 shadow-sm">
                              <SoccerBallIcon className="w-5 h-5" />
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Cartões Mandante */}
                  {homeCardsGrouped.length > 0 && (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2 border-t border-white/5 pt-2 text-right justify-end">
                      {homeCardsGrouped.map((c, ci) => (
                        <div key={ci} className="flex items-center gap-2.5 py-0.5 font-sans justify-end text-sm">
                          <span className="truncate max-w-[180px] font-bold text-slate-300">
                            {c.name}
                          </span>
                          <div className="flex gap-1 shrink-0">
                            {Array.from({ length: c.yellow }).map((_, i) => (
                              <span key={i} className="w-3 h-4.5 bg-amber-400 rounded-sm block shadow-sm border border-amber-500/25"></span>
                            ))}
                            {Array.from({ length: c.blue }).map((_, i) => (
                              <span key={i} className="w-3 h-4.5 bg-blue-500 rounded-sm block shadow-sm border border-blue-600/25"></span>
                            ))}
                            {Array.from({ length: c.red }).map((_, i) => (
                              <span key={i} className="w-3 h-4.5 bg-red-500 rounded-sm block shadow-sm border border-red-650/25"></span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {homeScorersGrouped.length === 0 && homeCardsGrouped.length === 0 && (
                    <div className="flex items-center justify-end w-full py-2">
                      <span className="text-slate-600 text-xs font-mono uppercase tracking-widest italic">Sem ocorrências</span>
                    </div>
                  )}
                </div>

                {/* Linha Divisória de Autores com Marcador Central */}
                <div className="w-[1px] bg-white/10 relative flex justify-center items-center shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#00f0ff] absolute animate-ping"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] absolute"></div>
                </div>

                {/* Eventos do Visitante */}
                <div className="w-[45%] flex flex-col gap-2 select-none">
                  {/* Gols (com múltiplas bolinhas para múltiplos gols) */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-left">
                    {awayScorersGrouped.map((s, si) => (
                      <div key={si} className="flex items-center gap-3 py-0.5 font-sans justify-start">
                        <div className="flex gap-1.5 shrink-0">
                          {Array.from({ length: s.goalsCount }).map((_, i) => (
                            <span key={i} className="w-7 h-7 rounded-full bg-slate-950 border border-white/20 flex items-center justify-center shrink-0 shadow-sm">
                              <SoccerBallIcon className="w-5 h-5" />
                            </span>
                          ))}
                        </div>
                        <span className="truncate max-w-[240px] uppercase font-headline italic tracking-wider text-slate-100 text-lg md:text-xl leading-none">
                          {s.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Cartões Visitante */}
                  {awayCardsGrouped.length > 0 && (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2 border-t border-white/5 pt-2 text-left justify-start">
                      {awayCardsGrouped.map((c, ci) => (
                        <div key={ci} className="flex items-center gap-2.5 py-0.5 font-sans justify-start text-sm">
                          <div className="flex gap-1 shrink-0">
                            {Array.from({ length: c.yellow }).map((_, i) => (
                              <span key={i} className="w-3 h-4.5 bg-amber-400 rounded-sm block shadow-sm border border-amber-500/25"></span>
                            ))}
                            {Array.from({ length: c.blue }).map((_, i) => (
                              <span key={i} className="w-3 h-4.5 bg-blue-500 rounded-sm block shadow-sm border border-blue-600/25"></span>
                            ))}
                            {Array.from({ length: c.red }).map((_, i) => (
                              <span key={i} className="w-3 h-4.5 bg-red-500 rounded-sm block shadow-sm border border-red-650/25"></span>
                            ))}
                          </div>
                          <span className="truncate max-w-[180px] font-bold text-slate-300">
                            {c.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {awayScorersGrouped.length === 0 && awayCardsGrouped.length === 0 && (
                    <div className="flex items-center justify-start w-full py-2">
                      <span className="text-slate-600 text-xs font-mono uppercase tracking-widest italic">Sem ocorrências</span>
                    </div>
                  )}
                </div>

              </div>
            </motion.div>
          ) : (
            <div className="text-center py-10 select-none">
              <span className="font-mono text-xs text-slate-500 uppercase tracking-widest">Sem jogo ativo cadastrado</span>
            </div>
          )}
        </section>

        {/* PARTE INFERIOR: CLASSIFICAÇÃO, ARTILHARIA E PRÓXIMOS CONFRONTOS (3 COLUNAS) */}
        <section className="h-[215px] grid grid-cols-1 lg:grid-cols-3 gap-6 w-full z-15">
          
          {/* TABELA DE CLASSIFICAÇÃO (Abaixo - Esquerda) */}
          <div className={`${theme.cardStyle} rounded-3xl p-4 shadow-2xl flex flex-col gap-2.5 min-h-0 relative overflow-hidden group`}>
            <div className={`absolute right-0 top-0 w-20 h-20 ${theme.accentColor === 'text-yellow-500' ? 'bg-yellow-500/5' : 'bg-blue-500/5'} rounded-full blur-2xl pointer-events-none`}></div>
            
            <h2 className="text-[11px] font-black uppercase tracking-tighter italic font-headline flex items-center gap-2 border-b border-white/5 pb-1.5 shrink-0 text-slate-200">
              <Trophy className={`${theme.accentColor} w-3.5 h-3.5`} /> 
              Classificação Geral
            </h2>

            <div className="flex-1 overflow-hidden">
              <table className="w-full text-left text-[10px] font-mono border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-slate-500 uppercase text-[7.5px] font-black tracking-widest pb-1 select-none">
                    <th className="py-0.5 px-2 text-center w-8">Pos</th>
                    <th className="py-0.5 px-1">Seleção</th>
                    <th className="py-0.5 px-2 text-center">PTS</th>
                    <th className="py-0.5 px-2 text-center">J</th>
                    <th className="py-0.5 px-2 text-center">V</th>
                    <th className="py-0.5 px-2 text-center">SG</th>
                  </tr>
                </thead>
                <tbody className="text-slate-300 divide-y divide-white/5 text-[9.5px]">
                  {standings.slice(0, 4).map((row, idx) => {
                    const isLead = idx === 0;
                    return (
                      <tr 
                        key={row.team.id}
                        className={`transition-colors ${isLead ? theme.standingsFirst : 'hover:bg-white/5'}`}
                      >
                        <td className="py-1 px-2 font-black text-center text-slate-500">
                          <span className={isLead ? theme.accentColor : ''}>{idx + 1}</span>
                        </td>
                        <td className="py-1 px-1 font-bold font-sans">
                          <div className="flex items-center gap-2">
                            {row.team.flag_path && (
                              <span className="w-3.5 h-3.5 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-sm">
                                <img src={row.team.flag_path} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                              </span>
                            )}
                            <span className="font-headline font-black uppercase tracking-tight italic text-slate-200 text-[11px] truncate max-w-[125px]">
                              {row.team.name}
                            </span>
                          </div>
                        </td>
                        <td className={`py-1 px-2 text-center font-black ${isLead ? theme.accentColor : 'text-slate-300'}`}>{row.points}</td>
                        <td className="py-1 px-2 text-center text-slate-400">{row.played}</td>
                        <td className="py-1 px-2 text-center text-slate-400">{row.wins}</td>
                        <td className="py-1 px-2 text-center text-slate-300 font-medium">
                          {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          
          {/* PRINCIPAIS GOLEADORES (Abaixo - Centro) */}
          <div className={`${theme.cardStyle} rounded-3xl p-4 shadow-2xl flex flex-col gap-2.5 min-h-0 relative overflow-hidden group`}>
            <div className={`absolute right-0 top-0 w-20 h-20 bg-blue-500/5 rounded-full blur-2xl pointer-events-none`}></div>

            <h2 className="text-[11px] font-black uppercase tracking-tighter italic font-headline flex items-center gap-2 border-b border-white/5 pb-1.5 shrink-0 text-slate-200">
              <Award className={`${theme.accentColor} w-3.5 h-3.5`} /> 
              Principais Goleadores
            </h2>

            <div className="flex-1 overflow-hidden flex flex-col gap-1.5 justify-center">
              {topScorers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-4 text-slate-600 h-full select-none">
                  <span className="text-[9px] uppercase font-black tracking-wider">Sem gols em súmula</span>
                </div>
              ) : (
                topScorers.slice(0, 3).map((row, idx) => {
                  const isFirst = idx === 0;
                  const rankColors = [
                    'text-amber-400 font-extrabold', // Gold
                    'text-slate-300 font-bold',     // Silver
                    'text-amber-600 font-bold',     // Bronze
                  ];
                  return (
                    <div 
                      key={row.player.id}
                      className={`flex justify-between items-center px-3 py-1.5 rounded-xl border transition-all ${
                        isFirst 
                          ? theme.scorersFirst
                          : 'bg-slate-950/40 border-white/5 hover:border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 font-sans text-[11px] min-w-0">
                        <span className={`font-mono text-xs w-4 text-center shrink-0 ${rankColors[idx] || 'text-slate-500'}`}>
                          {idx + 1}
                        </span>
                        {row.team.flag_path && (
                          <span className="w-5 h-5 rounded-full overflow-hidden shrink-0 border border-white/15 shadow-sm">
                            <img src={row.team.flag_path} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                          </span>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-slate-100 truncate max-w-[105px] leading-tight">
                            {row.player.name}
                          </span>
                          <span className="font-headline font-black uppercase text-[7.5px] text-slate-500 tracking-wide italic truncate max-w-[90px]">
                            {row.team.name}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <SoccerBallIcon className="w-3.5 h-3.5" />
                        <span className={`font-mono text-xs font-black ${isFirst ? theme.accentColor : 'text-slate-300'}`}>
                          {row.goals} <span className="text-[7.5px] text-slate-500 font-normal">GOLS</span>
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* PRÓXIMOS CONFRONTOS (Abaixo - Direita) */}
          <div className={`${theme.cardStyle} rounded-3xl p-5 shadow-2xl flex flex-col gap-3 min-h-0 relative overflow-hidden group border border-white/5`}>
            {/* Elemento de iluminação sutil no fundo do card */}
            <div className="absolute right-0 top-0 w-32 h-32 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none transition-opacity duration-500 group-hover:opacity-80"></div>
            <div className="absolute left-0 bottom-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none"></div>

            {/* Vídeo do Gol (Pilar 2) */}
            {showGoalVideo && (
              <video
                src="/gol.mp4"
                autoPlay
                playsInline
                onEnded={() => setShowGoalVideo(false)}
                className="absolute inset-0 w-full h-full object-cover z-20 rounded-3xl"
              />
            )}

            <h2 className="text-[12px] font-black uppercase tracking-tighter italic font-headline flex items-center gap-2 border-b border-white/5 pb-2 shrink-0 text-slate-100">
              <Clock className={`${theme.accentColor} w-4 h-4`} /> 
              Próximos Confrontos
            </h2>

            <div className="flex-1 overflow-hidden flex flex-col gap-2 justify-center">
              {upcomingMatches.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-slate-600 h-full select-none">
                  <span className="text-[10px] uppercase font-black tracking-wider">Sem confrontos agendados</span>
                </div>
              ) : (
                upcomingMatches.map((m) => {
                  const mHome = teams.find(t => t.id === m.home_team_id);
                  const mAway = teams.find(t => t.id === m.away_team_id);
                  
                  let formattedDate = m.match_date;
                  try {
                     const dateObj = new Date(m.match_date);
                     if (!isNaN(dateObj.getTime())) {
                       const day = String(dateObj.getDate()).padStart(2, '0');
                       const month = String(dateObj.getMonth() + 1).padStart(2, '0');
                       const hours = String(dateObj.getHours()).padStart(2, '0');
                       const minutes = String(dateObj.getMinutes()).padStart(2, '0');
                       formattedDate = `${day}/${month} - ${hours}:${minutes}`;
                     }
                  } catch {}

                  return (
                    <div 
                      key={m.id}
                      className="flex justify-between items-center px-4 py-2 rounded-2xl border border-white/5 bg-gradient-to-r from-slate-950/70 to-slate-900/60 hover:from-slate-950/90 hover:to-slate-900/85 hover:border-cyan-500/20 transition-all duration-300 relative group/item"
                    >
                      {/* Efeito sutil de hover */}
                      <div className="absolute inset-y-0 left-0 w-1 bg-cyan-400 opacity-0 group-hover/item:opacity-100 transition-opacity rounded-l-2xl"></div>

                      {/* Mandante */}
                      <div className="flex items-center gap-3 w-[40%] min-w-0">
                        {mHome?.flag_path && (
                          <span className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-md">
                            <img src={mHome.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                          </span>
                        )}
                        <span className="font-headline font-black uppercase text-[11.5px] leading-tight tracking-tight italic text-slate-100 group-hover/item:text-cyan-300 transition-colors truncate">
                          {mHome?.name}
                        </span>
                      </div>

                      {/* Info Central VS */}
                      <div className="flex flex-col items-center justify-center text-center shrink-0 w-[20%] min-w-0 px-2">
                        <div className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-400/20 px-2.5 py-0.5 rounded-full select-none">
                          <span className="font-headline font-black italic text-[9.5px] text-cyan-300 tracking-wider">VS</span>
                        </div>
                        <span className="font-mono text-[7px] text-slate-400 font-extrabold tracking-wide mt-1 bg-slate-950/60 px-1.5 py-0.5 rounded border border-white/5 whitespace-nowrap">
                          {formattedDate}
                        </span>
                      </div>

                      {/* Visitante */}
                      <div className="flex items-center gap-3 w-[40%] justify-end text-right min-w-0">
                        <span className="font-headline font-black uppercase text-[11.5px] leading-tight tracking-tight italic text-slate-100 group-hover/item:text-cyan-300 transition-colors truncate">
                          {mAway?.name}
                        </span>
                        {mAway?.flag_path && (
                          <span className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-md">
                            <img src={mAway.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </section>
          </>
        )}

        {/* MODO 2: NEXT (PRÓXIMO JOGO / PRÉ-CONFRONTO DETAIL) */}
        {currentMode === 'next' && (() => {
          // Filtrar os próximos confrontos explicitamente marcados como próximo jogo
          const nextMatches = matches.filter(m => m.is_next_match);
          let matchesToShow: typeof matches = [];

          if (nextMatches.length > 0) {
            matchesToShow = nextMatches;
          } else {
            // Fallback: se não houver um marcado como 'is_next_match', busca jogos 'scheduled', 'live' ou inconclusos
            const fallback = matches.find(m => m.status === 'scheduled') 
              || matches.find(m => m.status === 'live') 
              || matches.find(m => m.status !== 'finished')
              || matches[0];
            if (fallback) {
              matchesToShow = [fallback];
            }
          }

          // Função para formatação simples de data sem hora
          const formatMatchDateOnly = (dateStr: string | null | undefined) => {
            if (!dateStr) return 'A DEFINIR';
            try {
              const d = new Date(dateStr);
              return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
            } catch {
              return 'A DEFINIR';
            }
          };

          if (matchesToShow.length === 0) {
            return (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center select-none bg-slate-900/40 rounded-3xl border border-white/5 m-8">
                <Clock className="w-16 h-16 text-slate-600 mb-4" />
                <h3 className="text-2xl font-bold text-slate-300">Próxima partida não especificada</h3>
                <p className="text-slate-500 max-w-sm text-sm mt-2">Nenhum confronto futuro ou agendado foi encontrado no banco de dados.</p>
              </div>
            );
          }

          // Cenário de UM ÚNICO próximo jogo: Exibe o Showcase Detalhado Clássico do Confronto
          if (matchesToShow.length === 1) {
            const nextMatch = matchesToShow[0];
            const nextHomeTeam = nextMatch ? teams.find(t => t.id === nextMatch.home_team_id) : null;
            const nextAwayTeam = nextMatch ? teams.find(t => t.id === nextMatch.away_team_id) : null;
            
            // Lista de titulares e reservas
            const nextHomeStarters = nextHomeTeam ? players.filter(p => p.team_id === nextHomeTeam.id && p.is_starter) : [];
            const nextAwayStarters = nextAwayTeam ? players.filter(p => p.team_id === nextAwayTeam.id && p.is_starter) : [];
            const nextHomeReserves = nextHomeTeam ? players.filter(p => p.team_id === nextHomeTeam.id && p.is_reserve) : [];
            const nextAwayReserves = nextAwayTeam ? players.filter(p => p.team_id === nextAwayTeam.id && p.is_reserve) : [];

            // Equipe e classificação no campeonato
            const homeStandingEntry = nextHomeTeam ? standings.find(s => s.team.id === nextHomeTeam.id) : null;
            const awayStandingEntry = nextAwayTeam ? standings.find(s => s.team.id === nextAwayTeam.id) : null;

            const homeRank = nextHomeTeam ? standings.findIndex(s => s.team.id === nextHomeTeam.id) + 1 : 0;
            const awayRank = nextAwayTeam ? standings.findIndex(s => s.team.id === nextAwayTeam.id) + 1 : 0;

            // Head to Head (Histórico de confrontos passados)
            const h2hMatches = matches.filter(m => 
              m.status === 'finished' && 
              ((m.home_team_id === nextHomeTeam?.id && m.away_team_id === nextAwayTeam?.id) ||
               (m.home_team_id === nextAwayTeam?.id && m.away_team_id === nextHomeTeam?.id))
            );

            let homeWins = 0;
            let awayWins = 0;
            let draws = 0;

            h2hMatches.forEach(m => {
              if (m.home_team_id === nextHomeTeam?.id) {
                if (m.home_score > m.away_score) homeWins++;
                else if (m.home_score < m.away_score) awayWins++;
                else draws++;
              } else {
                if (m.home_score > m.away_score) awayWins++;
                else if (m.home_score < m.away_score) homeWins++;
                else draws++;
              }
            });

            // Melhores artilheiros locais
            const getTeamTopScorer = (teamId: string) => {
              const teamPlayers = players.filter(p => p.team_id === teamId);
              let topScorer: Player | null = null;
              let topGoals = 0;
              
              teamPlayers.forEach(p => {
                const pGoals = goals.filter(g => g.player_id === p.id).length;
                if (pGoals > topGoals) {
                  topGoals = pGoals;
                  topScorer = p;
                }
              });

              return topScorer ? { player: topScorer, goals: topGoals } : null;
            };

            const homeScorer = nextHomeTeam ? getTeamTopScorer(nextHomeTeam.id) : null;
            const awayScorer = nextAwayTeam ? getTeamTopScorer(nextAwayTeam.id) : null;

            return (
              <motion.div 
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="flex-1 grid grid-cols-1 xl:grid-cols-[1fr_0.9fr_1fr] gap-6 items-stretch max-w-7.5xl mx-auto w-full py-1 text-slate-100 min-h-0 overflow-hidden"
              >
                {/* Elenco e Desempenho do Mandante */}
                <div className={`${theme.cardStyle} rounded-2xl p-4.5 flex flex-col gap-3.5 border border-white/5 min-h-0 overflow-hidden shadow-xl`}>
                  <div className="flex items-center gap-3 border-b border-white/10 pb-3 block">
                    {nextHomeTeam?.flag_path && (
                      <span className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-lg flex items-center justify-center bg-slate-950/50">
                        <img src={nextHomeTeam.flag_path} className="w-full h-full object-cover rounded-full" alt="" referrerPolicy="no-referrer" />
                      </span>
                    )}
                    <div className="text-left">
                      <span className="text-[8px] uppercase font-mono font-black text-blue-400 tracking-wider">MANDANTE</span>
                      <h3 className="text-lg font-black uppercase italic font-headline tracking-tighter text-slate-100 truncate max-w-[200px]">{nextHomeTeam?.name || 'MANDANTE'}</h3>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-1">
                    {/* Campanha Geral */}
                    <div className="bg-slate-950/50 rounded-xl p-3 border border-white/5">
                      <div className="flex justify-between items-center text-[8px] font-mono font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                        <span>Métricas de Desempenho</span>
                        <span className="text-blue-400">Classificação: {homeRank ? `#${homeRank}º` : '-'}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="bg-slate-900 border border-white/5 p-1.5 rounded-lg">
                          <p className="text-[8px] uppercase font-bold text-slate-500">Pontos</p>
                          <p className="text-sm font-black text-slate-200">{homeStandingEntry?.points || 0}</p>
                        </div>
                        <div className="bg-slate-900 border border-white/5 p-1.5 rounded-lg">
                          <p className="text-[8px] uppercase font-bold text-slate-500">Vitórias</p>
                          <p className="text-sm font-black text-slate-200">{homeStandingEntry?.wins || 0}</p>
                        </div>
                        <div className="bg-slate-900 border border-white/5 p-1.5 rounded-lg">
                          <p className="text-[8px] uppercase font-bold text-slate-500">Saldo de Gols</p>
                          <p className="text-sm font-black text-slate-200">
                            {homeStandingEntry && homeStandingEntry.goalDifference > 0 ? '+' : ''}{homeStandingEntry?.goalDifference || 0}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Elenco de Jogadores */}
                    <div className="flex flex-col gap-1.5">
                      <h4 className="text-[8px] uppercase font-black text-slate-400 font-mono tracking-wider mb-0.5 text-left flex items-center gap-1">
                        <User className="w-3 h-3 text-blue-400" /> Atletas Relacionados
                      </h4>
                      
                      {nextHomeStarters.length === 0 && nextHomeReserves.length === 0 ? (
                        <div className="text-center py-5 bg-slate-950/40 border border-white/5 rounded-xl flex flex-col items-center justify-center gap-1.5">
                          <p className="text-[10px] text-slate-400 font-medium font-sans">Sem atletas registrados nesta equipe</p>
                          <span className="text-[8px] text-slate-600 font-mono uppercase">Cadastre atletas na aba "Jogadores"</span>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1 text-left max-h-[170px] overflow-y-auto">
                          {nextHomeStarters.map((p) => (
                            <div key={p.id} className="flex items-center justify-between text-[11px] bg-slate-950/60 border border-white/5 px-2.5 py-1.5 rounded-xl hover:border-blue-500/20 transition-colors">
                              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow shadow-emerald-500/50"></span>
                                {p.name}
                              </span>
                              <span className="text-[7.5px] uppercase font-black font-mono text-blue-400 bg-blue-500/15 px-1.5 py-0.5 rounded-md tracking-wider">
                                {p.position}
                              </span>
                            </div>
                          ))}
                          {nextHomeReserves.map((p) => (
                            <div key={p.id} className="flex items-center justify-between text-[11px] bg-slate-950/15 border border-white/5 px-2.5 py-1.5 rounded-xl opacity-70">
                              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                {p.name}
                              </span>
                              <span className="text-[7px] uppercase font-bold font-mono text-slate-550">
                                RESERVA
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Informações Centrais do Confronto / Ambientação Esportiva Premium */}
                <div className="flex flex-col justify-between items-center text-center gap-4 bg-slate-900/15 border border-white/5 p-4.5 rounded-2xl backdrop-blur-sm self-stretch min-h-0 shadow-2xl relative overflow-hidden group">
                  <div className="absolute right-0 top-0 w-24 h-24 bg-blue-600/5 rounded-full blur-2xl pointer-events-none"></div>
                  <div className="absolute left-0 bottom-0 w-20 h-20 bg-indigo-600/5 rounded-full blur-xl pointer-events-none"></div>

                  {/* Badge superior */}
                  <div className="px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl border border-blue-400/20 shadow-lg flex items-center gap-1 shrink-0">
                    <Flame className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400 animate-pulse" />
                    <span className="text-[9px] font-black uppercase italic font-headline tracking-widest text-slate-100">
                      PRÓXIMO CONFRONTO
                    </span>
                  </div>

                  {/* Detalhe de Emissão / Ao Vivo */}
                  <div className="w-full bg-slate-950/80 rounded-2xl border border-white/5 p-4 shrink-0 flex flex-col justify-center items-center gap-1.5 shadow-inner">
                    <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest font-mono">
                      TRANSMISSÃO CONFIGURADA
                    </span>
                    
                    {/* Divisor Visual de Grande Duelo (Neon VS) */}
                    <div className="flex items-center gap-4 py-1">
                      <div className="h-[2px] w-12 bg-gradient-to-r from-transparent to-blue-500/40"></div>
                      <span className="font-headline font-black text-4xl italic text-transparent bg-clip-text bg-gradient-to-b from-[#00f0ff] to-[#0026D9] uppercase tracking-wide px-2 drop-shadow-[0_0_10px_rgba(0,240,255,0.45)]">
                        VS
                      </span>
                      <div className="h-[2px] w-12 bg-gradient-to-l from-transparent to-indigo-500/40"></div>
                    </div>

                    <p className="font-headline font-black text-xs lg:text-sm text-cyan-300 uppercase tracking-widest px-3 py-1 bg-cyan-950/30 border border-cyan-800/20 rounded-full mt-1.5">
                      {formatMatchDateOnly(nextMatch.match_date)}
                    </p>
                  </div>

                  {/* Estatísticas e Análises Pré-Jogo */}
                  <div className="w-full flex-1 flex flex-col gap-2 mt-1.5 justify-center overflow-hidden">
                    <span className="text-[8px] uppercase tracking-widest font-mono text-slate-500 font-extrabold">HISTÓRICO DIRETO (H2H)</span>
                    
                    <div className="grid grid-cols-1 gap-1 w-full text-left">
                      {/* Rank Comparação */}
                      <div className="flex justify-between items-center bg-slate-950/55 border border-white/5 px-2.5 py-1.5 rounded-xl font-mono text-slate-350 select-none">
                        <span className="font-sans text-[9px] font-bold">Posição na Tabela</span>
                        <span className="font-black text-[10px] text-slate-200">
                          {homeRank ? `#${homeRank}` : '-'} <span className="text-slate-600 font-normal mx-0.5">vs</span> {awayRank ? `#${awayRank}` : '-'}
                        </span>
                      </div>

                      {/* Histórico H2H */}
                      <div className="flex justify-between items-center bg-slate-950/55 border border-white/5 px-2.5 py-1.5 rounded-xl font-mono text-slate-350 select-none">
                        <span className="font-sans text-[9px] font-bold">Confrontos Antigos</span>
                        <span className="font-black text-slate-200 text-[10px]">
                          {homeWins}v - {draws}e - {awayWins}v
                        </span>
                      </div>

                      {/* Artilheiros de Destaque */}
                      <div className="flex justify-between items-center bg-slate-950/55 border border-white/5 px-2.5 py-1.5 rounded-xl font-mono text-slate-350 select-none">
                        <span className="font-sans text-[9px] font-bold">Melhores Goleadores</span>
                        <div className="text-right flex flex-col font-sans">
                          {homeScorer ? (
                            <span className="text-[9px] font-black text-blue-400 capitalize truncate max-w-[124px]">⚽ {homeScorer.player.name.split(' ')[0]} ({homeScorer.goals})</span>
                          ) : (
                            <span className="text-[8.5px] text-slate-600 font-semibold">Mandante: nenhum</span>
                          )}
                          {awayScorer ? (
                            <span className="text-[9px] font-black text-indigo-400 capitalize truncate max-w-[124px]">⚽ {awayScorer.player.name.split(' ')[0]} ({awayScorer.goals})</span>
                          ) : (
                            <span className="text-[8.5px] text-slate-600 font-semibold">Visitante: nenhum</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Assinatura inferior */}
                  <div className="flex items-center gap-2 text-[8px] text-slate-500 font-mono font-bold uppercase tracking-widest shrink-0 mt-0.5 select-none border-t border-white/5 pt-2 w-full justify-center">
                    <span>SPORTV CO-BROADCAST</span>
                    <span className="w-1 h-1 rounded-full bg-[#00f0ff]"></span>
                    <span>BRAVOS FEED</span>
                  </div>
                </div>

                {/* Elenco e Desempenho do Visitante */}
                <div className={`${theme.cardStyle} rounded-2xl p-4.5 flex flex-col gap-3.5 border border-white/5 min-h-0 overflow-hidden shadow-xl`}>
                  <div className="flex items-center gap-3 border-b border-white/10 pb-3 justify-end text-right block">
                    <div className="text-right">
                      <span className="text-[8px] uppercase font-mono font-black text-indigo-400 tracking-wider">VISITANTE</span>
                      <h3 className="text-lg font-black uppercase italic font-headline tracking-tighter text-slate-100 truncate max-w-[200px]">{nextAwayTeam?.name || 'VISITANTE'}</h3>
                    </div>
                    {nextAwayTeam?.flag_path && (
                      <span className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-lg flex items-center justify-center bg-slate-950/50">
                        <img src={nextAwayTeam.flag_path} className="w-full h-full object-cover rounded-full" alt="" referrerPolicy="no-referrer" />
                      </span>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-1">
                    {/* Campanha Geral */}
                    <div className="bg-slate-950/50 rounded-xl p-3 border border-white/5">
                      <div className="flex justify-between items-center text-[8px] font-mono font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                        <span className="text-indigo-400">Classificação: {awayRank ? `#${awayRank}º` : '-'}</span>
                        <span>Métricas de Desempenho</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="bg-slate-900 border border-white/5 p-1.5 rounded-lg">
                          <p className="text-[8px] uppercase font-bold text-slate-500">Pontos</p>
                          <p className="text-sm font-black text-slate-200">{awayStandingEntry?.points || 0}</p>
                        </div>
                        <div className="bg-slate-900 border border-white/5 p-1.5 rounded-lg">
                          <p className="text-[8px] uppercase font-bold text-slate-500">Vitórias</p>
                          <p className="text-sm font-black text-slate-200">{awayStandingEntry?.wins || 0}</p>
                        </div>
                        <div className="bg-slate-900 border border-white/5 p-1.5 rounded-lg">
                          <p className="text-[8px] uppercase font-bold text-slate-500">Saldo de Gols</p>
                          <p className="text-sm font-black text-slate-200">
                            {awayStandingEntry && awayStandingEntry.goalDifference > 0 ? '+' : ''}{awayStandingEntry?.goalDifference || 0}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Elenco de Jogadores */}
                    <div className="flex flex-col gap-1.5">
                      <h4 className="text-[8px] uppercase font-black text-slate-400 font-mono tracking-wider mb-0.5 text-left flex items-center gap-1">
                        <User className="w-3 h-3 text-indigo-400" /> Atletas Relacionados
                      </h4>
                      
                      {nextAwayStarters.length === 0 && nextAwayReserves.length === 0 ? (
                        <div className="text-center py-5 bg-slate-950/40 border border-white/5 rounded-xl flex flex-col items-center justify-center gap-1.5">
                          <p className="text-[10px] text-slate-400 font-medium font-sans">Sem atletas registrados nesta equipe</p>
                          <span className="text-[8px] text-slate-600 font-mono uppercase">Cadastre atletas na aba "Jogadores"</span>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1 text-left max-h-[170px] overflow-y-auto">
                          {nextAwayStarters.map((p) => (
                            <div key={p.id} className="flex items-center justify-between text-[11px] bg-slate-950/60 border border-white/5 px-2.5 py-1.5 rounded-xl hover:border-indigo-500/20 transition-colors">
                              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow shadow-emerald-500/50"></span>
                                {p.name}
                              </span>
                              <span className="text-[7.5px] uppercase font-black font-mono text-indigo-400 bg-indigo-500/15 px-1.5 py-0.5 rounded-md tracking-wider">
                                {p.position}
                              </span>
                            </div>
                          ))}
                          {nextAwayReserves.map((p) => (
                            <div key={p.id} className="flex items-center justify-between text-[11px] bg-slate-950/15 border border-white/5 px-2.5 py-1.5 rounded-xl opacity-70">
                              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                {p.name}
                              </span>
                              <span className="text-[7px] uppercase font-bold font-mono text-slate-550">
                                RESERVA
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          }

          // Cenário de MÚLTIPLOS próximos jogos (2 ou mais): Grade central de altíssimo nível (Dashboard Grid de Confrontos)
          return (
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="flex-1 flex flex-col gap-4 max-w-7.5xl mx-auto w-full py-1 text-slate-100 min-h-0 overflow-hidden"
            >
              {/* Título de Cabeçalho Superior da Central de Jogos */}
              <div className="flex justify-between items-center px-2 shrink-0 border-b border-white/5 pb-2.5 select-none">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#00f0ff] animate-pulse"></div>
                  <h3 className="font-headline font-black text-lg italic uppercase tracking-wider text-slate-100">
                    Grade de Próximos Confrontos Agendados
                  </h3>
                </div>
                <span className="text-[8px] font-mono font-black text-[#00f0ff] bg-cyan-950/40 px-2.5 py-1 rounded-md border border-cyan-500/10 uppercase tracking-widest animate-pulse">
                  {matchesToShow.length} CONFRONTOS CONFIGURADOS
                </span>
              </div>

              {/* Grade adaptativa rolável */}
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 overflow-y-auto pr-1 pb-4 min-h-0">
                {matchesToShow.map((m, idx) => {
                  const homeTeam = teams.find(t => t.id === m.home_team_id);
                  const awayTeam = teams.find(t => t.id === m.away_team_id);

                  const homeStanding = homeTeam ? standings.find(s => s.team.id === homeTeam.id) : null;
                  const awayStanding = awayTeam ? standings.find(s => s.team.id === awayTeam.id) : null;

                  const homeRankIdx = homeTeam ? standings.findIndex(s => s.team.id === homeTeam.id) + 1 : 0;
                  const awayRankIdx = awayTeam ? standings.findIndex(s => s.team.id === awayTeam.id) + 1 : 0;

                  // Atletas para exibição resumida premium
                  const homeStarters = homeTeam ? players.filter(p => p.team_id === homeTeam.id && p.is_starter) : [];
                  const awayStarters = awayTeam ? players.filter(p => p.team_id === awayTeam.id && p.is_starter) : [];

                  const displayHPlayers = homeStarters.slice(0, 3);
                  const displayAPlayers = awayStarters.slice(0, 3);

                  return (
                    <div 
                      key={m.id} 
                      className={`${theme.cardStyle} rounded-2xl p-4 border border-white/5 flex flex-col justify-between gap-4 relative overflow-hidden transition-all duration-300 hover:border-cyan-500/20 shadow-lg min-h-[290px]`}
                    >
                      {/* Banner superior com Data formatada */}
                      <div className="flex justify-between items-center text-[8px] font-mono font-black tracking-widest text-slate-400 border-b border-white/5 pb-2 shrink-0 select-none">
                        <span className="text-cyan-400 uppercase">CONFRONTO {idx + 1}</span>
                        <span className="bg-slate-950 px-2 py-0.5 rounded border border-white/5 uppercase">
                          {formatMatchDateOnly(m.match_date)}
                        </span>
                      </div>

                      {/* Duelo de Brasões */}
                      <div className="flex items-center justify-between gap-2 py-1.5">
                        {/* Mandante */}
                        <div className="flex flex-col items-center text-center gap-1 flex-1 min-w-0">
                          <div className="w-12 h-12 rounded-full overflow-hidden border border-white/10 shadow-md bg-slate-950/50 flex items-center justify-center relative shrink-0">
                            {homeTeam?.flag_path ? (
                              <img src={homeTeam.flag_path} className="w-full h-full object-cover rounded-full" alt="" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-xs font-bold text-slate-500">M</span>
                            )}
                          </div>
                          <span className="text-[7.5px] font-mono font-black text-blue-400 uppercase tracking-wider mt-0.5">
                            {homeRankIdx ? `#${homeRankIdx} º LUGAR` : 'MANDANTE'}
                          </span>
                          <h4 className="text-sm font-black uppercase italic font-headline text-slate-100 truncate w-full px-1">
                            {homeTeam?.name || 'MANDANTE'}
                          </h4>
                          <span className="text-[8px] text-slate-500 font-mono">
                            {homeStanding?.points || 0} PTS
                          </span>
                        </div>

                        {/* Divisor VS */}
                        <div className="flex flex-col items-center shrink-0 px-1 select-none">
                          <span className="font-headline font-black text-base italic text-transparent bg-clip-text bg-gradient-to-b from-cyan-400 to-blue-500 drop-shadow-[0_0_6px_rgba(0,190,255,0.4)]">
                            VS
                          </span>
                        </div>

                        {/* Visitante */}
                        <div className="flex flex-col items-center text-center gap-1 flex-1 min-w-0">
                          <div className="w-12 h-12 rounded-full overflow-hidden border border-white/10 shadow-md bg-slate-950/50 flex items-center justify-center relative shrink-0">
                            {awayTeam?.flag_path ? (
                              <img src={awayTeam.flag_path} className="w-full h-full object-cover rounded-full" alt="" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-xs font-bold text-slate-500">V</span>
                            )}
                          </div>
                          <span className="text-[7.5px] font-mono font-black text-indigo-400 uppercase tracking-wider mt-0.5">
                            {awayRankIdx ? `#${awayRankIdx} º LUGAR` : 'VISITANTE'}
                          </span>
                          <h4 className="text-sm font-black uppercase italic font-headline text-slate-100 truncate w-full px-1">
                            {awayTeam?.name || 'VISITANTE'}
                          </h4>
                          <span className="text-[8px] text-slate-500 font-mono">
                            {awayStanding?.points || 0} PTS
                          </span>
                        </div>
                      </div>

                      {/* Lista resumida de estrelas convocadas */}
                      <div className="bg-slate-950/40 border border-white/5 rounded-xl p-2 flex flex-col gap-1.5 text-left flex-1 min-h-[90px] justify-center">
                        <div className="text-[7.5px] font-mono font-black text-slate-450 uppercase tracking-wider text-center border-b border-white/5 pb-1 select-none">
                          CRAQUES ESCALADOS
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-[9px] font-sans">
                          {/* Mandante Players */}
                          <div className="flex flex-col gap-0.5 border-r border-white/5 pr-1.5 overflow-hidden">
                            {displayHPlayers.length === 0 ? (
                              <span className="text-[7px] text-slate-600 font-mono italic text-center py-1.5">Sem atletas</span>
                            ) : (
                              displayHPlayers.map(p => (
                                <div key={p.id} className="flex justify-between items-center text-slate-300 truncate">
                                  <span className="font-bold truncate max-w-[55px]">⚡ {p.name.split(' ')[0]}</span>
                                  <span className="text-[6px] font-mono text-blue-400 bg-blue-500/10 px-1 rounded uppercase shrink-0">{p.position.slice(0, 3)}</span>
                                </div>
                              ))
                            )}
                          </div>
                          {/* Visitante Players */}
                          <div className="flex flex-col gap-0.5 pl-1.5 overflow-hidden">
                            {displayAPlayers.length === 0 ? (
                              <span className="text-[7px] text-slate-600 font-mono italic text-center py-1.5">Sem atletas</span>
                            ) : (
                              displayAPlayers.map(p => (
                                <div key={p.id} className="flex justify-between items-center text-slate-300 truncate">
                                  <span className="font-bold truncate max-w-[55px]">⚡ {p.name.split(' ')[0]}</span>
                                  <span className="text-[6px] font-mono text-indigo-400 bg-indigo-500/10 px-1 rounded uppercase shrink-0">{p.position.slice(0, 3)}</span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Rodapé Interno do Card */}
                      <div className="text-[7.5px] font-mono font-bold text-slate-600 uppercase tracking-widest text-center border-t border-white/5 pt-1.5 shrink-0 select-none">
                        BRAVOS STREAM FEED
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          );
        })()}

        {/* MODO 3: MATCHES (TABELA GERAL DE JOGOS) */}
        {currentMode === 'matches' && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className={`${theme.cardStyle} rounded-3xl p-6 flex flex-col gap-4 max-w-6xl mx-auto w-full h-full overflow-hidden border border-white/5 mr-1`}
          >
            <div className="flex justify-between items-center border-b border-white/10 pb-4 shrink-0 select-none">
              <h2 className="text-xl font-black uppercase tracking-tighter italic font-headline flex items-center gap-2.5 text-slate-100">
                <Clock className={`${theme.accentColor} w-5 h-5`} /> Agenda Oficial do Campeonato
              </h2>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#00f0ff] font-mono bg-blue-500/10 border border-blue-500/30 px-3.5 py-1.5 rounded-full">Total de Confrontos: {matches.length}</span>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              {matches.length === 0 ? (
                <div className="col-span-2 py-20 text-center text-slate-500 font-medium font-sans">Sem confrontos cadastrados na rodada.</div>
              ) : (
                matches.map((m) => {
                  const mHome = teams.find(t => t.id === m.home_team_id);
                  const mAway = teams.find(t => t.id === m.away_team_id);
                  const isLive = m.status === 'live';
                  const isFinished = m.status === 'finished';
                  
                  let formattedDate = m.match_date;
                  try {
                    const dateObj = new Date(m.match_date);
                    if (!isNaN(dateObj.getTime())) {
                      formattedDate = dateObj.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' - ' + dateObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    }
                  } catch {}

                  return (
                    <div 
                      key={m.id} 
                      className={`flex justify-between items-center p-4.5 rounded-2xl border transition-all ${
                        isLive 
                          ? 'bg-blue-600/10 border-blue-500/40 shadow-lg shadow-blue-500/10'
                          : 'bg-slate-950/50 border-white/5 hover:border-white/10'
                      }`}
                    >
                      {/* Mandante */}
                      <div className="flex items-center gap-3 w-[38%] min-w-0 text-left">
                        {mHome?.flag_path && (
                          <span className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-sm">
                            <img src={mHome.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                          </span>
                        )}
                        <span className="font-headline font-black uppercase text-sm leading-tight tracking-tight italic text-slate-100 truncate">{mHome?.name}</span>
                      </div>

                      {/* Placar / Informacao Central */}
                      <div className="flex flex-col items-center justify-center shrink-0 w-[24%] text-center">
                        {isFinished || isLive ? (
                          <div className="flex items-center gap-2 bg-slate-950 px-3.5 py-1.5 rounded-xl border border-white/5 shadow-inner">
                            <span className={`text-lg font-black font-mono select-none ${isLive ? 'text-blue-400' : 'text-slate-300'}`}>{m.home_score}</span>
                            <span className="text-[10px] uppercase font-bold text-slate-500">X</span>
                            <span className={`text-lg font-black font-mono select-none ${isLive ? 'text-blue-400' : 'text-slate-300'}`}>{m.away_score}</span>
                          </div>
                        ) : (
                          <div className="bg-[#0026D9]/20 border border-white/10 px-3 py-1 rounded-full shrink-0 select-none">
                            <span className="font-headline font-black italic text-[10px] text-cyan-300 tracking-wide">VS</span>
                          </div>
                        )}
                        
                        <span className="font-mono text-[7.5px] text-slate-400 font-bold mt-1.5 whitespace-nowrap overflow-hidden select-none">{formattedDate}</span>
                        {isLive && (
                          <span className="flex items-center gap-1.5 px-2 py-0.5 mt-1 bg-blue-500/20 text-blue-400 border border-blue-500/20 text-[7px] font-black uppercase rounded-full tracking-wider animate-pulse">
                            <span className="w-1.5 h-1.5 bg-blue-400 rounded-full"></span> AO VIVO
                          </span>
                        )}
                      </div>

                      {/* Visitante */}
                      <div className="flex items-center gap-3 w-[38%] justify-end text-right min-w-0">
                        <span className="font-headline font-black uppercase text-sm leading-tight tracking-tight italic text-slate-100 truncate">{mAway?.name}</span>
                        {mAway?.flag_path && (
                          <span className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-sm">
                            <img src={mAway.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}

        {/* MODO 4: STANDINGS (CLASSIFICAÇÃO GERAL INTEGRAL DO CAMPEONATO) */}
        {currentMode === 'standings' && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className={`${theme.cardStyle} rounded-3xl p-6 flex flex-col gap-4 max-w-6xl mx-auto w-full h-full overflow-hidden border border-white/5 shadow-2xl backdrop-blur-md mr-1`}
          >
            <div className="flex justify-between items-center border-b border-white/10 pb-4 shrink-0 select-none">
              <h2 className="text-xl font-black uppercase tracking-tighter italic font-headline flex items-center gap-2.5 text-slate-100">
                <Trophy className={`${theme.accentColor} w-5 h-5`} /> Classificação Geral do Mundial
              </h2>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#00f0ff] font-mono bg-blue-500/10 border border-blue-500/30 px-3.5 py-1.5 rounded-full">Sincronia Offline</span>
            </div>

            <div className="flex-1 overflow-x-auto overflow-y-auto pr-2">
              <table className="w-full text-left text-xs font-mono border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-white/10 text-slate-550 uppercase text-[9px] font-black tracking-widest py-3 pb-2.5 select-none">
                    <th className="py-3 px-4 text-center w-16">Posição</th>
                    <th className="py-3 px-2">Seleção / Equipe</th>
                    <th className="py-3 px-4 text-center">PTS</th>
                    <th className="py-3 px-4 text-center">Jogos</th>
                    <th className="py-3 px-4 text-center">Vitórias</th>
                    <th className="py-3 px-4 text-center">Empates</th>
                    <th className="py-3 px-4 text-center">Derrotas</th>
                    <th className="py-3 px-4 text-center">GP</th>
                    <th className="py-3 px-4 text-center">GC</th>
                    <th className="py-3 px-4 text-center">SG</th>
                    <th className="py-3 px-4 text-right">Aproveitamento</th>
                  </tr>
                </thead>
                <tbody className="text-slate-300 divide-y divide-white/5 text-sm">
                  {standings.map((row, idx) => {
                    const isFirst = idx === 0;
                    return (
                      <tr 
                        key={row.team.id} 
                        className={`transition-colors hover:bg-white/5 ${
                          isFirst ? 'bg-blue-600/10 font-bold border-l-4 border-l-blue-500' : ''
                        }`}
                      >
                        <td className="py-4.5 px-4 font-black text-center text-slate-500">
                          <span className={isFirst ? theme.accentColor : 'text-slate-400'}>{idx + 1}</span>
                        </td>
                        <td className="py-4.5 px-2 font-bold font-sans">
                          <div className="flex items-center gap-3">
                            {row.team.flag_path && (
                              <span className="w-7 h-7 rounded-full overflow-hidden shrink-0 border border-white/10 shadow-md">
                                <img src={row.team.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                              </span>
                            )}
                            <span className="font-headline font-black uppercase text-sm tracking-tight italic text-slate-200">{row.team.name}</span>
                          </div>
                        </td>
                        <td className={`py-4.5 px-4 text-center font-black text-base ${isFirst ? theme.accentColor : 'text-slate-200'}`}>{row.points}</td>
                        <td className="py-4.5 px-4 text-center font-medium text-slate-400">{row.played}</td>
                        <td className="py-4.5 px-4 text-center text-slate-300">{row.wins}</td>
                        <td className="py-4.5 px-4 text-center text-slate-405">{row.draws}</td>
                        <td className="py-4.5 px-4 text-center text-slate-405">{row.losses}</td>
                        <td className="py-4.5 px-4 text-center text-slate-300">{row.goalsFor}</td>
                        <td className="py-4.5 px-4 text-center text-slate-405">{row.goalsAgainst}</td>
                        <td className={`py-4.5 px-4 text-center font-bold ${row.goalDifference > 0 ? 'text-[#00f0ff]' : row.goalDifference < 0 ? 'text-rose-400' : 'text-slate-450'}`}>
                          {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                        </td>
                        <td className="py-4.5 px-4 text-right text-slate-400 font-bold">{row.effectiveness}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* MODO 5: SCORERS (TABELA COMPLETA DE ARTILHARIA) */}
        {currentMode === 'scorers' && (() => {
          const fullScorers = calculateTopScorers(teams, players, matches, goals).slice(0, 8);
          return (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className={`${theme.cardStyle} rounded-3xl p-6 flex flex-col gap-4 max-w-5xl mx-auto w-full h-full overflow-hidden border border-white/5 mr-1 shadow-2xl`}
            >
              <div className="flex justify-between items-center border-b border-white/10 pb-4 shrink-0 select-none">
                <h2 className="text-xl font-black uppercase tracking-tighter italic font-headline flex items-center gap-2.5 text-slate-100">
                  <Award className={`${theme.accentColor} w-5 h-5`} /> Goleadores & Artilharia do Campeonato
                </h2>
                <span className="text-[10px] uppercase font-bold tracking-widest text-[#00f0ff] font-mono bg-blue-500/10 border border-blue-500/30 px-3.5 py-1.5 rounded-full">Recordes Oficiais</span>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 flex flex-col gap-2.5 justify-start">
                {fullScorers.length === 0 ? (
                  <div className="py-20 text-center text-slate-500 font-sans font-medium">Nenhum gol em súmula registrado até o momento.</div>
                ) : (
                  fullScorers.map((row, idx) => {
                    const isFirst = idx === 0;
                    const rankColors = ['bg-amber-400 text-slate-900 font-extrabold', 'bg-slate-350 text-slate-900 font-bold', 'bg-amber-600 text-slate-100 font-bold'];
                    
                    return (
                      <div 
                        key={row.player.id} 
                        className={`flex justify-between items-center px-4 py-3 rounded-2xl border transition-all ${
                          isFirst 
                            ? 'bg-blue-600/15 border-blue-500/30 text-white'
                            : 'bg-slate-950/40 border-white/5 hover:border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-4 text-sm font-sans min-w-0">
                          <span className={`w-6 h-6 rounded-lg text-xs flex items-center justify-center shrink-0 ${
                            rankColors[idx] || 'bg-slate-900 border border-white/10 text-slate-400 font-mono'
                          }`}>
                            {idx + 1}
                          </span>
                          
                          {row.team.flag_path && (
                            <span className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-white/15 shadow-sm">
                              <img src={row.team.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                            </span>
                          )}

                          <div className="flex flex-col min-w-0 text-left cursor-default select-text">
                            <span className="font-bold text-slate-100 text-base leading-snug">{row.player.name}</span>
                            <span className="font-headline font-black uppercase text-[9.5px] text-slate-550 tracking-wider italic leading-normal">{row.team.name} ({row.player.position})</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 select-none">
                          <SoccerBallIcon className="w-4.5 h-4.5" />
                          <span className={`font-mono text-lg font-black ${isFirst ? theme.accentColor : 'text-slate-205'}`}>
                            {row.goals} <span className="text-[10px] text-slate-500 font-normal">GOLS</span>
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          );
        })()}

      </main>

      <AnimatePresence>
        {tvOverlayMode === 'standings' && (
          <motion.div
            key="standings-overlay"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="fixed inset-0 z-40 flex flex-col w-screen h-screen pt-28 pb-14 px-16 justify-between items-stretch bg-slate-950/80 backdrop-blur-2xl select-none"
          >
            <div className={`${theme.cardStyle} rounded-3xl p-8 flex flex-col gap-6 flex-1 overflow-hidden shadow-[0_0_50px_rgba(0,38,217,0.2)]`}>
              <div className="flex justify-between items-center border-b border-white/10 pb-5 shrink-0">
                <h2 className="text-3xl font-black uppercase tracking-tighter italic font-headline flex items-center gap-3.5 text-slate-100">
                  <Trophy className={`${theme.accentColor} w-8 h-8 animate-pulse`} /> Classificação Geral
                </h2>
                <span className="text-xs uppercase font-bold tracking-widest text-[#00f0ff] font-mono bg-blue-500/10 border border-blue-500/30 px-5 py-2 rounded-full">
                  Mundial de Seleções
                </span>
              </div>

              <div className="flex-1 overflow-y-auto pr-2">
                <table className="w-full text-left text-sm font-mono border-collapse min-w-[800px]">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400 uppercase text-xs font-black tracking-widest py-4 select-none">
                      <th className="py-4 px-4 text-center w-20">POS</th>
                      <th className="py-4 px-4">SELEÇÃO / EQUIPE</th>
                      <th className="py-4 px-4 text-center">PTS</th>
                      <th className="py-4 px-4 text-center">J</th>
                      <th className="py-4 px-4 text-center">V</th>
                      <th className="py-4 px-4 text-center">E</th>
                      <th className="py-4 px-4 text-center">D</th>
                      <th className="py-4 px-4 text-center">GP</th>
                      <th className="py-4 px-4 text-center">GC</th>
                      <th className="py-4 px-4 text-center">SG</th>
                      <th className="py-4 px-4 text-right">APROV.</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300 divide-y divide-white/5 text-base">
                    {standings.map((row, idx) => {
                      const isFirst = idx === 0;
                      const isSecond = idx === 1;
                      const isThird = idx === 2;
                      
                      let posBg = "text-slate-400";
                      let rowBg = "hover:bg-white/5 transition-colors";

                      if (isFirst) {
                        posBg = "text-amber-400 font-black drop-shadow-[0_0_10px_rgba(251,191,36,0.5)]";
                        rowBg = "bg-amber-500/5 border-l-4 border-l-amber-400 font-bold hover:bg-amber-500/10 transition-colors";
                      } else if (isSecond) {
                        posBg = "text-slate-300 font-black";
                        rowBg = "bg-slate-300/5 border-l-4 border-l-slate-300 font-bold hover:bg-slate-300/10 transition-colors";
                      } else if (isThird) {
                        posBg = "text-amber-600 font-black";
                        rowBg = "bg-amber-600/5 border-l-4 border-l-amber-600 font-bold hover:bg-amber-600/10 transition-colors";
                      }

                      return (
                        <tr key={row.team.id} className={rowBg}>
                          <td className="py-4 px-4 text-center">
                            <span className={`text-lg ${posBg}`}>{idx + 1}</span>
                          </td>
                          <td className="py-4 px-4 font-sans">
                            <div className="flex items-center gap-4">
                              {row.team.flag_path && (
                                <span className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-white/20 shadow-md">
                                  <img src={row.team.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                                </span>
                              )}
                              <span className="font-headline font-black uppercase text-lg tracking-tight italic text-slate-100">{row.team.name}</span>
                            </div>
                          </td>
                          <td className={`py-4 px-4 text-center font-black text-xl ${isFirst ? 'text-amber-400' : 'text-white'}`}>{row.points}</td>
                          <td className="py-4 px-4 text-center font-bold text-slate-400">{row.played}</td>
                          <td className="py-4 px-4 text-center text-slate-300">{row.wins}</td>
                          <td className="py-4 px-4 text-center text-slate-450">{row.draws}</td>
                          <td className="py-4 px-4 text-center text-slate-455">{row.losses}</td>
                          <td className="py-4 px-4 text-center text-slate-300">{row.goalsFor}</td>
                          <td className="py-4 px-4 text-center text-slate-455">{row.goalsAgainst}</td>
                          <td className={`py-4 px-4 text-center font-black text-lg ${row.goalDifference > 0 ? 'text-blue-400' : row.goalDifference < 0 ? 'text-rose-455' : 'text-slate-400'}`}>
                            {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                          </td>
                          <td className="py-4 px-4 text-right font-bold text-slate-300">{row.effectiveness}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {tvOverlayMode === 'scorers' && (() => {
          const fullScorers = calculateTopScorers(teams, players, matches, goals).slice(0, 10);
          return (
            <motion.div
              key="scorers-overlay"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="fixed inset-0 z-40 flex flex-col w-screen h-screen pt-28 pb-14 px-16 justify-between items-stretch bg-slate-950/80 backdrop-blur-2xl select-none"
            >
              <div className={`${theme.cardStyle} rounded-3xl p-8 flex flex-col gap-6 flex-1 overflow-hidden shadow-[0_0_50px_rgba(0,38,217,0.2)]`}>
                <div className="flex justify-between items-center border-b border-white/10 pb-5 shrink-0">
                  <h2 className="text-3xl font-black uppercase tracking-tighter italic font-headline flex items-center gap-3.5 text-slate-100">
                    <Award className={`${theme.accentColor} w-8 h-8 animate-pulse`} /> Goleadores & Artilharia
                  </h2>
                  <span className="text-xs uppercase font-bold tracking-widest text-[#00f0ff] font-mono bg-blue-500/10 border border-blue-500/30 px-5 py-2 rounded-full">
                    Recordes Oficiais
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 flex flex-col gap-3 justify-start">
                  {fullScorers.length === 0 ? (
                    <div className="py-32 text-center text-slate-500 font-sans font-medium italic text-lg">
                      Nenhum gol registrado até o momento.
                    </div>
                  ) : (
                    fullScorers.map((row, idx) => {
                      const isFirst = idx === 0;
                      const rankColors = [
                        'bg-amber-400 text-slate-900 font-black border border-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.45)]',
                        'bg-slate-300 text-slate-900 font-black border border-slate-200',
                        'bg-amber-600 text-slate-100 font-bold border border-amber-500'
                      ];

                      return (
                        <div
                          key={row.player.id}
                          className={`flex justify-between items-center px-6 py-4 rounded-2xl border transition-all ${
                            isFirst
                              ? 'bg-blue-600/15 border-blue-500/30 text-white'
                              : 'bg-slate-950/40 border-white/5 hover:border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-5 text-base font-sans min-w-0">
                            <span className={`w-8 h-8 rounded-xl text-sm flex items-center justify-center shrink-0 ${
                              rankColors[idx] || 'bg-slate-900 border border-white/10 text-slate-400 font-mono font-bold'
                            }`}>
                              {idx + 1}
                            </span>

                            {row.team.flag_path && (
                              <span className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-white/15 shadow-sm">
                                <img src={row.team.flag_path} className="w-full h-full object-cover scale-105" alt="" referrerPolicy="no-referrer" />
                              </span>
                            )}

                            <div className="flex flex-col min-w-0 text-left">
                              <span className="font-bold text-slate-100 text-lg leading-snug">{row.player.name}</span>
                              <span className="font-headline font-black uppercase text-[10.5px] text-slate-400 tracking-wider italic leading-normal">
                                {row.team.name} ({row.player.position})
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <SoccerBallIcon className="w-6 h-6 animate-pulse" />
                            <span className={`font-mono text-xl font-black ${isFirst ? theme.accentColor : 'text-white'}`}>
                              {row.goals} <span className="text-xs text-slate-500 font-normal">GOLS</span>
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* OVERLAY SPLASH ANIMADO COM GEMINI MOTION EM CASO DE GOL */}
      <AnimatePresence>
        {goalOverlay?.active && (
          <motion.div 
            id="goal-splash-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/98 backdrop-blur-2xl text-center"
          >
            <div className="absolute inset-0 bg-gradient-to-t from-blue-900/45 via-transparent to-transparent pointer-events-none z-0"></div>
            
            <motion.div 
              initial={{ scale: 0.6, y: 50, rotate: -5 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              exit={{ scale: 0.8, y: -50, opacity: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 15 }}
              className="flex flex-col items-center gap-8 text-center select-none z-10 scale-110 md:scale-125"
            >
              {/* Logo do time com comemoração vibracional ampliada */}
              <div className="relative mb-4">
                <div className="w-44 h-44 rounded-full border-[8px] border-blue-500 bg-slate-900 shadow-[0_0_80px_rgba(59,130,246,0.8)] overflow-hidden">
                  <img src={goalOverlay.logoUrl} className="w-full h-full object-cover rounded-full" alt="" />
                </div>
                <span className="absolute -bottom-3 -right-3 w-16 h-16 rounded-full bg-slate-950 border-2 border-slate-850 flex items-center justify-center shadow-2xl">
                  <SoccerBallIcon className="w-10 h-10 text-white animate-spin-slow" />
                </span>
              </div>

              <motion.h1 
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
                className="font-headline text-[180px] md:text-[220px] leading-none font-black text-glow tracking-tighter text-blue-400 uppercase italic selection:bg-transparent"
              >
                GOOOOL!
              </motion.h1>
              
              <div className="h-2 bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent w-[600px] md:w-[850px] my-3 shadow-[0_0_25px_#00f0ff]"></div>
              
              <span className="text-white text-7xl md:text-9xl font-extrabold uppercase italic tracking-tight font-headline text-glow">
                {goalOverlay.scorer}
              </span>
              
              <span className="font-mono text-blue-400 uppercase text-xl md:text-3xl font-black tracking-widest bg-blue-500/10 border border-blue-500/20 rounded-3xl px-12 py-4 mt-5 shadow-lg select-all">
                {goalOverlay.team}
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
