// Importo gli hook React usati dal componente principale.
// useState serve per memorizzare stato di autenticazione, loading e messaggi.
// useEffect serve per controllare la sessione quando l'app viene caricata.
import { useEffect, useState } from 'react';

// Importo gli strumenti di React Router.
// Routes e Route definiscono le pagine della SPA.
// useNavigate permette di cambiare pagina da codice, ad esempio dopo il logout.
import { Route, Routes, useNavigate } from 'react-router';

// API.js contiene tutte le chiamate HTTP verso il server Express.
import API from './API.js';

// Componenti e pagine usati nelle route principali dell'applicazione.
import NavigationBar from './components/NavigationBar.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import StatsPage from './pages/StatsPage.jsx';
import CasualPage from './pages/CasualPage.jsx';
import TournamentPage from './pages/TournamentPage.jsx';

// Stili specifici dell'applicazione.
import './App.css';


function App() {
  // Hook di React Router usato per reindirizzare l'utente dopo alcune azioni.
  const navigate = useNavigate();

  // Stato di autenticazione globale dell'app.
  // Non viene inizializzato a null/undefined: la forma iniziale è coerente
  // con quella usata durante tutta l'applicazione.
  const [auth, setAuth] = useState({
    loggedIn: false,
    user: {},
  });

  // Stato usato per non mostrare le route prima di aver controllato
  // se esiste già una sessione valida sul server.
  const [loading, setLoading] = useState(true);

  // Messaggio usato soprattutto dalla pagina di login.
  const [message, setMessage] = useState('');

  // All'avvio dell'app viene chiesto al server se l'utente ha già
  // una sessione valida. Questo permette di mantenere il login dopo
  // il refresh del client, finché il cookie di sessione server è valido.
  useEffect(() => {
    API.getUserInfo()
      .then((user) => {
        setAuth({
          loggedIn: true,
          user: user,
        });
        setMessage('');
      })
      .catch(() => {
        // Se il server risponde che non c'è una sessione valida,
        // l'app parte come utente anonimo.
        setAuth({
          loggedIn: false,
          user: {},
        });
      })
      .finally(() => {
        // Il controllo iniziale è terminato: ora le route possono essere mostrate.
        setLoading(false);
      });
  }, []);

  // Funzione passata alla LoginPage.
  // Riceve le credenziali dal form, chiama il server e aggiorna lo stato globale.
  const handleLogin = async (credentials) => {
    try {
      const user = await API.logIn(credentials);

      setAuth({
        loggedIn: true,
        user: user,
      });

      setMessage('');
    } catch {
      // L'errore HTTP resta gestito: l'interfaccia mostra un messaggio chiaro
      // senza far crashare l'applicazione.
      setMessage('Credenziali non valide.');
    }
  };

  // Funzione passata alla NavigationBar.
  // Chiede al server di distruggere la sessione e poi aggiorna il client.
  const handleLogout = async () => {
    await API.logOut();

    setAuth({
      loggedIn: false,
      user: {},
    });

    setMessage('');
    navigate('/');
  };

  // Durante il controllo iniziale della sessione non viene ancora mostrata
  // l'app completa, per evitare rendering con stato di autenticazione incerto.
  if (loading) {
    return (
      <main className="page">
        <p>Caricamento...</p>
      </main>
    );
  }

  // Struttura principale della SPA.
  // La NavigationBar è sempre visibile, mentre il contenuto cambia in base alla route.
  return (
    <main className="page">
      <NavigationBar auth={auth} onLogout={handleLogout} />

      <Routes>
        <Route path="/" element={<HomePage auth={auth} />} />
        <Route path="/casual" element={<CasualPage auth={auth} />} />
        <Route path="/tournament" element={<TournamentPage auth={auth} />} />
        <Route
          path="/login"
          element={<LoginPage auth={auth} onLogin={handleLogin} message={message} />}
        />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </main>
  );
}

export default App;
