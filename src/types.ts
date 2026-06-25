/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Team {
  id: string;
  name: string;
  flag_path: string; // Base64 image data or local URL
  created_at: string;
  updated_at: string;
}

export interface Player {
  id: string;
  team_id: string;
  name: string;
  position: string; // e.g. "Ala", "Pivô", "Fixo", "Goleiro", "Meia"
  is_goalkeeper: boolean;
  is_starter: boolean;
  is_reserve: boolean;
  created_at: string;
  updated_at: string;
}

export interface Match {
  id: string;
  home_team_id: string;
  away_team_id: string;
  home_score: number;
  away_score: number;
  match_date: string; // ISO String or YYYY-MM-DD HH:mm
  status: 'scheduled' | 'live' | 'finished';
  is_current_match: boolean;
  is_next_match: boolean;
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  match_id: string;
  team_id: string;
  player_id: string;
  minute?: number; // Opcional
  created_at: string;
}

export interface MatchCard {
  id: string;
  match_id: string;
  team_id: string;
  player_id: string;
  type: 'yellow' | 'red' | 'blue';
  minute?: number;
  created_at: string;
}

export interface Setting {
  id: string;
  key: string;
  value: string;
}

export interface TeamStanding {
  position: number;
  team: Team;
  points: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  effectiveness: string; // Aproveitamento %
}

export interface TopScorer {
  position: number;
  player: Player;
  team: Team;
  goals: number;
  matchesPlayed: number;
}

// Model structures for communication events
export type TVScreenMode = 'live' | 'next' | 'matches' | 'standings' | 'scorers';

export interface TVSettings {
  mode: TVScreenMode;
  auto_rotate: boolean;
  rotate_interval: number; // in seconds
}
