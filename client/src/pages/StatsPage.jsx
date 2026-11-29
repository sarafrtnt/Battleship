import { useEffect, useState } from 'react';
import { Alert, Card, Container, Spinner, Table } from 'react-bootstrap';

import API from '../API.js';

function StatsPage() {
  // Stato che contiene l'elenco delle statistiche ricevute dal server.
  // Viene inizializzato con un array vuoto perché il valore finale sarà sempre una lista.
  const [stats, setStats] = useState([]);

  // Stato usato per mostrare lo spinner mentre le statistiche vengono caricate.
  const [loadingStats, setLoadingStats] = useState(true);

  // Stato usato per mostrare un eventuale messaggio di errore all'utente.
  const [errorMessage, setErrorMessage] = useState('');

  // Effetto eseguito una sola volta al montaggio del componente.
  // Serve a recuperare le statistiche pubbliche tramite API HTTP.
  useEffect(() => {
    API.getStats()
      .then((stats) => {
        // Se la richiesta va a buon fine, salvo le statistiche nello stato del componente.
        setStats(stats);
        setErrorMessage('');
      })
      .catch(() => {
        // Se la richiesta fallisce, non faccio crashare la pagina e mostro un messaggio.
        setErrorMessage('Errore nel caricamento delle statistiche.');
      })
      .finally(() => {
        // In ogni caso, dopo la risposta del server, lo spinner non deve più essere mostrato.
        setLoadingStats(false);
      });
  }, []);

  // Fase di caricamento: la pagina mostra uno spinner Bootstrap.
  if (loadingStats) {
    return (
      <Container className="content-page stats-page">
        <Card className="page-card text-center">
          <Card.Body>
            <Spinner animation="border" role="status" className="mb-3" />
            <Card.Title>Caricamento statistiche...</Card.Title>
          </Card.Body>
        </Card>
      </Container>
    );
  }

  // Rendering principale della pagina statistiche.
  return (
    <Container className="content-page stats-page">
      <Card className="page-card stats-card">
        <Card.Body>
          <div className="page-heading">
            <i className="bi bi-bar-chart stats-icon"></i>
            <div>
              <h1>Statistiche</h1>
              <p>
                Statistiche pubbliche per giocatore e livello di difficoltà.
              </p>
            </div>
          </div>

          {errorMessage !== '' ? (
            <Alert variant="danger">{errorMessage}</Alert>
          ) : false}

          <Table responsive bordered hover size="sm" className="stats-table align-middle">
            <thead>
              <tr>
                <th>Giocatore</th>
                <th>Difficoltà</th>
                <th className="text-center">Giocate</th>
                <th className="text-center">Vinte</th>
                <th className="text-center">Perse</th>
                <th className="text-center">% vittorie</th>
              </tr>
            </thead>

            <tbody>
              {stats.map((row) => (
                // La chiave combina utente e difficoltà perché ogni riga rappresenta
                // le statistiche di un giocatore per un singolo livello di difficoltà.
                <tr key={`${row.userId}-${row.difficulty}`}>
                  <td>{row.name}</td>
                  <td>
                    <span className={`difficulty-badge difficulty-${row.difficulty}`}>
                      {row.difficultyLabel}
                    </span>
                  </td>
                  <td className="text-center">{row.played}</td>
                  <td className="text-center">{row.won}</td>
                  <td className="text-center">{row.lost}</td>
                  <td className="text-center">
                    <strong>{row.winPercentage}%</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card.Body>
      </Card>
    </Container>
  );
}

export default StatsPage;
