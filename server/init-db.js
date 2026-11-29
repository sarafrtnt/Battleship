
// Script di inizializzazione del database.
// Si esegue manualmente con: node init-db.js
//
// Scopo del file:
// - eliminare e ricreare le tabelle persistenti del progetto;
// - inserire 3 utenti registrati;
// - inserire alcuni template di torneo;
// - inserire risultati torneo gia' completati per mostrare statistiche iniziali.
//
// Nota architetturale importante:
// le partite in corso e i tiri NON sono salvati nel DB. Sono stato temporaneo
// gestito in memoria server da activeGames in game-dao.js. Per questo non esiste
// una tabella shots nella versione finale del progetto.
import sqlite3 from 'sqlite3';
import crypto from 'crypto';

import { getDifficultyConfig } from './game-config.js';
import { generateShips } from './game-logic.js';

// Apre/crea il file SQLite del progetto.
// Il file viene creato nella cartella server, perche' lo script viene eseguito da li'.
const db = new sqlite3.Database('battleship.sqlite', (err) => {
  if (err) {
    throw err;
  }
});

// Crea salt e hash della password.
// Nel DB non salvo mai la password in chiaro: salvo solo salt e hash.
function createPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 16).toString('hex');

  return { salt, hash };
}

// Utenti dimostrativi per l'ambiente di sviluppo.
// Il database iniziale contiene esattamente 3 utenti registrati.
const users = [
  {
    username: 'player1@example.com',
    name: 'Player One',
    password: 'password',
  },
  {
    username: 'player2@example.com',
    name: 'Player Two',
    password: 'password',
  },
  {
    username: 'player3@example.com',
    name: 'Player Three',
    password: 'password',
  },
];

// Timestamp fisso per rendere il seed iniziale ripetibile.
const now = '2026-07-01T10:00:00.000Z';

// Template di tornei iniziali.
// Un template contiene codice, creatore, difficolta', dimensione griglia e navi.
// Gli utenti autenticati possono entrare in un torneo tramite codice.
const sampleTemplates = [
  {
    id: 1,
    code: 'SEED01',
    creatorId: 1,
    difficulty: 'easy',
  },
  {
    id: 2,
    code: 'SEED02',
    creatorId: 1,
    difficulty: 'medium',
  },
  {
    id: 3,
    code: 'SEED03',
    creatorId: 2,
    difficulty: 'hard',
  },
];

// Risultati conclusi usati solo per popolare le statistiche iniziali.
// Player One e Player Two hanno partite vinte e perse;
// Player Three non ha ancora risultati.
const sampleResults = [
  { userId: 1, tournamentId: 1, difficulty: 'easy', result: 'won', torpedoesLeft: 6 },
  { userId: 1, tournamentId: 2, difficulty: 'medium', result: 'lost', torpedoesLeft: 0 },
  { userId: 2, tournamentId: 1, difficulty: 'easy', result: 'lost', torpedoesLeft: 0 },
  { userId: 2, tournamentId: 3, difficulty: 'hard', result: 'won', torpedoesLeft: 10 },
];

// Mappa temporanea usata solo durante l'inizializzazione.
// Associa ogni template alle navi generate e alla dimensione della griglia.
const shipsByTemplate = new Map();

// Genera le navi dei tornei seed usando la stessa logica del gioco reale.
// Cosi' anche i dati iniziali rispettano i vincoli: dimensioni, orientamento
// orizzontale/verticale e non adiacenza tra navi.
for (const template of sampleTemplates) {
  const config = getDifficultyConfig(template.difficulty);
  shipsByTemplate.set(template.id, {
    ships: generateShips(config),
    gridSize: config.gridSize,
  });
}

