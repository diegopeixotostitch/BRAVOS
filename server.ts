/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import Database from 'better-sqlite3';
import { Team, Player, Match, Goal, Setting, TVSettings } from './src/types';

const app = express();
const PORT = 3000;

// Configurar limites razoáveis para uploads em JSON (aceita imagens em Base64)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Desabilitar cache para todas as rotas de API para evitar respostas obsoletas (Bug de gravar apenas na segunda tentativa)
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// Garantir que a pasta de dados e upload local exista
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SQLITE_DB_FILE = path.join(DATA_DIR, 'futebol_dos_bravos.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

let sqliteDb: any = null;
let useSqlite = false;

try {
  sqliteDb = new Database(SQLITE_DB_FILE);
  // Ativar chaves estrangeiras
  sqliteDb.pragma('foreign_keys = ON');

  // Criar tabelas necessárias para o SQLite se não existirem
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      flag_path TEXT,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL,
      name TEXT NOT NULL,
      position TEXT,
      is_goalkeeper INTEGER DEFAULT 0,
      is_starter INTEGER DEFAULT 0,
      is_reserve INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      home_team_id TEXT NOT NULL,
      away_team_id TEXT NOT NULL,
      home_score INTEGER DEFAULT 0,
      away_score INTEGER DEFAULT 0,
      match_date TEXT,
      status TEXT,
      is_current_match INTEGER DEFAULT 0,
      is_next_match INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      team_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      minute INTEGER,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      key TEXT UNIQUE NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      team_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      type TEXT,
      minute INTEGER,
      created_at TEXT
    );
  `);

  useSqlite = true;
  console.log('Using SQLite Database:', SQLITE_DB_FILE);
} catch (err) {
  console.error('Failed to initialize SQLite database. Falling back to JSON database:', err);
  useSqlite = false;
}

interface MatchCard {
  id: string;
  match_id: string;
  team_id: string;
  player_id: string;
  type: 'yellow' | 'red';
  minute?: number;
  created_at: string;
}

// Modelos iniciais padrão
interface Database {
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  settings: Setting[];
  cards: MatchCard[];
}

// Imagens padrões prontas em inline base64 para as bandeiras dos países (moderno, circular com degradê)
const DEFAULT_FLAGS = {
  bra: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="braGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%2300aa3c"/><stop offset="100%" stop-color="%23006c24"/></linearGradient><linearGradient id="braGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%23ffea00"/><stop offset="100%" stop-color="%23ffb600"/></linearGradient><radialGradient id="braBlue" cx="40%" cy="40%" r="60%"><stop offset="0%" stop-color="%230047bb"/><stop offset="60%" stop-color="%23002277"/><stop offset="100%" stop-color="%23001144"/></radialGradient><linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23ffffff" stop-opacity="0.4"/><stop offset="50%" stop-color="%23ffffff" stop-opacity="0.0"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="url(%23braGreen)" stroke="%23ffffff" stroke-width="2"/><path d="M 50 18 L 82 50 L 50 82 L 18 50 Z" fill="url(%23braGold)" stroke="%23ffffff" stroke-width="0.5" stroke-linejoin="round"/><circle cx="50" cy="50" r="17" fill="url(%23braBlue)" stroke="%23ffea00" stroke-width="1.5"/><path d="M 33.5 53 C 38 48, 62 44, 66.5 47" fill="none" stroke="%23ffffff" stroke-width="2.5" stroke-linecap="round"/><circle cx="45" cy="58" r="0.75" fill="%23ffffff"/><circle cx="48" cy="61" r="0.75" fill="%23ffffff"/><circle cx="52" cy="60" r="0.75" fill="%23ffffff"/><circle cx="55" cy="57" r="0.75" fill="%23ffffff"/><circle cx="50" cy="55" r="0.5" fill="%23ffffff"/><path d="M 5 35 A 48 48 0 0 1 95 35 Q 50 48 5 35 Z" fill="url(%23gloss)" opacity="0.6"/></svg>',
  ger: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="circleView"><circle cx="50" cy="50" r="48"/></clipPath><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23ffd600"/><stop offset="100%" stop-color="%23cfae00"/></linearGradient><linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23dd0000"/><stop offset="100%" stop-color="%23a00000"/></linearGradient><linearGradient id="black" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23222222"/><stop offset="100%" stop-color="%23000000"/></linearGradient></defs><g clip-path="url(%23circleView)"><rect width="100" height="33.3" fill="url(%23black)"/><rect y="33.3" width="100" height="33.3" fill="url(%23red)"/><rect y="66.6" width="100" height="33.4" fill="url(%23gold)"/></g><circle cx="50" cy="50" r="48" fill="none" stroke="%23ffffff" stroke-width="2"/></svg>',
  arg: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="circleView"><circle cx="50" cy="50" r="48"/></clipPath><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%238dc8f8"/><stop offset="100%" stop-color="%235697d0"/></linearGradient><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23f6b40e"/><stop offset="100%" stop-color="%23d09200"/></linearGradient></defs><g clip-path="url(%23circleView)"><rect width="100" height="33.3" fill="url(%23sky)"/><rect y="33.3" width="100" height="33.3" fill="%23ffffff"/><rect y="66.6" width="100" height="33.4" fill="url(%23sky)"/><circle cx="50" cy="50" r="8" fill="url(%23sun)"/><path d="M50 38 L50 62 M38 50 L62 50 M41 41 L59 59 M41 59 L59 41" stroke="url(%23sun)" stroke-width="1.5"/></g><circle cx="50" cy="50" r="48" fill="none" stroke="%23ffffff" stroke-width="2"/></svg>',
  esp: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="circleView"><circle cx="50" cy="50" r="48"/></clipPath><linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23d6001c"/><stop offset="100%" stop-color="%23a00010"/></linearGradient><linearGradient id="yellow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23ffd600"/><stop offset="100%" stop-color="%23cfae00"/></linearGradient></defs><g clip-path="url(%23circleView)"><rect width="100" height="25" fill="url(%23red)"/><rect y="25" width="100" height="50" fill="url(%23yellow)"/><rect y="75" width="100" height="25" fill="url(%23red)"/><circle cx="35" cy="50" r="7" fill="none" stroke="url(%23red)" stroke-width="2"/><path d="M35 40 L35 43 M32 41 L38 41" stroke="url(%23red)" stroke-width="1.5"/></g><circle cx="50" cy="50" r="48" fill="none" stroke="%23ffffff" stroke-width="2"/></svg>',
  fra: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="circleView"><circle cx="50" cy="50" r="48"/></clipPath><linearGradient id="blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23002395"/><stop offset="100%" stop-color="%23001550"/></linearGradient><linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23ed2939"/><stop offset="100%" stop-color="%23b01520"/></linearGradient></defs><g clip-path="url(%23circleView)"><rect width="33.3" height="100" fill="url(%23blue)"/><rect x="33.3" width="33.3" height="100" fill="%23ffffff"/><rect x="66.6" width="33.4" height="100" fill="url(%23red)"/></g><circle cx="50" cy="50" r="48" fill="none" stroke="%23ffffff" stroke-width="2"/></svg>',
  eng: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="circleView"><circle cx="50" cy="50" r="48"/></clipPath><linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="%23cf142b"/><stop offset="100%" stop-color="%239c081a"/></linearGradient></defs><g clip-path="url(%23circleView)"><rect width="100" height="100" fill="%23ffffff"/><rect x="42" width="16" height="100" fill="url(%23red)"/><rect y="42" width="100" height="16" fill="url(%23red)"/></g><circle cx="50" cy="50" r="48" fill="none" stroke="%23ffffff" stroke-width="2"/></svg>'
};

// Seed inicial
function getInitialData(): Database {
  const now = new Date().toISOString();
  
  const teams: Team[] = [
    { id: 't_bra', name: 'Brasil', flag_path: DEFAULT_FLAGS.bra, created_at: now, updated_at: now },
    { id: 't_ger', name: 'Alemanha', flag_path: DEFAULT_FLAGS.ger, created_at: now, updated_at: now },
    { id: 't_arg', name: 'Argentina', flag_path: DEFAULT_FLAGS.arg, created_at: now, updated_at: now },
    { id: 't_esp', name: 'Espanha', flag_path: DEFAULT_FLAGS.esp, created_at: now, updated_at: now },
    { id: 't_fra', name: 'França', flag_path: DEFAULT_FLAGS.fra, created_at: now, updated_at: now },
    { id: 't_eng', name: 'Inglaterra', flag_path: DEFAULT_FLAGS.eng, created_at: now, updated_at: now }
  ];
  const players: Player[] = [];
  const matches: Match[] = [];
  const goals: Goal[] = [];
  const settings: Setting[] = [
    { id: 's_1', key: 'tv_mode', value: 'live' },
    { id: 's_2', key: 'tv_auto_rotate', value: 'false' },
    { id: 's_3', key: 'tv_rotate_interval', value: '15' },
    { id: 's_4', key: 'tournament_name', value: 'Futebol dos Bravos' },
    { id: 's_5', key: 'tv_theme', value: 'neon_cyber' }
  ];
  const cards: MatchCard[] = [];

  return { teams, players, matches, goals, settings, cards };
}

// Auxiliar para salvar apenas no arquivo JSON (como cópia de segurança e compatibilidade)
function saveToJsonOnly(data: Database) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing JSON DB backup', error);
  }
}

// Carregar database
function readDb(): Database {
  if (useSqlite && sqliteDb) {
    try {
      const teams = sqliteDb.prepare('SELECT * FROM teams').all() as Team[];
      
      const players = (sqliteDb.prepare('SELECT * FROM players').all() as any[]).map((p) => ({
        ...p,
        is_goalkeeper: !!p.is_goalkeeper,
        is_starter: !!p.is_starter,
        is_reserve: !!p.is_reserve
      })) as Player[];
      
      const matches = (sqliteDb.prepare('SELECT * FROM matches').all() as any[]).map((m) => ({
        ...m,
        is_current_match: !!m.is_current_match,
        is_next_match: !!m.is_next_match
      })) as Match[];
      
      const goals = sqliteDb.prepare('SELECT * FROM goals').all() as Goal[];
      
      const settings = sqliteDb.prepare('SELECT * FROM settings').all() as Setting[];
      
      const cards = sqliteDb.prepare('SELECT * FROM cards').all() as MatchCard[];
      
      return { teams, players, matches, goals, settings, cards };
    } catch (err) {
      console.error('Error reading from SQLite, falling back to JSON:', err);
    }
  }

  // Backup fallback para arquivo JSON
  if (!fs.existsSync(DB_FILE)) {
    const initial = getInitialData();
    saveToJsonOnly(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const db = JSON.parse(raw);
    return {
      teams: db.teams || [],
      players: db.players || [],
      matches: db.matches || [],
      goals: db.goals || [],
      settings: db.settings || [],
      cards: db.cards || []
    };
  } catch (error) {
    console.error('Error reading DB, resetting to initial', error);
    const initial = getInitialData();
    saveToJsonOnly(initial);
    return initial;
  }
}

function writeDb(data: Database) {
  if (useSqlite && sqliteDb) {
    try {
      const transaction = sqliteDb.transaction(() => {
        // Limpar tabelas existentes
        sqliteDb.prepare('DELETE FROM teams').run();
        sqliteDb.prepare('DELETE FROM players').run();
        sqliteDb.prepare('DELETE FROM matches').run();
        sqliteDb.prepare('DELETE FROM goals').run();
        sqliteDb.prepare('DELETE FROM settings').run();
        sqliteDb.prepare('DELETE FROM cards').run();

        // Inserir Seleções
        const insertTeam = sqliteDb.prepare(`
          INSERT INTO teams (id, name, flag_path, created_at, updated_at)
          VALUES (@id, @name, @flag_path, @created_at, @updated_at)
        `);
        for (const team of data.teams) {
          insertTeam.run(team);
        }

        // Inserir Atletas
        const insertPlayer = sqliteDb.prepare(`
          INSERT INTO players (id, team_id, name, position, is_goalkeeper, is_starter, is_reserve, created_at, updated_at)
          VALUES (@id, @team_id, @name, @position, @is_goalkeeper, @is_starter, @is_reserve, @created_at, @updated_at)
        `);
        for (const player of data.players) {
          insertPlayer.run({
            ...player,
            is_goalkeeper: player.is_goalkeeper ? 1 : 0,
            is_starter: player.is_starter ? 1 : 0,
            is_reserve: player.is_reserve ? 1 : 0
          });
        }

        // Inserir Partidas
        const insertMatch = sqliteDb.prepare(`
          INSERT INTO matches (id, home_team_id, away_team_id, home_score, away_score, match_date, status, is_current_match, is_next_match, created_at, updated_at)
          VALUES (@id, @home_team_id, @away_team_id, @home_score, @away_score, @match_date, @status, @is_current_match, @is_next_match, @created_at, @updated_at)
        `);
        for (const match of data.matches) {
          insertMatch.run({
            ...match,
            is_current_match: match.is_current_match ? 1 : 0,
            is_next_match: match.is_next_match ? 1 : 0
          });
        }

        // Inserir Gols
        const insertGoal = sqliteDb.prepare(`
          INSERT INTO goals (id, match_id, team_id, player_id, minute, created_at)
          VALUES (@id, @match_id, @team_id, @player_id, @minute, @created_at)
        `);
        for (const goal of data.goals) {
          insertGoal.run(goal);
        }

        // Inserir Configurações
        const insertSetting = sqliteDb.prepare(`
          INSERT INTO settings (id, key, value)
          VALUES (@id, @key, @value)
        `);
        for (const setting of data.settings) {
          insertSetting.run(setting);
        }

        // Inserir Cartões
        const insertCard = sqliteDb.prepare(`
          INSERT INTO cards (id, match_id, team_id, player_id, type, minute, created_at)
          VALUES (@id, @match_id, @team_id, @player_id, @type, @minute, @created_at)
        `);
        for (const card of data.cards || []) {
          insertCard.run(card);
        }
      });

      // Executar transação de gravação síncrona de forma extremamente veloz
      transaction();
      
      // Sincronizar backup em JSON para facilidade de exportação e compatibilidade
      saveToJsonOnly(data);
      return;
    } catch (err) {
      console.error('Error writing to SQLite, falling back to JSON:', err);
    }
  }

  // Fallback para gravação apenas em JSON
  saveToJsonOnly(data);
}

// Inicializar e migrar os dados do banco se necessário
function initializeDatabase() {
  if (useSqlite && sqliteDb) {
    try {
      const teamCount = sqliteDb.prepare('SELECT count(*) as count FROM teams').get().count;
      if (teamCount === 0) {
        console.log('SQLite database is empty. Migrating from JSON file or seeding standard data...');
        let initialData: Database;
        if (fs.existsSync(DB_FILE)) {
          try {
            const raw = fs.readFileSync(DB_FILE, 'utf-8');
            initialData = JSON.parse(raw);
            console.log('Migrating existing data from JSON to SQLite...');
          } catch (err) {
            console.error('Error reading JSON file for migration, using default seed:', err);
            initialData = getInitialData();
          }
        } else {
          initialData = getInitialData();
        }
        // Gravar dados iniciais migrados no SQLite
        writeDb(initialData);
        console.log('Database successfully seeded/migrated to SQLite!');
      }
    } catch (err) {
      console.error('Error initializing/migrating database to SQLite:', err);
    }
  }
}

// Executar a inicialização imediatamente
initializeDatabase();

// SSE Clients para sincronização em tempo real
let sseClients: any[] = [];

function broadcast(type: string, data: any) {
  const payload = JSON.stringify({ type, data });
  sseClients.forEach((client) => {
    client.write(`data: ${payload}\n\n`);
  });
}

// --- Rota de SSE (Server-Sent Events) ---
app.get('/api/tv/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no' // Impede buffer do nginx
  });

  // Keep-alive a cada 20s
  const keepAlive = setInterval(() => {
    res.write(': keepAlive\n\n');
  }, 20000);

  // Enviar estado atual
  const db = readDb();
  res.write(`data: ${JSON.stringify({ type: 'init', data: db })}\n\n`);

  sseClients.push(res);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients = sseClients.filter((client) => client !== res);
  });
});

// Emissor de eventos geral
app.post('/api/tv/emit', (req, res) => {
  const { type, data } = req.body;
  broadcast(type, data);
  res.json({ success: true });
});

// --- API: TEAMS (Seleções) ---
app.get('/api/teams', (req, res) => {
  const db = readDb();
  res.json(db.teams);
});

app.post('/api/teams', (req, res) => {
  const db = readDb();
  const newTeam: Team = {
    id: 't_' + Math.random().toString(36).substr(2, 9),
    name: req.body.name,
    flag_path: req.body.flag_path || DEFAULT_FLAGS.fra,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  // Validar elenco enviado se houver
  const players: Player[] = req.body.players || [];
  
  db.teams.push(newTeam);

  // Adicionar jogadores se fornecidos
  players.forEach((p) => {
    db.players.push({
      ...p,
      id: p.id || 'p_' + Math.random().toString(36).substr(2, 9),
      team_id: newTeam.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  });

  writeDb(db);
  broadcast('team_created', { team: newTeam, players: db.players.filter(x => x.team_id === newTeam.id) });
  res.status(201).json(newTeam);
});

app.put('/api/teams/:id', (req, res) => {
  const db = readDb();
  const index = db.teams.findIndex((t) => t.id === req.params.id);
  
  if (index === -1) {
    res.status(404).json({ error: 'Team not found' });
    return;
  }

  const updatedTeam = {
    ...db.teams[index],
    name: req.body.name,
    flag_path: req.body.flag_path,
    updated_at: new Date().toISOString()
  };

  db.teams[index] = updatedTeam;

  // Atualizar lista de jogadores
  if (req.body.players) {
    // Remover jogadores antigos desta seleção
    db.players = db.players.filter((p) => p.team_id !== req.params.id);
    
    // Inserir os novos / atualizados
    req.body.players.forEach((p: Player) => {
      db.players.push({
        ...p,
        id: p.id || 'p_' + Math.random().toString(36).substr(2, 9),
        team_id: updatedTeam.id,
        created_at: p.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    });
  }

  writeDb(db);
  broadcast('team_updated', { team: updatedTeam, players: db.players.filter(x => x.team_id === updatedTeam.id) });
  res.json(updatedTeam);
});

app.delete('/api/teams/:id', (req, res) => {
  const db = readDb();
  
  // Verificar se possui jogos vinculados
  const hasMatches = db.matches.some((m) => m.home_team_id === req.params.id || m.away_team_id === req.params.id);
  if (hasMatches && req.query.confirm !== 'true') {
    res.status(400).json({ 
      error: 'Esta seleção possui jogos registrados. Excluí-la irá remover também seus jogos e gols. Deseja prosseguir com a exclusão?' 
    });
    return;
  }

  // Se confirmado ou sem jogos, remove
  db.teams = db.teams.filter((t) => t.id !== req.params.id);
  db.players = db.players.filter((p) => p.team_id !== req.params.id);
  
  // Remover jogos e gols associados se confirmado
  const deletedMatchIds = db.matches
    .filter((m) => m.home_team_id === req.params.id || m.away_team_id === req.params.id)
    .map((m) => m.id);
  
  db.matches = db.matches.filter((m) => !deletedMatchIds.includes(m.id));
  db.goals = db.goals.filter((g) => !deletedMatchIds.includes(g.match_id));

  writeDb(db);
  broadcast('team_updated', { id: req.params.id });
  res.json({ success: true });
});

// --- API: PLAYERS (Jogadores) ---
app.get('/api/players', (req, res) => {
  const db = readDb();
  res.json(db.players);
});

app.post('/api/players', (req, res) => {
  const db = readDb();
  const newPlayer: Player = {
    id: 'p_' + Math.random().toString(36).substr(2, 9),
    team_id: req.body.team_id,
    name: req.body.name,
    position: req.body.position || 'Linha',
    is_goalkeeper: !!req.body.is_goalkeeper,
    is_starter: !!req.body.is_starter,
    is_reserve: !!req.body.is_reserve,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  db.players.push(newPlayer);
  writeDb(db);
  broadcast('player_updated', newPlayer);
  res.status(201).json(newPlayer);
});

app.put('/api/players/:id', (req, res) => {
  const db = readDb();
  const index = db.players.findIndex((p) => p.id === req.params.id);
  
  if (index === -1) {
    res.status(440).json({ error: 'Player not found' });
    return;
  }

  const updatedPlayer = {
    ...db.players[index],
    name: req.body.name,
    position: req.body.position,
    is_goalkeeper: !!req.body.is_goalkeeper,
    is_starter: !!req.body.is_starter,
    is_reserve: !!req.body.is_reserve,
    updated_at: new Date().toISOString()
  };

  db.players[index] = updatedPlayer;
  writeDb(db);
  broadcast('player_updated', updatedPlayer);
  res.json(updatedPlayer);
});

app.delete('/api/players/:id', (req, res) => {
  const db = readDb();
  db.players = db.players.filter((p) => p.id !== req.params.id);
  writeDb(db);
  broadcast('player_updated', { id: req.params.id });
  res.json({ success: true });
});

// --- API: MATCHES (Jogos) ---
app.get('/api/matches', (req, res) => {
  const db = readDb();
  res.json(db.matches);
});

app.post('/api/matches', (req, res) => {
  const db = readDb();
  
  if (req.body.home_team_id === req.body.away_team_id) {
    res.status(400).json({ error: 'Uma seleção não pode jogar contra si mesma!' });
    return;
  }

  const newMatch: Match = {
    id: 'm_' + Math.random().toString(36).substr(2, 9),
    home_team_id: req.body.home_team_id,
    away_team_id: req.body.away_team_id,
    home_score: Number(req.body.home_score || 0),
    away_score: Number(req.body.away_score || 0),
    match_date: req.body.match_date || new Date().toISOString(),
    status: req.body.status || 'scheduled',
    is_current_match: !!req.body.is_current_match,
    is_next_match: !!req.body.is_next_match,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  // Se for jogo atual/ao vivo, desmarcar outros jogos atuais para evitar duplicidade
  if (newMatch.is_current_match || newMatch.status === 'live') {
    db.matches.forEach((m) => {
      m.is_current_match = false;
      if (m.status === 'live') {
        m.status = 'scheduled';
      }
    });
  }

  // Se for o próximo jogo, desmarcar outros próximos jogos
  if (newMatch.is_next_match) {
    db.matches.forEach((m) => {
      if (m.is_next_match) m.is_next_match = false;
    });
  }

  db.matches.push(newMatch);
  writeDb(db);
  broadcast('match_created', newMatch);
  res.status(201).json(newMatch);
});

app.put('/api/matches/:id', (req, res) => {
  const db = readDb();
  const index = db.matches.findIndex((m) => m.id === req.params.id);

  if (index === -1) {
    res.status(440).json({ error: 'Match not found' });
    return;
  }

  const oldMatch = db.matches[index];

  const updatedMatch: Match = {
    ...oldMatch,
    home_team_id: req.body.home_team_id,
    away_team_id: req.body.away_team_id,
    home_score: Number(req.body.home_score),
    away_score: Number(req.body.away_score),
    match_date: req.body.match_date,
    status: req.body.status,
    is_current_match: !!req.body.is_current_match,
    is_next_match: !!req.body.is_next_match,
    updated_at: new Date().toISOString()
  };

  // Evitar duplicidade de Jogo Atual / Ao Vivo
  if (updatedMatch.is_current_match || updatedMatch.status === 'live') {
    db.matches.forEach((m) => {
      if (m.id !== req.params.id) {
        m.is_current_match = false;
        if (m.status === 'live') {
          m.status = 'scheduled';
        }
      }
    });
  }

  // Evitar duplicidade de Próximo Jogo
  if (updatedMatch.is_next_match) {
    db.matches.forEach((m) => {
      if (m.id !== req.params.id) {
        m.is_next_match = false;
      }
    });
  }

  db.matches[index] = updatedMatch;
  writeDb(db);
  broadcast('match_updated', updatedMatch);
  res.json(updatedMatch);
});

app.delete('/api/matches/:id', (req, res) => {
  const db = readDb();
  db.matches = db.matches.filter((m) => m.id !== req.params.id);
  db.goals = db.goals.filter((g) => g.match_id !== req.params.id);
  writeDb(db);
  broadcast('match_updated', { id: req.params.id });
  res.json({ success: true });
});

// --- API: GOALS (Gols) ---
app.get('/api/goals', (req, res) => {
  const db = readDb();
  res.json(db.goals);
});

app.post('/api/goals', (req, res) => {
  const db = readDb();
  const newGoal: Goal = {
    id: 'g_' + Math.random().toString(36).substr(2, 9),
    match_id: req.body.match_id,
    team_id: req.body.team_id,
    player_id: req.body.player_id,
    minute: req.body.minute ? Number(req.body.minute) : undefined,
    created_at: new Date().toISOString()
  };

  db.goals.push(newGoal);

  // Incrementar placar do jogo automaticamente condizente com os gols
  const matchIndex = db.matches.findIndex((m) => m.id === newGoal.match_id);
  if (matchIndex !== -1) {
    const match = db.matches[matchIndex];
    if (match.home_team_id === newGoal.team_id) {
      match.home_score += 1;
    } else if (match.away_team_id === newGoal.team_id) {
      match.away_score += 1;
    }
    match.updated_at = new Date().toISOString();
  }

  writeDb(db);
  broadcast('goal_created', { goal: newGoal, matches: db.matches });
  res.status(201).json(newGoal);
});

app.delete('/api/goals/:id', (req, res) => {
  const db = readDb();
  const goalIndex = db.goals.findIndex((g) => g.id === req.params.id);
  
  if (goalIndex === -1) {
    res.status(404).json({ error: 'Goal not found' });
    return;
  }

  const goal = db.goals[goalIndex];
  db.goals.splice(goalIndex, 1);

  // Decrementar placar do jogo automaticamente se o gol foi excluído
  const matchIndex = db.matches.findIndex((m) => m.id === goal.match_id);
  if (matchIndex !== -1) {
    const match = db.matches[matchIndex];
    if (match.home_team_id === goal.team_id && match.home_score > 0) {
      match.home_score -= 1;
    } else if (match.away_team_id === goal.team_id && match.away_score > 0) {
      match.away_score -= 1;
    }
    match.updated_at = new Date().toISOString();
  }

  writeDb(db);
  broadcast('goal_deleted', { id: req.params.id, matches: db.matches });
  res.json({ success: true });
});

// --- API: CARDS (Cartões) ---
app.get('/api/cards', (req, res) => {
  const db = readDb();
  res.json(db.cards || []);
});

app.post('/api/cards', (req, res) => {
  const db = readDb();
  const newCard: MatchCard = {
    id: 'c_' + Math.random().toString(36).substr(2, 9),
    match_id: req.body.match_id,
    team_id: req.body.team_id,
    player_id: req.body.player_id,
    type: req.body.type, // 'yellow' | 'red'
    minute: req.body.minute ? Number(req.body.minute) : undefined,
    created_at: new Date().toISOString()
  };

  if (!db.cards) db.cards = [];
  db.cards.push(newCard);

  writeDb(db);
  broadcast('card_created', { card: newCard, cards: db.cards });
  res.status(201).json(newCard);
});

app.delete('/api/cards/:id', (req, res) => {
  const db = readDb();
  if (!db.cards) db.cards = [];
  const cardIndex = db.cards.findIndex((c) => c.id === req.params.id);
  
  if (cardIndex === -1) {
    res.status(404).json({ error: 'Card not found' });
    return;
  }

  db.cards.splice(cardIndex, 1);
  writeDb(db);
  broadcast('card_deleted', { id: req.params.id, cards: db.cards });
  res.json({ success: true });
});

// --- API: SETTINGS (Configurações e Backup) ---
app.get('/api/settings', (req, res) => {
  const db = readDb();
  res.json(db.settings);
});

app.post('/api/settings', (req, res) => {
  const db = readDb();
  const updates: Array<{ key: string; value: string }> = req.body.settings;

  if (updates && Array.isArray(updates)) {
    updates.forEach((update) => {
      const index = db.settings.findIndex((s) => s.key === update.key);
      if (index !== -1) {
        db.settings[index].value = update.value;
      } else {
        db.settings.push({
          id: 's_' + Math.random().toString(36).substr(2, 9),
          key: update.key,
          value: update.value
        });
      }
    });
  }

  writeDb(db);
  broadcast('tv_mode_changed', db.settings);
  res.json({ success: true, settings: db.settings });
});

// Função para realizar backup automático do banco antes de resets ou importações (Pilar 3)
function performAutoBackup() {
  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const timeStr = `${hours}${minutes}${seconds}`;

    // Backup do arquivo SQLite
    if (useSqlite && fs.existsSync(SQLITE_DB_FILE)) {
      const backupName = `futebol_dos_bravos_backup_${dateStr}_${timeStr}.db`;
      const backupPath = path.join(DATA_DIR, backupName);
      fs.copyFileSync(SQLITE_DB_FILE, backupPath);
      console.log(`Auto-backup SQLite criado: ${backupPath}`);
    }

    // Backup do arquivo JSON
    if (fs.existsSync(DB_FILE)) {
      const backupName = `db_backup_${dateStr}_${timeStr}.json`;
      const backupPath = path.join(DATA_DIR, backupName);
      fs.copyFileSync(DB_FILE, backupPath);
      console.log(`Auto-backup JSON criado: ${backupPath}`);
    }
  } catch (err) {
    console.error('Falha ao realizar auto-backup de segurança:', err);
  }
}

// Backup: EXPORTAR (GET)
app.get('/api/backup/export', (req, res) => {
  const db = readDb();
  res.setHeader('Content-disposition', 'attachment; filename=futebol_dos_bravos_backup.json');
  res.setHeader('Content-type', 'application/json');
  res.send(JSON.stringify(db, null, 2));
});

// Backup: IMPORTAR (POST)
app.post('/api/backup/import', (req, res) => {
  // Realiza backup automático de segurança antes de qualquer modificação destrutiva
  performAutoBackup();

  try {
    const importedData = req.body;
    
    // Validação básica para evitar quebrar o sistema
    if (!importedData.teams || !importedData.players || !importedData.matches || !importedData.goals) {
      res.status(400).json({ error: 'Arquivo de backup inválido. Ele precisa conter as tabelas básicas do Futebol dos Bravos.' });
      return;
    }

    writeDb({
      teams: importedData.teams || [],
      players: importedData.players || [],
      matches: importedData.matches || [],
      goals: importedData.goals || [],
      settings: importedData.settings || [],
      cards: importedData.cards || []
    });

    broadcast('init', readDb());
    res.json({ success: true, message: 'Backup importado com sucesso!' });
  } catch (err: any) {
    res.status(500).json({ error: 'Falha ao analisar o backup: ' + err.message });
  }
});

// --- Vite & Production Mounting ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = __dirname;
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Futebol dos Bravos backend active on http://0.0.0.0:${PORT}`);
    
    // Automatically open browser in production or when packaged
    if (process.env.NODE_ENV === 'production' || process.env.OPEN_BROWSER === 'true') {
      const url = `http://localhost:${PORT}`;
      console.log(`Opening ${url} in your default browser...`);
      const startCmd = process.platform === 'darwin' ? `open "${url}"` :
                       process.platform === 'win32' ? `start "" "${url}"` :
                       `xdg-open "${url}"`;
      exec(startCmd, (err) => {
        if (err) console.error('Failed to open browser:', err);
      });
    }
  });
}

startServer();
