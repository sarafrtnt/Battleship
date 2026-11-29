// DAO delle statistiche.
// Questo modulo legge i dati persistenti dal database e costruisce
// la struttura dati usata dalla pagina pubblica delle statistiche.
// Le statistiche NON sono salvate in una tabella separata: vengono calcolate
// a partire dalle partite torneo completate presenti nella tabella games.
import db from './db.js';
import { getDifficulties } from './game-config.js';

// Recupera tutti gli utenti registrati.
// Serve per mostrare nella pagina statistiche anche gli utenti che non hanno
// ancora giocato nessuna partita, come richiesto dal database seed.
function getAllUsers() {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT id, name
      FROM users
      ORDER BY name
    `;

    // db.all restituisce tutte le righe prodotte dalla query.
    // Qui non ci sono parametri, quindi il secondo argomento è l'array vuoto.
    db.all(sql, [], (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
}

// Calcola le statistiche aggregate leggendo solo le partite torneo completate.
// Le casual non devono contare nelle statistiche, quindi vengono escluse con
// mode = 'tournament'. Le partite in corso non sono nel DB nella versione finale,
// ma il filtro status = 'completed' rende comunque la query esplicita e robusta.
function getAggregatedGames() {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT
        user_id,
        difficulty,
        COUNT(*) AS played,
        SUM(CASE WHEN result = 'won' THEN 1 ELSE 0 END) AS won,
        SUM(CASE WHEN result = 'lost' THEN 1 ELSE 0 END) AS lost
      FROM games
      WHERE
        mode = 'tournament'
        AND status = 'completed'
        AND user_id IS NOT NULL
        AND result IN ('won', 'lost')
      GROUP BY user_id, difficulty
    `;

    db.all(sql, [], (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
}

// Funzione esportata usata da index.js per servire GET /api/stats.
// Produce una riga per ogni coppia utente-difficoltà, anche quando non ci sono
// partite giocate: in quel caso i valori numerici sono impostati a zero.
export async function getStats() {
  const users = await getAllUsers();
  const difficulties = getDifficulties();
  const aggregatedGames = await getAggregatedGames();

  // Mappa di appoggio per accedere rapidamente alle statistiche aggregate
  // tramite una chiave composta da user_id e difficulty.
  const statsMap = new Map();

  for (const row of aggregatedGames) {
    const key = `${row.user_id}-${row.difficulty}`;

    statsMap.set(key, {
      played: row.played,
      won: row.won,
      lost: row.lost,
    });
  }

  const stats = [];

  // Costruiamo esplicitamente tutte le combinazioni utente-difficoltà.
  // Questo rende la tabella statistiche completa e leggibile anche per utenti
  // senza partite o per difficoltà mai giocate.
  for (const user of users) {
    for (const difficulty of difficulties) {
      const key = `${user.id}-${difficulty.id}`;
      const values = statsMap.get(key) || {
        played: 0,
        won: 0,
        lost: 0,
      };

      // Se non ci sono partite, la percentuale deve essere 0 per evitare
      // divisione per zero. Altrimenti viene arrotondata all'intero più vicino.
      const winPercentage =
        values.played === 0 ? 0 : Math.round((values.won / values.played) * 100);

      stats.push({
        userId: user.id,
        name: user.name,
        difficulty: difficulty.id,
        difficultyLabel: difficulty.label,
        played: values.played,
        won: values.won,
        lost: values.lost,
        winPercentage: winPercentage,
      });
    }
  }

  return stats;
}