// serialize garantisce che le operazioni SQLite siano eseguite nell'ordine scritto.
db.serialize(() => {
  // Disattivo temporaneamente le foreign key per poter eliminare le tabelle
  // anche quando esistono relazioni tra loro.
  db.run('PRAGMA foreign_keys = OFF');

  // Pulizia legacy: in versioni precedenti i tiri erano salvati nel DB.
  // Nella versione finale i tiri sono stato temporaneo in memoria server.
  // DROP TABLE IF EXISTS non crea la tabella: la elimina solo se esiste.
  db.run('DROP TABLE IF EXISTS shots');
  db.run('DROP TABLE IF EXISTS games');
  db.run('DROP TABLE IF EXISTS tournaments');
  db.run('DROP TABLE IF EXISTS users');

  // Riattivo i controlli sulle foreign key prima di ricreare le tabelle.
  db.run('PRAGMA foreign_keys = ON');

  // Tabella utenti registrati.
  // Contiene credenziali hashate e dati minimi dell'utente.
  db.run(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      hash TEXT NOT NULL,
      salt TEXT NOT NULL
    )
  `);

  // Tabella dei template torneo.
  // ships_json contiene la disposizione nascosta delle navi del torneo.
  // Questo dato resta server-side e non viene mandato al client prima della fine.
  db.run(`
    CREATE TABLE tournaments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      creator_id INTEGER NOT NULL,
      difficulty TEXT NOT NULL,
      grid_size INTEGER NOT NULL,
      ships_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (creator_id) REFERENCES users(id)
    )
  `);

  // Tabella dei risultati finali delle partite torneo completate.
  // Non contiene partite casual e non contiene partite torneo in corso.
  // Le statistiche pubbliche sono calcolate a partire da questa tabella.
  db.run(`
    CREATE TABLE games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      tournament_id INTEGER,
      mode TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      grid_size INTEGER NOT NULL,
      ships_json TEXT NOT NULL,
      torpedoes_left INTEGER NOT NULL,
      status TEXT NOT NULL,
      result TEXT,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (tournament_id) REFERENCES tournaments(id)
    )
  `);

  // Prepared statement per inserire gli utenti.
  // Lo preparo una volta e lo riuso per tutti gli utenti seed.
  const insertUser = db.prepare(`
    INSERT INTO users (username, name, hash, salt)
    VALUES (?, ?, ?, ?)
  `);

  for (const user of users) {
    const passwordData = createPassword(user.password);
    insertUser.run(
      user.username,
      user.name,
      passwordData.hash,
      passwordData.salt
    );
  }

  insertUser.finalize();

  // Prepared statement per inserire i template dei tornei iniziali.
  const insertTournament = db.prepare(`
    INSERT INTO tournaments (
      id,
      code,
      creator_id,
      difficulty,
      grid_size,
      ships_json,
      created_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const template of sampleTemplates) {
    const generated = shipsByTemplate.get(template.id);
    insertTournament.run(
      template.id,
      template.code,
      template.creatorId,
      template.difficulty,
      generated.gridSize,
      JSON.stringify(generated.ships),
      now
    );
  }

  insertTournament.finalize();

  // Prepared statement per inserire risultati torneo gia' completati.
  const insertGame = db.prepare(`
    INSERT INTO games (
      user_id,
      tournament_id,
      mode,
      difficulty,
      grid_size,
      ships_json,
      torpedoes_left,
      status,
      result,
      started_at,
      ended_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let i = 0; i < sampleResults.length; i += 1) {
    const result = sampleResults[i];
    const template = shipsByTemplate.get(result.tournamentId);

    insertGame.run(
      result.userId,
      result.tournamentId,
      'tournament',
      result.difficulty,
      template.gridSize,
      JSON.stringify(template.ships),
      result.torpedoesLeft,
      'completed',
      result.result,
      `2026-07-01T1${i}:00:00.000Z`,
      `2026-07-01T1${i}:15:00.000Z`
    );
  }

  insertGame.finalize();

  console.log('Database initialized.');
});

// Chiude la connessione al DB dopo aver accodato le operazioni precedenti.
db.close();
