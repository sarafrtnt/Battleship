// DAO per partite e tornei.
// Questo modulo collega le route Express, le regole di gioco e SQLite.
// Nel database persistono solo dati che devono sopravvivere: utenti,
// template dei tornei e risultati finali delle partite torneo completate.
// Le partite in corso e i loro tiri sono invece stato temporaneo server-side.
import db from './db.js';
import { getDifficultyConfig } from './game-config.js';
import {
  areAllShipsSunk,
  evaluateShot,
  generateShips,
  getShipsPublicInfo,
  isInsideGrid,
} from './game-logic.js';

// Stato temporaneo delle partite attive.
// La chiave della Map e' l'id numerico restituito al client.
// Importante: questo id identifica una partita in memoria, non una riga della tabella games.
// Se il server viene riavviato, le partite non concluse spariscono: e' coerente con la scelta
// di salvare nel DB solo template torneo e risultati finali, non lo stato temporaneo.
const activeGames = new Map();
let nextActiveGameId = 1;

// Converte una partita privata del server nell'oggetto pubblico inviato al client.
// Finche' la partita e' in corso, il client riceve solo informazioni non sensibili:
// dimensione griglia, siluri, stato, tiri effettuati e dimensione delle navi.
// Le coordinate reali delle navi vengono aggiunte solo a partita conclusa.
function toPublicGame(game) {
  const publicGame = {
    id: game.id,
    mode: game.mode,
    difficulty: game.difficulty,
    gridSize: game.gridSize,
    torpedoesLeft: game.torpedoesLeft,
    status: game.status,
    result: game.result,
    ships: getShipsPublicInfo(game.ships),
    shots: game.shots,
  };

  // Requisito anti-cheating: le posizioni delle navi sono inviate al client
  // solo quando la partita e' terminata.
  if (game.status === 'completed') {
    publicGame.shipsPositions = game.ships;
  }

  return publicGame;
}

// Crea l'oggetto interno di una partita attiva e lo registra nella Map activeGames.
// La funzione e' usata sia per la modalita' casual sia per la modalita' torneo.
function createActiveGame({
  mode,
  userId,
  tournamentId,
  difficulty,
  gridSize,
  ships,
  torpedoes,
}) {
  const game = {
    id: nextActiveGameId,
    mode: mode,
    userId: userId,
    tournamentId: tournamentId,
    difficulty: difficulty,
    gridSize: gridSize,
    ships: ships,
    torpedoesLeft: torpedoes,
    status: 'ongoing',
    result: null,
    shots: [],
    startedAt: new Date().toISOString(),
    endedAt: null,
  };

  nextActiveGameId += 1;
  activeGames.set(game.id, game);

  return game;
}

// Cerca una partita torneo gia' attiva per la coppia utente-torneo.
// Serve per evitare che lo stesso utente crei piu' tentativi paralleli sullo stesso torneo.
// Se l'utente rientra prima di terminare, riprende la stessa partita con gli stessi tiri.
function findActiveTournamentGame(userId, tournamentId) {
  for (const game of activeGames.values()) {
    if (
      game.mode === 'tournament' &&
      game.userId === userId &&
      game.tournamentId === tournamentId &&
      game.status === 'ongoing'
    ) {
      return game;
    }
  }

  return false;
}

// Crea una partita casual anonima.
// Non viene inserita nessuna riga in SQLite: la traccia richiede che la casual
// sia una partita singola per utente anonimo e che nessun risultato venga salvato.
export function createCasualGame(difficulty) {
  const config = getDifficultyConfig(difficulty);
  const ships = generateShips(config);

  const game = createActiveGame({
    mode: 'casual',
    userId: null,
    tournamentId: null,
    difficulty: difficulty,
    gridSize: config.gridSize,
    ships: ships,
    torpedoes: config.torpedoes,
  });

  return Promise.resolve(toPublicGame(game));
}

// Recupera una partita attiva dalla memoria.
// Non interroga la tabella games, perche' games contiene solo risultati finali torneo.
function getActiveGameById(gameId) {
  return activeGames.get(gameId) || false;
}

