// DAO per la gestione degli utenti e dell'autenticazione.
// Questo file viene usato da Passport, in server/index.js, durante il login.
// Il suo compito e': cercare l'utente nel database e verificare la password
// usando hash e salt, senza mai confrontare o salvare password in chiaro.
import crypto from 'crypto';
import db from './db.js';

/*
 * getUser riceve username e password inseriti nel form di login.
 * Se le credenziali sono corrette, restituisce un oggetto utente pubblico
 * usato poi da Passport nella sessione.
 * Se l'utente non esiste oppure la password e' sbagliata, restituisce false.
 */
export const getUser = (username, password) => {
  return new Promise((resolve, reject) => {
    // Query parametrica: il valore dello username non viene concatenato nella stringa SQL.
    // Questo riduce il rischio di SQL injection.
    const sql = 'SELECT * FROM users WHERE username = ?';

    db.get(sql, [username], (err, row) => {
      if (err) {
        // Errore tecnico del database: viene propagato a Passport/index.js.
        reject(err);
      } else if (row === undefined) {
        // Nessun utente trovato con quello username.
        // Per Passport questo significa autenticazione fallita, non crash del server.
        resolve(false);
      } else {
        // Oggetto utente "pubblico" da mettere in sessione.
        // Non includo hash e salt, perche' sono dati sensibili e non servono al client.
        const user = {
          id: row.id,
          username: row.username,
          name: row.name,
        };

        // Calcolo l'hash della password inserita usando lo stesso salt salvato nel DB.
        // Se la password e' la stessa usata alla creazione dell'utente, l'hash risultante
        // coincidera' con quello memorizzato nella tabella users.
        crypto.scrypt(password, row.salt, 16, (err, hashedPassword) => {
          if (err) {
            reject(err);
            return;
          }

          const storedHash = Buffer.from(row.hash, 'hex');

          // Confronto sicuro tra hash calcolato e hash memorizzato.
          // timingSafeEqual riduce il rischio di timing attacks rispetto a un confronto semplice.
          if (!crypto.timingSafeEqual(storedHash, hashedPassword)) {
            resolve(false);
          } else {
            resolve(user);
          }
        });
      }
    });
  });
};
