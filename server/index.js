
// =============================
// server/index.js
// Entry point del server Express.
// Questo file configura:
// - middleware HTTP;
// - CORS per il pattern a due server client/server;
// - sessioni e autenticazione Passport;
// - validazione essenziale delle request;
// - API REST usate dal client React.
// =============================

// Libreria principale per creare il server HTTP e definire le route API.
import express from 'express';

// Generazione di un segreto casuale per le sessioni.
import { randomBytes } from 'node:crypto';

// Middleware per permettere al client React, eseguito su porta diversa,
// di comunicare con il server API durante lo sviluppo.
import cors from 'cors';

// Middleware per gestire sessioni server-side basate su cookie.
import session from 'express-session';

// Passport gestisce autenticazione, login, logout e persistenza dell'utente in sessione.
import passport from 'passport';

// Strategia Passport per login con username/email e password.
import LocalStrategy from 'passport-local';

// express-validator fornisce validator dichiarativi per controllare i dati ricevuti dalle API.
import { body, param, validationResult } from 'express-validator';

// DAO utenti: usato da Passport per verificare username/password.
import { getUser } from './user-dao.js';

// DAO statistiche: usato dalla route pubblica /api/stats.
import { getStats } from './stats-dao.js';

// Funzioni principali della logica applicativa delle partite e dei tornei.
import {
  createCasualGame,
  createTournament,
  fireShot,
  joinTournament,
} from './game-dao.js';

// Configurazione difficoltà e funzione di validazione dei livelli disponibili.
import { isValidDifficulty } from './game-config.js';

// Crea l'applicazione Express.
const app = express();

// Porta del server API. Il client React gira invece su http://localhost:5173.
const port = 3001;

// =============================
// Middleware globali
// =============================

// Abilita il parsing automatico dei body JSON.
// Senza questo middleware, req.body sarebbe undefined nelle POST JSON.
app.use(express.json());

// Configura CORS per il pattern a due server:
// - React/Vite su localhost:5173;
// - API Express su localhost:3001.
// credentials:true è necessario perché login/logout usano cookie di sessione.
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));


// =============================
// Configurazione Passport
// =============================

// LocalStrategy definisce come Passport controlla le credenziali.
// Passport riceve username e password dalla POST /api/sessions.
passport.use(new LocalStrategy(async function verify(username, password, callback) {
  try {
    // getUser controlla nel database se l'utente esiste e se la password è corretta.
    // Il confronto password/hash è implementato in user-dao.js.
    const user = await getUser(username, password);

    // Se getUser restituisce false/null, il login fallisce ma non è un errore server.
    if (!user) {
      return callback(null, false, 'Incorrect username or password.');
    }

    // Se l'utente è valido, Passport lo salva nella sessione.
    return callback(null, user);
  } catch (err) {
    // Errori imprevisti, ad esempio problemi sul DB, vengono passati a Passport.
    return callback(err);
  }
}));

// serializeUser decide cosa salvare nella sessione.
// Qui salvo l'intero oggetto utente perché è piccolo e contiene solo id, username e name.
passport.serializeUser(function (user, callback) {
  callback(null, user);
});

// deserializeUser ricostruisce req.user a partire dai dati salvati nella sessione.
// Poiché nella sessione ho salvato direttamente l'oggetto utente, lo restituisco così com'è.
passport.deserializeUser(function (user, callback) {
  callback(null, user);
});

// Middleware di protezione per le API che richiedono login.
// Se l'utente è autenticato, la richiesta prosegue; altrimenti risponde 401.
const isLoggedIn = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }

  return res.status(401).json({ error: 'Not authorized' });
};

// =============================
// Validazione input con express-validator
// =============================

/*
 * Middleware comune per express-validator.
 * I validator controllano la forma dei dati ricevuti nella richiesta HTTP.
 * Le regole specifiche del gioco restano invece in game-dao.js e game-logic.js.
 */
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);

  // Se almeno un validator fallisce, restituisco 400 Bad Request.
  // Uso il primo errore per dare un messaggio semplice al client.
  if (!errors.isEmpty()) {
    const firstError = errors.array()[0];
    return res.status(400).json({ error: firstError.msg });
  }

  // Se non ci sono errori di validazione, la richiesta passa alla route successiva.
  return next();
}

/*
 * Validator riutilizzabile per la difficoltà.
 * I valori accettati sono definiti in game-config.js.
 */
const difficultyValidation = body('difficulty')
  .custom((difficulty) => {
    if (!isValidDifficulty(difficulty)) {
      throw new Error('Invalid difficulty');
    }

    return true;
  });

// Validazione login: username deve avere forma di email, password deve essere stringa non vuota.
const loginValidation = [
  body('username').isEmail().withMessage('Invalid username'),
  body('password').isString().notEmpty().withMessage('Invalid password'),
  handleValidationErrors,
];

// Validazione creazione casual: serve una difficoltà valida.
const casualValidation = [
  difficultyValidation,
  handleValidationErrors,
];

// Validazione creazione torneo: serve una difficoltà valida.
const tournamentCreationValidation = [
  difficultyValidation,
  handleValidationErrors,
];

// Validazione ingresso torneo: il codice deve essere una stringa non vuota.
const tournamentJoinValidation = [
  body('code')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Invalid tournament code'),
  handleValidationErrors,
];