// Verifica se un utente ha gia' completato una partita per un certo torneo.
// Questo impedisce replay dello stesso torneo dopo che l'utente ha visto le navi finali.
function hasCompletedTournamentGame(userId, tournamentId) {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT id
      FROM games
      WHERE user_id = ?
      AND tournament_id = ?
      AND mode = 'tournament'
      AND status = 'completed'
      LIMIT 1
    `;

    db.get(sql, [userId, tournamentId], (err, row) => {
      if (err) {
        reject(err);
      } else {
        resolve(row !== undefined);
      }
    });
  });
}

// Salva nel database il risultato finale di una partita torneo completata.
// E' l'unico momento in cui una partita torneo diventa persistente.
function insertCompletedTournamentGame(game) {
  return new Promise((resolve, reject) => {
    const sql = `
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
    `;

    db.run(
      sql,
      [
        game.userId,
        game.tournamentId,
        'tournament',
        game.difficulty,
        game.gridSize,
        JSON.stringify(game.ships),
        game.torpedoesLeft,
        'completed',
        game.result,
        game.startedAt,
        game.endedAt,
      ],
      (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

// Operazione centrale del gioco.
// Controlla che la partita esista, verifica autorizzazioni e stato,
// valuta il tiro tramite game-logic.js, aggiorna activeGames e, solo se
// una partita torneo termina, salva il risultato finale nel DB.
export function fireShot(gameId, row, col, user) {
  return new Promise((resolve, reject) => {
    const game = getActiveGameById(gameId);

    if (!game) {
      reject({ status: 404, message: 'Game not found' });
      return;
    }

    // Una partita casual e' riservata agli utenti anonimi.
    if (game.mode === 'casual' && user) {
      reject({
        status: 403,
        message: 'Authenticated users cannot play casual games',
      });
      return;
    }

    // Una partita torneo richiede autenticazione e appartenenza all'utente corretto.
    if (game.mode === 'tournament') {
      if (!user) {
        reject({ status: 401, message: 'Not authenticated' });
        return;
      }

      if (game.userId !== user.id) {
        reject({ status: 403, message: 'Not authorized for this game' });
        return;
      }
    }

    if (game.status !== 'ongoing') {
      reject({ status: 400, message: 'Game already completed' });
      return;
    }

    // La route valida gia' che row e col siano interi non negativi.
    // Qui si controlla la regola applicativa: la cella deve stare dentro la griglia corrente.
    if (!isInsideGrid(row, col, game.gridSize)) {
      reject({ status: 400, message: 'Invalid cell' });
      return;
    }

    const shotEvaluation = evaluateShot(game.ships, game.shots, row, col);

    const newShot = {
      row: row,
      col: col,
      result: shotEvaluation.result,
      shipId: shotEvaluation.shipId,
    };

    game.shots = [
      ...game.shots,
      newShot,
    ];

    // Requisito della traccia: solo il risultato acqua consuma un siluro.
    // Colpito e affondato non modificano il numero di siluri rimasti.
    if (shotEvaluation.result === 'water') {
      game.torpedoesLeft -= 1;
    }

    // Fine partita: vittoria se tutte le navi sono affondate, sconfitta se finiscono i siluri.
    if (areAllShipsSunk(game.ships, game.shots)) {
      game.status = 'completed';
      game.result = 'won';
      game.endedAt = new Date().toISOString();
    } else if (game.torpedoesLeft === 0) {
      game.status = 'completed';
      game.result = 'lost';
      game.endedAt = new Date().toISOString();
    }

    const responseGame = toPublicGame(game);

    // Se la partita non e' terminata, si restituisce semplicemente lo stato pubblico aggiornato.
    if (game.status !== 'completed') {
      resolve(responseGame);
      return;
    }

    // La risposta pubblica e' preparata prima di cancellare lo stato dalla memoria,
    // cosi' React puo' mostrare la griglia finale con shipsPositions.
    if (game.mode === 'casual') {
      activeGames.delete(game.id);
      resolve(responseGame);
      return;
    }

    // Per il torneo, invece, il risultato finale deve contribuire alle statistiche:
    // quindi viene inserito nella tabella games prima di rimuovere la partita attiva.
    insertCompletedTournamentGame(game)
      .then(() => {
        activeGames.delete(game.id);
        resolve(responseGame);
      })
      .catch((err) => reject(err));
  });
}

// Genera un codice testuale breve per condividere un torneo.
// Sono escluse alcune lettere ambigue per ridurre errori di lettura/copia.
function createTournamentCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';

  for (let i = 0; i < 6; i += 1) {
    const index = Math.floor(Math.random() * chars.length);
    code += chars[index];
  }

  return code;
}

// Crea un nuovo torneo per un utente autenticato.
// Il template del torneo viene salvato in SQLite, mentre la partita del creatore
// viene creata subito in memoria, come richiesto dalla modalita' torneo.
export function createTournament(userId, difficulty) {
  return new Promise((resolve, reject) => {
    const config = getDifficultyConfig(difficulty);
    const ships = generateShips(config);
    const now = new Date().toISOString();
    const code = createTournamentCode();

    const sql = `
      INSERT INTO tournaments (
        code,
        creator_id,
        difficulty,
        grid_size,
        ships_json,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.run(
      sql,
      [
        code,
        userId,
        difficulty,
        config.gridSize,
        JSON.stringify(ships),
        now,
      ],
      function (err) {
        if (err) {
          reject(err);
        } else {
          const game = createActiveGame({
            mode: 'tournament',
            userId: userId,
            tournamentId: this.lastID,
            difficulty: difficulty,
            gridSize: config.gridSize,
            ships: ships,
            torpedoes: config.torpedoes,
          });

          resolve({
            code: code,
            game: toPublicGame(game),
          });
        }
      }
    );
  });
}

// Entra in un torneo esistente tramite codice.
// L'utente riceve una partita personale sulla stessa configurazione di navi del torneo.
export function joinTournament(userId, code) {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT *
      FROM tournaments
      WHERE code = ?
    `;

    db.get(sql, [code], async (err, tournament) => {
      if (err) {
        reject(err);
      } else if (tournament === undefined) {
        reject({ status: 404, message: 'Tournament not found' });
      } else {
        try {
          const alreadyCompleted = await hasCompletedTournamentGame(
            userId,
            tournament.id
          );

          if (alreadyCompleted) {
            reject({ status: 409, message: 'User already played this tournament' });
            return;
          }

          const activeGame = findActiveTournamentGame(userId, tournament.id);

          if (activeGame) {
            resolve({
              code: tournament.code,
              game: toPublicGame(activeGame),
            });
            return;
          }

          const config = getDifficultyConfig(tournament.difficulty);
          const ships = JSON.parse(tournament.ships_json);

          const game = createActiveGame({
            mode: 'tournament',
            userId: userId,
            tournamentId: tournament.id,
            difficulty: tournament.difficulty,
            gridSize: tournament.grid_size,
            ships: ships,
            torpedoes: config.torpedoes,
          });

          resolve({
            code: tournament.code,
            game: toPublicGame(game),
          });
        } catch (innerErr) {
          reject(innerErr);
        }
      }
    });
  });
}
