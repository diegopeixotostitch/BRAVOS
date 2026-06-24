/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Team, Player, Match, Goal, TeamStanding, TopScorer } from '../types';

/**
 * Calcula a classificação automaticamente com base nos jogos finalizados.
 * Critérios de pontuação: Vitória = 3, Empate = 1, Derrota = 0.
 * Critérios de ordenação: 1º Pontos, 2º Vitórias, 3º Saldo de gols, 4º Gols marcados, 5º Nome do time.
 */
export function calculateStandings(teams: Team[], matches: Match[]): TeamStanding[] {
  const standingsMap: Record<string, Omit<TeamStanding, 'position'>> = {};

  // Inicializar todas as seleções
  teams.forEach((team) => {
    standingsMap[team.id] = {
      team,
      points: 0,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      effectiveness: '0'
    };
  });

  // Somente considerar jogos finalizados
  const finishedMatches = matches.filter((m) => m.status === 'finished');

  finishedMatches.forEach((match) => {
    const homeId = match.home_team_id;
    const awayId = match.away_team_id;

    // Garantir que os times existem no map
    if (!standingsMap[homeId] || !standingsMap[awayId]) return;

    const home = standingsMap[homeId];
    const away = standingsMap[awayId];

    home.played += 1;
    away.played += 1;

    home.goalsFor += match.home_score;
    home.goalsAgainst += match.away_score;

    away.goalsFor += match.away_score;
    away.goalsAgainst += match.home_score;

    if (match.home_score > match.away_score) {
      // Vitória Mandante
      home.points += 3;
      home.wins += 1;
      away.losses += 1;
    } else if (match.home_score < match.away_score) {
      // Vitória Visitante
      away.points += 3;
      away.wins += 1;
      home.losses += 1;
    } else {
      // Empate
      home.points += 1;
      away.points += 1;
      home.draws += 1;
      away.draws += 1;
    }
  });

  // Transborda para array e calcula saldo de gols e aproveitamento
  const standingsList = Object.values(standingsMap).map((item) => {
    const diff = item.goalsFor - item.goalsAgainst;
    const maxPossPoints = item.played * 3;
    const eff = maxPossPoints > 0 ? ((item.points / maxPossPoints) * 100).toFixed(0) : '0';
    return {
      ...item,
      goalDifference: diff,
      effectiveness: eff
    } as TeamStanding;
  });

  // Ordenar lista
  standingsList.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.team.name.localeCompare(b.team.name);
  });

  // Preencher a posição numerada de 1 a N
  return standingsList.map((standing, index) => ({
    ...standing,
    position: index + 1
  }));
}

/**
 * Calcula a lista de artilheiros com base nos gols registrados e nas partidas das seleções.
 * O número de jogos disputados considera os confrontos finalizados ou em andamento em que a seleção do respectivo jogador participou.
 */
export function calculateTopScorers(
  teams: Team[],
  players: Player[],
  matches: Match[],
  goals: Goal[]
): TopScorer[] {
  const goalCounts: Record<string, number> = {};

  // Contabilizar gols recebidos por jogador
  goals.forEach((goal) => {
    if (goal.player_id) {
      goalCounts[goal.player_id] = (goalCounts[goal.player_id] || 0) + 1;
    }
  });

  // Mapear times para busca rápida
  const teamMap = new RecordMap<Team>(teams);

  // Mapear de partidas disputadas por time (live ou finished)
  const gamesPlayedMap: Record<string, number> = {};
  matches.forEach((m) => {
    if (m.status === 'finished' || m.status === 'live') {
      gamesPlayedMap[m.home_team_id] = (gamesPlayedMap[m.home_team_id] || 0) + 1;
      gamesPlayedMap[m.away_team_id] = (gamesPlayedMap[m.away_team_id] || 0) + 1;
    }
  });

  const scorers = players
    .map((player) => {
      const team = teamMap[player.team_id];
      const goalsScored = goalCounts[player.id] || 0;
      const matchesPlayed = team ? (gamesPlayedMap[team.id] || 0) : 0;

      return {
        player,
        team,
        goals: goalsScored,
        matchesPlayed
      };
    })
    // Somente mostrar quem fez pelo menos 1 gol (ou organizar todos)
    .filter((scorer) => scorer.goals > 0 && scorer.team);

  // Ordenar: Mais gols, depois menos jogos (opcional), depois nome do jogador
  scorers.sort((a, b) => {
    if (b.goals !== a.goals) return b.goals - a.goals;
    if (a.matchesPlayed !== b.matchesPlayed) return a.matchesPlayed - b.matchesPlayed;
    return a.player.name.localeCompare(b.player.name);
  });

  // Preencher ranking posições
  return scorers.map((scorer, index) => ({
    ...scorer,
    position: index + 1
  })) as TopScorer[];
}

// Helper genérico para contatos rápidos de coleções
class RecordMap<T> {
  [key: string]: T;
  constructor(items: { id: string }[]) {
    items.forEach((item) => {
      this[item.id] = item as unknown as T;
    });
  }
}