// Validazione tiro: id partita, riga e colonna devono essere interi validi.
// Il controllo che la cella sia dentro la griglia è lasciato alla logica di gioco,
// perché dipende dalla dimensione effettiva della partita.
const shotValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid game id'),
  body('row').isInt({ min: 0 }).withMessage('Invalid cell'),
  body('col').isInt({ min: 0 }).withMessage('Invalid cell'),
  handleValidationErrors,
];


// =============================
// Sessioni e Passport session middleware
// =============================

// Configura la sessione server-side.
// saveUninitialized:false evita di creare sessioni vuote per utenti anonimi.
// resave:false evita di salvare la sessione se non è stata modificata.
app.use(session({
  // Usa un segreto configurato nell'ambiente oppure uno casuale per la demo locale.
  secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
}));

// Attiva Passport usando la sessione Express.
// Dopo questo middleware, req.isAuthenticated() e req.user sono disponibili.
app.use(passport.authenticate('session'));

// =============================
// API pubbliche e API di gioco
// =============================

// API di test usata per verificare che il server sia attivo.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// GET /api/stats
// Route pubblica: le statistiche devono essere visibili anche agli utenti anonimi.
app.get('/api/stats', async (req, res) => {
  try {
    const stats = await getStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/games/casual
// Crea una partita casual. La casual è consentita solo a utenti anonimi.
app.post('/api/games/casual', casualValidation, async (req, res) => {
  const difficulty = req.body.difficulty;

  // Requisito modalità casual: un utente anonimo gioca una singola partita.
  // Quindi un utente autenticato non può avviare casual.
  if (req.isAuthenticated()) {
    return res.status(403).json({ error: 'Authenticated users cannot play casual games' });
  }

  // Controllo ridondante rispetto a express-validator, mantenuto come difesa applicativa.
  if (!isValidDifficulty(difficulty)) {
    return res.status(400).json({ error: 'Invalid difficulty' });
  }

  try {
    // La creazione effettiva è delegata a game-dao.js.
    // In questa versione la casual viene tenuta in memoria server e non salvata nel DB.
    const game = await createCasualGame(difficulty);
    return res.status(201).json(game);
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/tournaments
// Crea un nuovo torneo. È una route protetta: serve login.
app.post('/api/tournaments', isLoggedIn, tournamentCreationValidation, async (req, res) => {
  const difficulty = req.body.difficulty;

  // Controllo ridondante rispetto al validator, utile come sicurezza ulteriore.
  if (!isValidDifficulty(difficulty)) {
    return res.status(400).json({ error: 'Invalid difficulty' });
  }

  try {
    // createTournament salva il template torneo e crea la partita attiva per il creatore.
    const tournament = await createTournament(req.user.id, difficulty);
    return res.status(201).json(tournament);
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/tournaments/join
// Permette a un utente autenticato di entrare in un torneo esistente tramite codice.
app.post('/api/tournaments/join', isLoggedIn, tournamentJoinValidation, async (req, res) => {
  const code = req.body.code;

  // Controllo ridondante rispetto a express-validator.
  if (typeof code !== 'string' || code.trim() === '') {
    return res.status(400).json({ error: 'Invalid tournament code' });
  }

  try {
    // Il codice viene normalizzato in maiuscolo per evitare differenze tra abc123 e ABC123.
    const tournament = await joinTournament(req.user.id, code.trim().toUpperCase());
    return res.status(201).json(tournament);
  } catch (err) {
    // game-dao.js può associare uno status HTTP a errori applicativi noti:
    // torneo non trovato, utente già partecipante/completato, ecc.
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }

    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/games/:id/shots
// Registra un tiro su una partita attiva casual o torneo.
app.post('/api/games/:id/shots', shotValidation, async (req, res) => {
  const gameId = Number(req.params.id);
  const row = Number(req.body.row);
  const col = Number(req.body.col);

  // Controlli manuali ridondanti rispetto a shotValidation.
  // Restano come protezione difensiva e rendono il codice più esplicito.
  if (!Number.isInteger(gameId)) {
    return res.status(400).json({ error: 'Invalid game id' });
  }

  if (!Number.isInteger(row) || !Number.isInteger(col)) {
    return res.status(400).json({ error: 'Invalid cell' });
  }

  try {
    // fireShot è il punto centrale della logica del tiro:
    // verifica proprietà/autorizzazione, cella valida, risultato, vittoria/sconfitta.
    const game = await fireShot(gameId, row, col, req.user);
    return res.json(game);
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }

    if (err.message === 'Cell already targeted') {
      return res.status(400).json({ error: err.message });
    }

    return res.status(500).json({ error: 'Internal server error' });
  }
});

// =============================
// API autenticazione
// =============================

// POST /api/sessions
// Esegue il login. Prima valida la forma della request, poi Passport verifica le credenziali.
app.post('/api/sessions', loginValidation, passport.authenticate('local'), (req, res) => {
  res.status(201).json(req.user);
});

// GET /api/sessions/current
// Permette al client React di capire se esiste una sessione attiva.
app.get('/api/sessions/current', (req, res) => {
  if (req.isAuthenticated()) {
    return res.json({
      authenticated: true,
      user: req.user,
    });
  }

  return res.json({
    authenticated: false,
  });
});

// DELETE /api/sessions/current
// Esegue il logout. Route protetta: ha senso solo se l'utente è autenticato.
app.delete('/api/sessions/current', isLoggedIn, (req, res) => {
  req.logout(() => {
    res.end();
  });
});

// Avvia il server API sulla porta configurata.
app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
