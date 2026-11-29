import { Button, Container, Nav, Navbar } from 'react-bootstrap';
import { Link } from 'react-router';

function NavigationBar(props) {
  return (
    <Navbar variant="dark" expand="lg" className="app-navbar">
      <Container fluid>
        <Navbar.Brand as={Link} to="/" className="brand-title">
          Battaglia Navale
        </Navbar.Brand>

        <Nav className="ms-auto align-items-center gap-2">
          <Nav.Link
            as={Link}
            to="/"
            title="Home"
            aria-label="Home"
            className="nav-action nav-home-action"
          >
            <i className="bi bi-house-door nav-icon nav-home"></i>
          </Nav.Link>

          {!props.auth.loggedIn ? (
            <Nav.Link
              as={Link}
              to="/casual"
              title="Modalità casual"
              aria-label="Modalità casual"
              className="nav-action nav-casual-action"
            >
              <i className="bi bi-dice-5 nav-icon nav-casual"></i>
            </Nav.Link>
          ) : false}

          {props.auth.loggedIn ? (
            <Nav.Link
              as={Link}
              to="/tournament"
              title="Torneo"
              aria-label="Torneo"
              className="nav-action nav-tournament-action"
            >
              <i className="bi bi-trophy nav-icon nav-tournament"></i>
            </Nav.Link>
          ) : false}

          <Nav.Link
            as={Link}
            to="/stats"
            title="Statistiche"
            aria-label="Statistiche"
            className="nav-action nav-stats-action"
          >
            <i className="bi bi-bar-chart nav-icon nav-stats"></i>
          </Nav.Link>

          {props.auth.loggedIn ? (
            <>
              <Navbar.Text className="logged-user">
                {props.auth.user.name}
              </Navbar.Text>

              <Button className="logout-button" onClick={props.onLogout}>
                Logout
              </Button>
            </>
          ) : (
            <Button as={Link} to="/login" className="login-button">
              Login
            </Button>
          )}
        </Nav>
      </Container>
    </Navbar>
  );
}

export default NavigationBar;