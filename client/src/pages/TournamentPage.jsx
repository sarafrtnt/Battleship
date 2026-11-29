import { useState } from 'react';
import { Alert, Button, Card, Col, Container, Form, Row } from 'react-bootstrap';
import { Link } from 'react-router';

import API from '../API.js';
import GameBoard from '../components/GameBoard.jsx';
import GameInfo from '../components/GameInfo.jsx';
import GameLegend from '../components/GameLegend.jsx';

/*
 * Pagina della modalita torneo.
 * Questa pagina è disponibile solo per utenti autenticati e gestisce:
 * - creazione di un nuovo torneo;
 * - visualizzazione/copia del codice torneo;
 * - ingresso in un torneo esistente tramite codice;
 * - partita torneo separata per l'utente corrente;
 * - lancio dei siluri e visualizzazione del risultato finale.
 *
 * Le navi non vengono mai calcolate nel client: arrivano dal server solo come
 * informazioni pubbliche mentre la partita è in corso. Le posizioni complete
 * sono disponibili nella risposta soltanto dopo la fine della partita.
 */
function TournamentPage(props) {
  // Difficolta scelta quando l'utente crea un nuovo torneo.
  const [difficulty, setDifficulty] = useState('easy');

  // Codice scritto dall'utente quando vuole entrare in un torneo esistente.
  const [codeToJoin, setCodeToJoin] = useState('');

  /*
   * Stato principale della pagina torneo.
   * started indica se l'utente sta gia giocando una partita torneo.
   * code contiene il codice testuale del torneo.
   * game contiene l'oggetto partita pubblico restituito dal server.
   *
   * Non si usa null/undefined come stato iniziale: useremo sempre lo stesso
   * tipo di dato atteso, cioè un oggetto con campi espliciti.
   */
  const [tournamentState, setTournamentState] = useState({
    started: false,
    code: '',
    game: {},
  });

  // Evita doppi click su creazione/ingresso torneo mentre la richiesta e in corso.
  const [loadingTournament, setLoadingTournament] = useState(false);

  // Evita doppi lanci contemporanei sulla griglia.
  const [shooting, setShooting] = useState(false);

  // Feedback temporaneo per il bottone di copia codice.
  const [copied, setCopied] = useState(false);

  // Messaggio di errore/feedback mostrato nella pagina.
  const [message, setMessage] = useState('');

  /*
   * Crea un nuovo torneo.
   * Il client invia solo la difficolta; il server genera codice, griglia e navi.
   * La risposta contiene il codice e la partita attiva del creatore.
   */
  const createTournament = async () => {
    setLoadingTournament(true);
    setMessage('');

    try {
      const tournament = await API.createTournament(difficulty);

      setTournamentState({
        started: true,
        code: tournament.code,
        game: tournament.game,
      });

      setCopied(false);
    } catch (err) {
      setMessage(err.error || 'Errore nella creazione del torneo.');
    } finally {
      setLoadingTournament(false);
    }
  };

  /*
   * Entra in un torneo esistente.
   * Il codice viene normalizzato lato client per migliorare l'usabilita,
   * ma la verifica reale resta nel server.
   */
  const joinTournament = async () => {
    const normalizedCode = codeToJoin.trim().toUpperCase();

    if (normalizedCode === '') {
      setMessage('Inserisci un codice torneo.');
      return;
    }

    setLoadingTournament(true);
    setMessage('');

    try {
      const tournament = await API.joinTournament(normalizedCode);

      setTournamentState({
        started: true,
        code: tournament.code,
        game: tournament.game,
      });

      setCopied(false);
    } catch (err) {
      setMessage(err.error || 'Errore nell’accesso al torneo.');
    } finally {
      setLoadingTournament(false);
    }
  };

  /*
   * Torna alla schermata di creazione/ingresso torneo dopo una partita conclusa.
   * Non ricarica la pagina: resetta solo lo stato React locale.
   */
  const resetTournament = () => {
    setTournamentState({
      started: false,
      code: '',
      game: {},
    });

    setCodeToJoin('');
    setShooting(false);
    setCopied(false);
    setMessage('');
  };

  /*
   * Gestisce il click su una cella della griglia.
   * Il client manda al server solo coordinate row/col e id della partita.
   * Il server decide se e acqua, colpito o affondato.
   */
  const shootCell = async (row, col) => {
    if (shooting || tournamentState.game.status === 'completed') {
      return;
    }

    const alreadyShot = tournamentState.game.shots.some(
      (shot) => shot.row === row && shot.col === col
    );

    if (alreadyShot) {
      return;
    }

    setShooting(true);
    setMessage('');

    try {
      const updatedGame = await API.fireShot(tournamentState.game.id, row, col);

      setTournamentState((oldState) => ({
        ...oldState,
        game: updatedGame,
      }));
    } catch (err) {
      setMessage(err.error || 'Errore durante il lancio del siluro.');
    } finally {
      setShooting(false);
    }
  };

  // Restituisce l'ultimo tiro effettuato, se presente.
  const getLastShot = () => {
    if (
      !tournamentState.game.shots ||
      tournamentState.game.shots.length === 0
    ) {
      return false;
    }

    return tournamentState.game.shots[tournamentState.game.shots.length - 1];
  };

  /*
   * Traduce il risultato tecnico dell'ultimo tiro in un messaggio utente.
   * I valori water/hit/sunk arrivano dal server e sono mostrati in italiano.
   */
  const getLastShotMessage = () => {
    const lastShot = getLastShot();

    if (!lastShot) {
      return '';
    }

    if (lastShot.result === 'water') {
      return 'Acqua: hai perso un siluro.';
    }

    if (lastShot.result === 'hit') {
      return 'Nave colpita: non perdi siluri.';
    }

    const sunkShip = tournamentState.game.ships.find(
      (ship) => ship.id === lastShot.shipId
    );

    return `Nave affondata: ${sunkShip.size} celle.`;
  };

  // Copia il codice torneo negli appunti usando la Clipboard API del browser.
  const copyTournamentCode = async () => {
    try {
      await navigator.clipboard.writeText(tournamentState.code);

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setMessage('Impossibile copiare il codice torneo.');
    }
  };

  /*
   * Primo caso di rendering: utente non autenticato.
   * La traccia richiede che il torneo sia per utenti autenticati, quindi qui
   * non si mostra il gioco ma un invito al login.
   */
  if (!props.auth.loggedIn) {
    return (
      <Container className="content-page tournament-page">
        <Card className="page-card tournament-card text-center">
          <Card.Body>
            <i className="bi bi-trophy tournament-icon page-mode-icon"></i>

            <h1>Torneo</h1>

            <p>
              La modalità torneo è disponibile solo per utenti autenticati.
              Effettua il login per creare un torneo o entrare con un codice.
            </p>

            <Button as={Link} to="/login" className="btn-login">
              Vai al login
            </Button>
          </Card.Body>
        </Card>
      </Container>
    );
  }

  /*
   * Secondo caso di rendering: utente autenticato ma nessuna partita avviata.
   * Si mostrano le due azioni principali del torneo: creare o entrare.
   */
  if (!tournamentState.started) {
    return (
      <Container className="content-page tournament-page">
        <Card className="page-card tournament-card">
          <Card.Body>
            <div className="login-heading text-center">
              <i className="bi bi-trophy tournament-icon page-mode-icon"></i>

              <h1>Torneo</h1>

              <p>
                Crea un nuovo template di partita oppure entra in un torneo
                esistente tramite codice.
              </p>
            </div>

            <Row className="g-3">
              <Col md={6}>
                <Card className="tournament-action-card">
                  <Card.Body>
                    <h2>Crea un torneo</h2>

                    <p>
                      Scegli una difficoltà. Il server genera una griglia con
                      navi nascoste, assegna un codice e ti permette di giocare
                      subito.
                    </p>

                    <Form.Group
                      className="mb-3"
                      controlId="tournament-difficulty"
                    >
                      <Form.Label>Difficoltà</Form.Label>

                      <Form.Select
                        value={difficulty}
                        onChange={(event) => setDifficulty(event.target.value)}
                      >
                        <option value="easy">Facile</option>
                        <option value="medium">Intermedia</option>
                        <option value="hard">Difficile</option>
                      </Form.Select>
                    </Form.Group>

                    <Button
                      type="button"
                      className="btn-tournament w-100"
                      onClick={createTournament}
                      disabled={loadingTournament}
                    >
                      {loadingTournament ? 'Creazione...' : 'Crea torneo'}
                    </Button>
                  </Card.Body>
                </Card>
              </Col>

              <Col md={6}>
                <Card className="tournament-action-card">
                  <Card.Body>
                    <h2>Entra in un torneo</h2>

                    <p>
                      Inserisci un codice esistente. Giocherai una nuova partita
                      con la stessa griglia e le stesse navi del torneo.
                    </p>

                    <Form.Group className="mb-3" controlId="tournament-code">
                      <Form.Label>Codice torneo</Form.Label>

                      <Form.Control
                        type="text"
                        value={codeToJoin}
                        placeholder="ABC123"
                        autoComplete="off"
                        onChange={(event) =>
                          setCodeToJoin(event.target.value.toUpperCase())
                        }
                      />
                    </Form.Group>

                    <Button
                      type="button"
                      className="btn-tournament w-100"
                      onClick={joinTournament}
                      disabled={loadingTournament}
                    >
                      {loadingTournament ? 'Accesso...' : 'Entra nel torneo'}
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
            </Row>

            {message !== '' ? (
              <Alert variant="danger" className="mt-3 mb-0">
                {message}
              </Alert>
            ) : false}
          </Card.Body>
        </Card>
      </Container>
    );
  }

  /*
   * Terzo caso di rendering: partita torneo avviata.
   * Da qui vengono mostrati codice torneo, informazioni di gioco, griglia,
   * esito degli ultimi tiri, risultato finale e legenda.
   */
  return (
    <Container className="content-page game-page">
      <Card className="page-card game-card">
        <Card.Body>
          <div className="game-title-row">
            <i className="bi bi-trophy tournament-icon"></i>

            <div>
              <h1>Torneo</h1>
              <p>
                Ogni giocatore usa la stessa griglia, ma con una partita
                separata.
              </p>
            </div>
          </div>

          <div className="tournament-code-row">
            <span>
              Codice torneo: <strong>{tournamentState.code}</strong>
            </span>

            <Button
              type="button"
              size="sm"
              className="btn-tournament-code"
              onClick={copyTournamentCode}
            >
              {copied ? 'Copiato' : 'Copia'}
            </Button>
          </div>

          <GameInfo game={tournamentState.game} />

          {getLastShotMessage() !== '' &&
          tournamentState.game.status !== 'completed' ? (
            <div className="shot-banner">{getLastShotMessage()}</div>
          ) : false}

          {message !== '' ? (
            <Alert variant="danger" className="mb-2">
              {message}
            </Alert>
          ) : false}

          {tournamentState.game.status === 'completed' ? (
            <div
              className={
                tournamentState.game.result === 'won'
                  ? 'game-result-banner game-result-win'
                  : 'game-result-banner game-result-lost'
              }
            >
              <div>
                <strong className="result-title">
                  {tournamentState.game.result === 'won'
                    ? 'Hai vinto!'
                    : 'Hai perso!'}

                  <i
                    className={
                      tournamentState.game.result === 'won'
                        ? 'bi bi-emoji-smile-fill result-smiley'
                        : 'bi bi-emoji-frown-fill result-smiley'
                    }
                  ></i>
                </strong>

                <span>
                  {tournamentState.game.result === 'won'
                    ? ' Tutte le navi sono state affondate.'
                    : ' I siluri sono terminati.'}
                </span>
              </div>

              <Button
                type="button"
                className="btn-result"
                onClick={resetTournament}
              >
                Torna ai tornei
              </Button>
            </div>
          ) : false}

          <div className="board-wrapper">
            <GameBoard
              game={tournamentState.game}
              onShoot={shootCell}
              disabled={shooting}
            />
          </div>

          <GameLegend />
        </Card.Body>
      </Card>
    </Container>
  );
}

export default TournamentPage;
