import React from 'react';
import { Award, Flame, User } from 'lucide-react';
import { Team, Player, Match, Goal } from '../types';
import { calculateTopScorers } from '../utils/calculations';

interface ScorersViewProps {
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
}

export default function ScorersView({ teams, players, matches, goals }: ScorersViewProps) {
  const topScorers = calculateTopScorers(teams, players, matches, goals);

  return (
    <div id="scorers-view-box" className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 shadow-2xl w-full animate-fade-in flex flex-col text-left">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline flex items-center gap-2">
            <Flame className="text-blue-400 w-5 h-5 animate-pulse" />
            Artilharia do Campeonato
          </h2>
          <p className="text-slate-500 text-xs mt-1">
            Ranking de goleadores atualizado dinamicamente com base nas súmulas locais do SQLite.
          </p>
        </div>
        <span className="bg-slate-950 border border-white/5 text-blue-400 px-3.5 py-1 rounded-xl text-xs font-mono font-bold select-none">
          Chuteira de Ouro
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {topScorers.length === 0 ? (
          <div className="col-span-1 md:col-span-2 lg:col-span-3 bg-slate-950/40 border border-white/5 p-12 text-center text-slate-500 rounded-3xl flex flex-col items-center justify-center">
            <User className="w-12 h-12 mb-3 opacity-30 select-none text-slate-400" />
            <span className="text-sm font-semibold text-slate-400">Nenhum gol registrado nas súmulas</span>
          </div>
        ) : (
          topScorers.map((row, index) => {
            const isPodium = index < 3;
            return (
              <div 
                key={row.player.id}
                id={`scorer-card-${index}`}
                className="bg-slate-950/80 border border-white/5 rounded-3xl p-6 relative overflow-hidden group hover:border-blue-500/30 transition-all flex flex-col justify-between shadow-lg"
              >
                {isPodium && (
                  <div className="absolute top-0 right-0 p-4 flex items-center justify-center pointer-events-none select-none">
                    <Award className={`w-8 h-8 ${
                      index === 0 ? 'text-amber-400' : index === 1 ? 'text-slate-300' : 'text-amber-700'
                    }`} />
                  </div>
                )}

                <div className="flex items-start gap-4">
                  {/* Badge position number */}
                  <div className="w-8 h-8 rounded-xl bg-slate-900 border border-white/5 text-blue-400 font-mono font-black text-sm flex items-center justify-center shrink-0">
                    {index + 1}
                  </div>

                  <div className="flex flex-col gap-1 select-all">
                    <span className="font-headline font-black uppercase tracking-tight italic text-base text-slate-200">
                      {row.player.name}
                    </span>
                    <span className="text-slate-400 text-xs flex items-center gap-1.5 font-semibold">
                      {row.team.flag_path && (
                        <span className="w-4.5 h-4.5 rounded-full overflow-hidden border border-white/10 inline-block align-middle shrink-0">
                          <img src={row.team.flag_path} className="w-full h-full object-cover" alt="" />
                        </span>
                      )}
                      <span className="font-mono text-slate-400 text-[11px] font-semibold">{row.team.name}</span>
                    </span>
                  </div>
                </div>

                {/* Score Stats Footer */}
                <div className="flex items-center gap-8 mt-6 border-t border-white/5 pt-4">
                  <div className="flex flex-col select-all">
                    <span className="font-mono text-2xl font-black text-blue-400 leading-none">
                      {row.goals}
                    </span>
                    <span className="text-[9px] text-slate-500 uppercase font-mono font-bold tracking-widest mt-1.5">
                      Gols Marcados
                    </span>
                  </div>
                  <div className="flex flex-col select-all">
                    <span className="font-mono text-lg font-bold text-slate-400 leading-none">
                      {row.matchesPlayed}
                    </span>
                    <span className="text-[9px] text-slate-500 uppercase font-mono font-bold tracking-widest mt-1.5">
                      Jogos em Campo
                    </span>
                  </div>
                </div>

              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
