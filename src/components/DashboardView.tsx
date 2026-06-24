/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Users, 
  User, 
  Calendar, 
  Activity, 
  Tv, 
  TrendingUp, 
  CheckCircle,
  PlayCircle,
  ArrowRight
} from 'lucide-react';
import { Team, Player, Match } from '../types';

interface DashboardViewProps {
  teams: Team[];
  players: Player[];
  matches: Match[];
  onNavigate: (tab: string) => void;
  onOpenTV: () => void;
}

export default function DashboardView({ 
  teams, 
  players, 
  matches, 
  onNavigate, 
  onOpenTV 
}: DashboardViewProps) {
  
  // Calcular métricas
  const totalTeams = teams.length;
  const totalPlayers = players.length;
  const completedMatches = matches.filter((m) => m.status === 'finished').length;
  const liveMatch = matches.find((m) => m.status === 'live');
  const upcomingMatches = matches.filter((m) => m.status === 'scheduled');

  // Encontrar os times para exibição no jogo ao vivo
  const homeTeam = liveMatch ? teams.find((t) => t.id === liveMatch.home_team_id) : null;
  const awayTeam = liveMatch ? teams.find((t) => t.id === liveMatch.away_team_id) : null;

  return (
    <div id="dashboard-view-content" className="flex flex-col gap-6 w-full animate-fade-in relative">
      
      {/* Header */}
      <div className="flex justify-between items-end mb-2">
        <div>
          <h2 className="text-2xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline">
            Visão Geral
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Resumo em tempo real da temporada esportiva do Futebol dos Bravos.
          </p>
        </div>
        <div className="text-right hidden sm:block text-slate-500 font-mono text-xs">
          ÚLTIMA ATUALIZAÇÃO<br />
          <span className="text-blue-400 font-bold">AGORA MESMO</span>
        </div>
      </div>

      {/* Bento Grid Stats */}
      <div id="bento-grid-metrics" className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1 - Seleções */}
        <div id="stat-card-teams" className="bg-slate-900/60 border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-blue-500/30 transition-all duration-300 shadow-xl">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-blue-600/5 rounded-full blur-xl group-hover:bg-blue-600/10 transition-all"></div>
          <div className="flex items-center justify-between mb-4 relative z-10">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">Total de Seleções</span>
            <Users className="text-blue-400 w-5 h-5 opacity-80" />
          </div>
          <div className="text-glow text-5xl font-black italic tracking-tighter text-slate-100 relative z-10 font-headline">
            {totalTeams}
          </div>
          <div className="mt-4 text-xs text-blue-400/80 flex items-center gap-1.5 relative z-10 font-medium">
            <TrendingUp className="w-3.5 h-3.5" /> +2 novas equipes na temporada
          </div>
        </div>

        {/* Card 2 - Jogadores */}
        <div id="stat-card-players" className="bg-slate-900/60 border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-blue-500/30 transition-all duration-300 shadow-xl">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-indigo-600/5 rounded-full blur-xl group-hover:bg-indigo-600/10 transition-all"></div>
          <div className="flex items-center justify-between mb-4 relative z-10">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">Atletas Súmula</span>
            <User className="text-indigo-400 w-5 h-5 opacity-80" />
          </div>
          <div className="text-glow text-5xl font-black italic tracking-tighter text-slate-100 relative z-10 font-headline">
            {totalPlayers}
          </div>
          <div className="mt-4 text-xs text-slate-400 flex items-center gap-1.5 relative z-10 font-medium opacity-0">
            {/* Removido Banco SQLite conforme solicitado */}
          </div>
        </div>

        {/* Card 3 - Jogos */}
        <div id="stat-card-matches" className="bg-slate-900/60 border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-blue-500/30 transition-all duration-300 shadow-xl">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-orange-600/5 rounded-full blur-xl group-hover:bg-orange-600/10 transition-all"></div>
          <div className="flex items-center justify-between mb-4 relative z-10">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest font-mono">Jogos Realizados</span>
            <Calendar className="text-orange-400 w-5 h-5 opacity-80" />
          </div>
          <div className="text-glow text-5xl font-black italic tracking-tighter text-slate-100 relative z-10 font-headline">
            {completedMatches}
          </div>
          <div className="mt-4 text-xs text-slate-400 flex flex-col gap-1.5 relative z-10 w-full">
            <div className="flex justify-between text-[11px] text-slate-500">
              <span className="font-medium">Andamento das partidas</span>
              <span className="font-mono font-bold text-slate-300">{matches.length > 0 ? ((completedMatches / matches.length) * 100).toFixed(0) : '0'}%</span>
            </div>
            <span className="w-full bg-slate-850 h-1.5 rounded-full overflow-hidden block">
              <span 
                className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full block rounded-full transition-all duration-500" 
                style={{ width: `${matches.length > 0 ? (completedMatches / matches.length) * 100 : 0}%` }}
              ></span>
            </span>
          </div>
        </div>
      </div>

      {/* Highlights Section */}
      <div id="dashboard-highlights" className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-2">
        {/* Jogo Ao Vivo / Próximo Jogo Display */}
        <div id="live-match-bento-card" className="lg:col-span-12 bg-slate-900/60 rounded-3xl border border-white/5 relative overflow-hidden flex flex-col min-h-[300px] shadow-2xl">
          
          <div className="p-8 flex-1 flex flex-col justify-between relative z-10">
            {liveMatch ? (
              // Se houver jogo ao vivo
              <>
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-3.5 w-3.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500"></span>
                    </span>
                    <span className="font-headline font-black italic text-xs text-red-400 tracking-wider">AO VIVO</span>
                  </div>
                  <div className="text-[10px] font-bold font-mono text-slate-400 bg-slate-800/60 border border-white/10 px-3.5 py-1 rounded-full uppercase tracking-wider">
                    Scoreboard Principal
                  </div>
                </div>

                {/* Scoreboard display */}
                <div className="flex items-center justify-between py-6 px-4">
                  {/* Home Team */}
                  <div className="flex flex-col items-center gap-3 w-5/12 text-center">
                    <div className="w-20 h-20 rounded-full bg-slate-950 flex items-center justify-center p-2 border-4 border-blue-500/20 shadow-lg overflow-hidden">
                      {homeTeam?.flag_path ? (
                        <img 
                          referrerPolicy="no-referrer"
                          src={homeTeam.flag_path} 
                          alt={homeTeam.name} 
                          className="w-full h-full object-cover rounded-full"
                        />
                      ) : (
                        <span className="text-slate-400 font-bold text-lg">M</span>
                      )}
                    </div>
                    <span className="font-headline font-black uppercase text-base text-slate-200 tracking-tight italic">
                      {homeTeam?.name || 'Mandante'}
                    </span>
                  </div>

                  {/* Score */}
                  <div className="flex flex-col items-center gap-2.5 w-2/12">
                    <div className="flex items-center justify-center gap-4">
                      <span className="text-6xl font-black italic tracking-tighter text-slate-100 font-headline drop-shadow-[0_0_20px_rgba(255,255,255,0.15)]">
                        {liveMatch.home_score}
                      </span>
                      <span className="text-slate-600 font-bold text-xl font-headline tracking-widest italic">VS</span>
                      <span className="text-6xl font-black italic tracking-tighter text-slate-100 font-headline drop-shadow-[0_0_20px_rgba(255,255,255,0.15)]">
                        {liveMatch.away_score}
                      </span>
                    </div>
                  </div>

                  {/* Away Team */}
                  <div className="flex flex-col items-center gap-3 w-5/12 text-center">
                    <div className="w-20 h-20 rounded-full bg-slate-950 flex items-center justify-center p-2 border-4 border-indigo-500/20 shadow-lg overflow-hidden">
                      {awayTeam?.flag_path ? (
                        <img 
                          referrerPolicy="no-referrer"
                          src={awayTeam.flag_path} 
                          alt={awayTeam.name} 
                          className="w-full h-full object-cover rounded-full"
                        />
                      ) : (
                        <span className="text-slate-400 font-bold text-lg">V</span>
                      )}
                    </div>
                    <span className="font-headline font-black uppercase text-base text-slate-200 tracking-tight italic">
                      {awayTeam?.name || 'Visitante'}
                    </span>
                  </div>
                </div>

                <div className="flex justify-center mt-3">
                  <button 
                    id="btn-dash-go-live-control"
                    onClick={() => onNavigate('live-game')}
                    className="px-6 py-3 bg-blue-600/10 text-blue-400 border border-blue-500/20 rounded-xl hover:bg-blue-600/20 text-xs font-headline font-bold uppercase italic tracking-wider transition-all duration-200 flex items-center gap-2 cursor-pointer"
                  >
                    Controlar Placar Ao Vivo <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              // Se não houver jogo ao vivo
              <div className="flex flex-col items-center justify-center h-full text-center py-6">
                <PlayCircle className="text-slate-600 w-12 h-12 mb-4 opacity-70" />
                <h3 className="font-headline text-lg font-black uppercase tracking-tight italic text-slate-300">Não há partidas ao vivo</h3>
                <p className="text-slate-500 text-sm max-w-sm mt-1">
                  Ative o modo "Em Andamento" de um jogo agendado na aba Jogos para monitorá-lo.
                </p>
                <button
                  id="btn-dash-create-game-empty"
                  onClick={() => onNavigate('matches')}
                  className="mt-6 px-6 py-2.5 bg-slate-800 rounded-xl border border-white/10 hover:bg-slate-700 hover:border-slate-600 text-slate-200 text-xs font-headline font-bold uppercase italic tracking-wider transition-all duration-200 cursor-pointer"
                >
                  Ir para Jogos
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
