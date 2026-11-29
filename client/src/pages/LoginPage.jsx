import { useState } from 'react';
import { Alert, Button, Card, Container, Form } from 'react-bootstrap';
import { Navigate } from 'react-router';

/*
 * Form di login controllato.
 * Il componente mantiene nello stato locale email e password inserite dall'utente
 * e invia le credenziali al componente padre tramite props.onLogin.
 */
function LoginForm(props) {
  const [credentials, setCredentials] = useState({
    username: '',
    password: '',
  });

  /*
   * Aggiorna un solo campo delle credenziali mantenendo invariato l'altro.
   * Uso la forma funzionale di setCredentials per partire sempre dallo stato precedente.
   */
  const updateField = (name, value) => {
    setCredentials((oldCredentials) => ({
      ...oldCredentials,
      [name]: value,
    }));
  };

  /*
   * Gestisce l'invio del form.
   * preventDefault evita il refresh automatico della pagina, coerentemente con una SPA React.
   */
  const handleSubmit = (event) => {
    event.preventDefault();
    props.onLogin(credentials);
  };

  return (
    <Form
      onSubmit={handleSubmit}
      className="login-form-bootstrap"
      autoComplete="off"
    >
      <Form.Group className="mb-3" controlId="login-email">
        <Form.Label>Email</Form.Label>

        <Form.Control
          type="email"
          name="login-email"
          value={credentials.username}
          placeholder="sarafortunato@example.com"
          autoComplete="new-password"
          onChange={(event) => updateField('username', event.target.value)}
        />
      </Form.Group>

      <Form.Group className="mb-3" controlId="login-password">
        <Form.Label>Password</Form.Label>

        <Form.Control
          type="password"
          name="login-password"
          value={credentials.password}
          placeholder="password"
          autoComplete="new-password"
          onChange={(event) => updateField('password', event.target.value)}
        />
      </Form.Group>

      <Button type="submit" className="btn-login w-100">
        Login
      </Button>
    </Form>
  );
}

/*
 * Pagina di login.
 * Se l'utente è già autenticato, non mostra il form e lo riporta alla home.
 * Altrimenti mostra LoginForm e l'eventuale messaggio di errore ricevuto da App.jsx.
 */
function LoginPage(props) {
  if (props.auth.loggedIn) {
    return <Navigate to="/" replace />;
  }

  return (
    <Container className="content-page login-page">
      <Card className="page-card login-card">
        <Card.Body>
          <div className="login-heading text-center">
            <i className="bi bi-person-lock login-icon"></i>

            <h1>Login</h1>

            <p>
              Accedi per creare un torneo, ottenere un codice e giocare partite
              conteggiate nelle statistiche.
            </p>
          </div>

          <LoginForm onLogin={props.onLogin} />

          {props.message !== '' ? (
            <Alert variant="danger" className="mt-3 mb-0">
              {props.message}
            </Alert>
          ) : false}
        </Card.Body>
      </Card>
    </Container>
  );
}

export default LoginPage;
