import React from 'react';
import { Trophy, Info, Award } from 'lucide-react';
import { Team, Match } from '../types';
import { calculateStandings } from '../utils/calculations';

interface StandingsViewProps {
  teams: Team[];
  matches: Match[];
}

export default function StandingsView({ teams, matches }: StandingsViewProps) {
  const standings = calculateStandings(teams, matches);

  return (
    <div id="standings-view-box" className="bg-slate-900/60 rounded-3xl p-6 border border-white/5 shadow-2xl w-full animate-fade-in flex flex-col text-left">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 font-headline flex items-center gap-2">
            <Trophy className="text-blue-400 w-5 h-5 animate-pulse" />
            Classificação Geral
          </h2>
          <p className="text-slate-500 text-xs mt-1">
            Calculado automaticamente a partir dos confrontos registrados (Vitória = 3 pts, Empate = 1 pt).
          </p>
        </div>
        <span className="bg-slate-950 border border-white/5 text-blue-400 px-3.5 py-1 rounded-xl text-xs font-mono font-bold select-none">
          SQLite Engine Live
        </span>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left border-collapse text-xs md:text-sm">
          <thead>
            <tr className="border-b border-white/5 text-[10px] text-slate-500 uppercase font-mono font-bold tracking-widest h-11">
              <th className="py-2.5 px-4 w-12 text-center">Pos</th>
              <th className="py-2.5 px-4">Seleção</th>
              <th className="py-2.5 px-3 text-center text-blue-400 font-bold">PTS</th>
              <th className="py-2.5 px-3 text-center">J</th>
              <th className="py-2.5 px-3 text-center">V</th>
              <th className="py-2.5 px-3 text-center">E</th>
              <th className="py-2.5 px-3 text-center">D</th>
              <th className="py-2.5 px-3 text-center">GP</th>
              <th className="py-2.5 px-3 text-center">GC</th>
              <th className="py-2.5 px-3 text-center">SG</th>
            </tr>
          </thead>
          <tbody className="text-sm text-slate-200 divide-y divide-white/5">
            {standings.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-500 font-medium">
                  Nenhuma seleção cadastrada para calcular tabela do campeonato.
                </td>
              </tr>
            ) : (
              standings.map((row, index) => {
                const lead = index === 0;
                return (
                  <tr 
                    key={row.team.id}
                    id={`standings-row-${index}`}
                    className={`hover:bg-slate-800/20 h-14 transition-colors font-mono ${
                      lead ? 'bg-blue-600/5' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 text-center font-bold font-sans">
                      {lead ? (
                        <div className="flex items-center justify-center">
                          <Award className="text-amber-400 w-5 h-5" />
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">{index + 1}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-sans font-bold">
                      <div className="flex items-center gap-3 select-all">
                        {row.team.flag_path && (
                          <span className="w-7 h-7 rounded-full overflow-hidden border border-white/10 bg-slate-950 shrink-0">
                            <img src={row.team.flag_path} className="w-full h-full object-cover" alt="" />
                          </span>
                        )}
                        <span className="font-headline font-black uppercase tracking-tight italic text-xs text-slate-200">{row.team.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center text-blue-400 font-extrabold text-base select-all">{row.points}</td>
                    <td className="py-2.5 px-3 text-center text-slate-300 font-medium">{row.played}</td>
                    <td className="py-2.5 px-3 text-center text-slate-300 font-medium">{row.wins}</td>
                    <td className="py-2.5 px-3 text-center text-slate-400">{row.draws}</td>
                    <td className="py-2.5 px-3 text-center text-slate-400">{row.losses}</td>
                    <td className="py-2.5 px-3 text-center text-slate-400">{row.goalsFor}</td>
                    <td className="py-2.5 px-3 text-center text-slate-400">{row.goalsAgainst}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-200">
                      {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="p-3.5 bg-slate-950/40 border border-white/5 text-slate-500 text-[11px] rounded-2xl flex items-center gap-2.5 mt-6 select-none">
        <Info className="w-4 h-4 text-blue-400 shrink-0" />
        Critérios de desempate: Pontos, Vitórias, Saldo de Gols (SG), Gols Pró (GP), Ordem Alfabética das Equipes.
      </div>
    </div>
  );
}
