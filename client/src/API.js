// URL base delle API Express.
// Il client React gira su localhost:5173, mentre il server Express gira su localhost:3001.
// La parte /api viene tenuta qui per evitare di ripeterla in ogni fetch.
const SERVER_URL = 'http://localhost:3001/api';

/*
 * Traduce i messaggi tecnici restituiti dal backend in messaggi
 * piu' chiari per l'utente finale.
 *
 * Scelta progettuale:
 * - il backend mantiene codici HTTP e messaggi tecnici;
 * - il frontend decide come presentarli nell'interfaccia.
 *
 * In questo modo non cambiamo il contratto delle API, ma evitiamo di mostrare
 * all'utente messaggi misti o troppo tecnici come "Tournament not found".
 */
function getItalianErrorMessage(errorMessage) {
  if (errorMessage === 'Invalid username') {
    return 'Email non valida.';
  }

  if (errorMessage === 'Invalid password') {
    return 'Password non valida.';
  }

  if (errorMessage === 'Invalid difficulty') {
    return 'Difficolta non valida.';
  }

  if (errorMessage === 'Invalid tournament code') {
    return 'Codice torneo non valido.';
  }

  if (errorMessage === 'Tournament not found') {
    return 'Torneo non trovato.';
  }

  if (errorMessage === 'User already played this tournament') {
    return 'Hai gia completato una partita per questo torneo.';
  }

  if (errorMessage === 'Authenticated users cannot play casual games') {
    return 'Gli utenti autenticati non possono giocare partite casual.';
  }

  if (errorMessage === 'Not authorized') {
    return 'Accesso non autorizzato.';
  }

  if (errorMessage === 'Invalid game id') {
    return 'Partita non valida.';
  }

  if (errorMessage === 'Invalid cell') {
    return 'Cella non valida.';
  }

  if (errorMessage === 'Cell already targeted') {
    return 'Cella gia colpita.';
  }

  if (errorMessage === 'Game already completed') {
    return 'La partita e gia terminata.';
  }

  if (errorMessage === 'Game not found') {
    return 'Partita non trovata.';
  }

  if (errorMessage === 'Forbidden') {
    return 'Operazione non consentita.';
  }

  if (errorMessage === 'Internal server error') {
    return 'Errore interno del server.';
  }

  if (errorMessage === 'Unauthorized') {
    return 'Credenziali non valide.';
  }

  // Messaggio generico per errori non previsti o non ancora mappati.
  return 'Si e verificato un errore.';
}

/*
 * Legge una risposta HTTP non positiva del server e costruisce un oggetto errore
 * uniforme per le pagine React.
 *
 * Alcune risposte di errore arrivano come JSON, ad esempio:
 *   { "error": "Tournament not found" }
 * Altre potrebbero non avere un corpo JSON valido.
 *
 * Il try/catch evita crash nel client se response.json() fallisce.
 */
async function getErrorFromResponse(response) {
  try {
    const error = await response.json();

    return {
      status: response.status,
      error: getItalianErrorMessage(error.error),
    };
  } catch {
    return {
      status: response.status,
      error: getItalianErrorMessage(response.statusText),
    };
  }
}

// Esegue il login inviando username e password al server.
// credentials: 'include' e' necessario per ricevere e salvare il cookie di sessione.
async function logIn(credentials) {
  const response = await fetch(`${SERVER_URL}/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(credentials),
  });

  if (response.ok) {
    return await response.json();
  } else {
    throw await getErrorFromResponse(response);
  }
}

// Controlla se esiste una sessione attiva lato server.
// Viene chiamata all'avvio dell'app per capire se l'utente e' gia autenticato.
async function getUserInfo() {
  const response = await fetch(`${SERVER_URL}/sessions/current`, {
    credentials: 'include',
  });

  if (response.ok) {
    const data = await response.json();

    if (data.authenticated) {
      return data.user;
    }

    throw new Error('Not authenticated');
  } else {
    throw new Error('Not authenticated');
  }
}

// Effettua il logout distruggendo la sessione sul server.
// Anche qui credentials: 'include' serve per inviare il cookie della sessione corrente.
async function logOut() {
  const response = await fetch(`${SERVER_URL}/sessions/current`, {
    method: 'DELETE',
    credentials: 'include',
  });

  if (!response.ok) {
    throw await getErrorFromResponse(response);
  }
}

// Recupera le statistiche pubbliche.
// Non usa credentials perche' la pagina statistiche e' visibile anche agli utenti anonimi.
async function getStats() {
  const response = await fetch(`${SERVER_URL}/stats`);

  if (response.ok) {
    return await response.json();
  } else {
    throw await getErrorFromResponse(response);
  }
}

// Crea una partita casual con la difficolta selezionata.
// La partita casual e' consentita solo agli utenti anonimi e non viene salvata nel DB.
async function createCasualGame(difficulty) {
  const response = await fetch(`${SERVER_URL}/games/casual`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ difficulty: difficulty }),
  });

  if (response.ok) {
    return await response.json();
  } else {
    throw await getErrorFromResponse(response);
  }
}

// Invia al server le coordinate della cella selezionata dal giocatore.
// Il client non valuta mai il tiro: manda solo row/col e aspetta il risultato dal server.
async function fireShot(gameId, row, col) {
  const response = await fetch(`${SERVER_URL}/games/${gameId}/shots`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      row: row,
      col: col,
    }),
  });

  if (response.ok) {
    return await response.json();
  } else {
    throw await getErrorFromResponse(response);
  }
}

// Crea un nuovo torneo per un utente autenticato.
// Il server crea il template persistente del torneo e restituisce anche la partita attiva del creatore.
async function createTournament(difficulty) {
  const response = await fetch(`${SERVER_URL}/tournaments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ difficulty: difficulty }),
  });

  if (response.ok) {
    return await response.json();
  } else {
    throw await getErrorFromResponse(response);
  }
}

// Entra in un torneo gia esistente tramite codice testuale.
// Il server decide se creare una nuova partita, riprendere una partita attiva,
// oppure rifiutare l'accesso se l'utente ha gia completato quel torneo.
async function joinTournament(code) {
  const response = await fetch(`${SERVER_URL}/tournaments/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ code: code }),
  });

  if (response.ok) {
    return await response.json();
  } else {
    throw await getErrorFromResponse(response);
  }
}

// Oggetto esportato usato dalle pagine React.
// Centralizzare qui le chiamate HTTP evita di duplicare fetch nei componenti.
const API = {
  logIn,
  getUserInfo,
  logOut,
  getStats,
  createCasualGame,
  fireShot,
  createTournament,
  joinTournament,
};

export default API;
