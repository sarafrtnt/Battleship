import { useState } from 'react';
import { Alert, Button, Card, Container, Form } from 'react-bootstrap';
import { Link } from 'react-router';

import API from '../API.js';
import GameBoard from '../components/GameBoard.jsx';
import GameInfo from '../components/GameInfo.jsx';
import GameLegend from '../components/GameLegend.jsx';

function CasualPage(props) {
  // Difficoltà selezionata dall'utente anonimo prima di creare la partita.
  // Il valore iniziale e' una stringa valida, coerente con game-config.js.
  const [difficulty, setDifficulty] = useState('easy');

  // Stato della partita casual lato client.
  // Non usiamo null/undefined: la forma iniziale e' coerente con l'uso successivo.
  const [gameState, setGameState] = useState({
    started: false,
    game: {},
  });

  // loadingGame evita doppi click durante la creazione della partita.
  const [loadingGame, setLoadingGame] = useState(false);

  // shooting evita lanci multipli contemporanei sulla griglia.
  const [shooting, setShooting] = useState(false);

  // Messaggio mostrato all'utente in caso di errore gestito.
  const [message, setMessage] = useState('');

  const startGame = async () => {
    setLoadingGame(true);
    setMessage('');

    try {
      // Chiede al server di creare una partita casual.
      // Il server genera navi e stato iniziale, ma non salva la casual nel DB.
      const game = await API.createCasualGame(difficulty);

      setGameState({
        started: true,
        game: game,
      });
    } catch (err) {
      setMessage(err.error || 'Errore nella creazione della partita.');
    } finally {
      setLoadingGame(false);
    }
  };

  const resetGame = () => {
    // Torna alla schermata di scelta difficoltà senza ricaricare la pagina.
    setGameState({
      started: false,
      game: {},
    });

    setShooting(false);
    setMessage('');
  };

  const shootCell = async (row, col) => {
    // Se e' gia in corso una richiesta o la partita e' finita, ignora il click.
    if (shooting || gameState.game.status === 'completed') {
      return;
    }

    // Evita di chiamare il server per una cella gia colpita.
    // Il backend comunque ripete il controllo, quindi questa e' solo protezione UI.
    const alreadyShot = gameState.game.shots.some(
      (shot) => shot.row === row && shot.col === col
    );

    if (alreadyShot) {
      return;
    }

    setShooting(true);
    setMessage('');

    try {
      // Il client invia solo coordinate e id partita.
      // Il server valuta acqua/colpito/affondato e restituisce lo stato pubblico aggiornato.
      const updatedGame = await API.fireShot(gameState.game.id, row, col);

      setGameState({
        started: true,
        game: updatedGame,
      });
    } catch (err) {
      setMessage(err.error || 'Errore durante il lancio del siluro.');
    } finally {
      setShooting(false);
    }
  };

  const getLastShot = () => {
    if (!gameState.game.shots || gameState.game.shots.length === 0) {
      return false;
    }

    return gameState.game.shots[gameState.game.shots.length - 1];
  };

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

    // Se il risultato e' sunk, recupera la dimensione della nave affondata
    // usando le informazioni pubbliche sulle navi restituite dal server.
    const sunkShip = gameState.game.ships.find(
      (ship) => ship.id === lastShot.shipId
    );

    return `Nave affondata: ${sunkShip.size} celle.`;
  };

  // La modalità casual e' disponibile solo per utenti anonimi.
  // Questa e' la protezione lato UI; il backend ripete il controllo con errore 403.
  if (props.auth.loggedIn) {
    return (
      <Container className="content-page casual-page">
        <Card className="page-card casual-card text-center">
          <Card.Body>
            <i className="bi bi-dice-5 casual-icon page-mode-icon"></i>

            <h1>Partita casual</h1>

            <p>
              La modalita casual e' disponibile solo per utenti anonimi. Per
              giocare una partita casual devi prima effettuare il logout.
            </p>

            <Button as={Link} to="/" variant="outline-secondary">
              Torna alla home
            </Button>
          </Card.Body>
        </Card>
      </Container>
    );
  }

  // Prima della creazione della partita, mostra il form di scelta difficoltà.
  if (!gameState.started) {
    return (
      <Container className="content-page casual-page">
        <Card className="page-card casual-card">
          <Card.Body>
            <div className="login-heading text-center">
              <i className="bi bi-dice-5 casual-icon page-mode-icon"></i>

              <h1>Partita casual</h1>

              <p>
                Gioca senza login. Il risultato della partita non viene
                conteggiato nelle statistiche.
              </p>
            </div>

            <Form className="mode-form">
              <Form.Group className="mb-3" controlId="casual-difficulty">
                <Form.Label>Difficolta</Form.Label>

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
                className="btn-casual w-100"
                onClick={startGame}
                disabled={loadingGame}
              >
                {loadingGame ? 'Creazione...' : 'Inizia partita'}
              </Button>
            </Form>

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

  // Dopo la creazione della partita, mostra pagina di gioco, info, griglia e legenda.
  return (
    <Container className="content-page game-page">
      <Card className="page-card game-card">
        <Card.Body>
          <div className="game-title-row">
            <i className="bi bi-dice-5 casual-icon"></i>

            <div>
              <h1>Partita casual</h1>
              <p>
                Le navi sono nascoste fino alla fine della partita. Scegli una
                cella per lanciare un siluro.
              </p>
            </div>
          </div>

          <GameInfo game={gameState.game} />

          {getLastShotMessage() !== '' && gameState.game.status !== 'completed' ? (
            <div className="shot-banner">{getLastShotMessage()}</div>
          ) : false}

          {message !== '' ? (
            <Alert variant="danger" className="mb-2">
              {message}
            </Alert>
          ) : false}

          {gameState.game.status === 'completed' ? (
            <div
              className={
                gameState.game.result === 'won'
                  ? 'game-result-banner game-result-win'
                  : 'game-result-banner game-result-lost'
              }
            >
              <div>
                <strong className="result-title">
                  {gameState.game.result === 'won'
                    ? 'Hai vinto!'
                    : 'Hai perso!'}

                  <i
                    className={
                      gameState.game.result === 'won'
                        ? 'bi bi-emoji-smile-fill result-smiley'
                        : 'bi bi-emoji-frown-fill result-smiley'
                    }
                  ></i>
                </strong>

                <span>
                  {gameState.game.result === 'won'
                    ? ' Tutte le navi sono state affondate.'
                    : ' I siluri sono terminati.'}
                </span>
              </div>

              <Button type="button" className="btn-result" onClick={resetGame}>
                Nuova partita
              </Button>
            </div>
          ) : false}

          <div className="board-wrapper">
            <GameBoard
              game={gameState.game}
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

export default CasualPage;
