import { Button, Card, Col, Container, Row } from 'react-bootstrap';
import { Link } from 'react-router';

/*
 * HomePage e' la pagina pubblica iniziale dell'applicazione.
 * Non contiene logica di gioco: serve a presentare le due modalita'
 * richieste dalla traccia e a indirizzare l'utente verso la route corretta.
 */
function HomePage(props) {
  return (
    <Container fluid className="home-page">
      {/* Hero iniziale: titolo dell'applicazione e descrizione sintetica. */}
      <section className="home-hero text-center">
        <h1>Battaglia Navale</h1>
        <p>Gioca, affonda le navi e confronta le statistiche.</p>
      </section>

      {/*
       * Tre card principali: casual, torneo e statistiche.
       * Le azioni cambiano in base allo stato di autenticazione ricevuto da App.jsx.
       */}
      <Row className="g-3 justify-content-center mode-row">
        <Col lg={4} md={6}>
          <Card className="mode-card mode-card-blue text-center">
            <Card.Body>
              <i className="bi bi-dice-5 mode-icon casual-icon"></i>
              <Card.Title>Modalità Casual</Card.Title>
              <Card.Text>
                Gioca senza login. Il risultato non viene salvato.
              </Card.Text>

              {/*
               * La modalita' casual e' disponibile solo per utenti anonimi.
               * Se l'utente e' autenticato, non mostro il link alla pagina casual.
               */}
              {!props.auth.loggedIn ? (
                <Button as={Link} to="/casual" className="btn-casual">
                  Gioca casual
                </Button>
              ) : (
                <p className="text-muted mb-0">
                  Disponibile solo senza login.
                </p>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4} md={6}>
          <Card className="mode-card mode-card-green text-center">
            <Card.Body>
              <i className="bi bi-trophy mode-icon tournament-icon"></i>
              <Card.Title>Modalità Torneo</Card.Title>
              <Card.Text>
                Crea un torneo o entra tramite codice condiviso.
              </Card.Text>

              {/*
               * La modalita' torneo richiede autenticazione.
               * Se l'utente e' gia' loggato, lo mando alla pagina torneo;
               * altrimenti lo mando prima alla pagina di login.
               */}
              {props.auth.loggedIn ? (
                <Button as={Link} to="/tournament" className="btn-tournament">
                  Vai al torneo
                </Button>
              ) : (
                <Button as={Link} to="/login" className="btn-tournament">
                  Login per torneo
                </Button>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4} md={6}>
          <Card className="mode-card mode-card-yellow text-center">
            <Card.Body>
              <i className="bi bi-bar-chart mode-icon stats-icon"></i>
              <Card.Title>Statistiche</Card.Title>
              <Card.Text>
                Visualizza risultati per giocatore e difficoltà.
              </Card.Text>

              {/*
               * Le statistiche sono pubbliche, quindi il link e' visibile
               * sia agli utenti autenticati sia agli utenti anonimi.
               */}
              <Button as={Link} to="/stats" className="btn-stats">
                Visualizza statistiche
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/*
       * Riepilogo compatto delle regole principali.
       * Non sostituisce la logica del server: e' solo informazione per l'utente.
       */}
      <section className="compact-rules">
        <h2>Regole del gioco</h2>

        <Row className="g-3">
          <Col lg={3} md={6}>
            <Card className="rule-card">
              <Card.Body>
                <i className="bi bi-bullseye rule-icon"></i>
                <Card.Title>Obiettivo</Card.Title>
                <Card.Text>Affonda tutte le navi nascoste.</Card.Text>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={3} md={6}>
            <Card className="rule-card">
              <Card.Body>
                <i className="bi bi-water rule-icon"></i>
                <Card.Title>Acqua</Card.Title>
                <Card.Text>Se sbagli cella, perdi un siluro.</Card.Text>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={3} md={6}>
            <Card className="rule-card">
              <Card.Body>
                <i className="bi bi-fire rule-icon"></i>
                <Card.Title>Colpito</Card.Title>
                <Card.Text>Se colpisci una nave, non perdi siluri.</Card.Text>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={3} md={6}>
            <Card className="rule-card">
              <Card.Body>
                <i className="bi bi-eye rule-icon"></i>
                <Card.Title>Fine partita</Card.Title>
                <Card.Text>Le navi vengono mostrate solo alla fine.</Card.Text>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </section>
    </Container>
  );
}

export default HomePage;
