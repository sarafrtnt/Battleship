import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

// Import globali delle librerie grafiche usate dal client.
// Bootstrap fornisce layout e componenti CSS di base, mentre Bootstrap Icons
// permette di usare le icone tramite classi come "bi bi-trophy".
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';

// CSS personalizzato dell'applicazione. Viene importato qui per applicarsi
// globalmente a tutte le pagine e a tutti i componenti React.
import './index.css';

// App e' il componente radice: contiene la navbar, lo stato di autenticazione
// e la definizione delle route principali.
import App from './App.jsx';

// createRoot collega React al nodo HTML con id="root" presente in index.html.
// Tutta la single-page application viene renderizzata dentro quel nodo.
createRoot(document.getElementById('root')).render(
  // StrictMode e' richiesto/atteso nel progetto React in development.
  // Aiuta a evidenziare comportamenti non sicuri durante lo sviluppo.
  <StrictMode>
    {/* BrowserRouter abilita la navigazione client-side tramite route React.
        In questo modo l'app resta una SPA e non ricarica la pagina durante la
        navigazione normale tra home, login, casual, torneo e statistiche. */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
