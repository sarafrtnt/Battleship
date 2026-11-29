// Modulo condiviso per aprire la connessione al database SQLite.
// Tutti i DAO del server importano questo stesso oggetto `db`, così le query
// lavorano sempre sullo stesso file persistente battleship.sqlite.
import sqlite3 from 'sqlite3';

// Apre il file SQLite usato dall'applicazione.
// Se il file non esiste, SQLite lo crea automaticamente; nel progetto il file
// viene normalmente creato e popolato eseguendo `node init-db.js`.
const db = new sqlite3.Database('battleship.sqlite', (err) => {
  // In caso di errore di apertura del database, il server non può funzionare:
  // per questo l'errore viene rilanciato subito.
  if (err) {
    throw err;
  }
});

// Esporta la connessione, che viene poi usata da user-dao.js, stats-dao.js
// e game-dao.js per eseguire query SQL sullo stesso database.
export default db;
