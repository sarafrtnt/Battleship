import { Link } from 'react-router';

/*
 * Pagina di fallback per rotte React non definite.
 * Viene mostrata quando l'utente naviga verso un percorso che non corrisponde
 * a nessuna route dichiarata in App.jsx.
 */
function NotFoundPage() {
  return (
    <section>
      {/* Titolo chiaro per indicare che l'URL richiesto non esiste. */}
      <h1>Pagina non trovata</h1>

      {/* Messaggio semplice, utile per non lasciare l'utente davanti a una pagina vuota. */}
      <p>La pagina richiesta non esiste.</p>

      {/*
       * Link React verso la home.
       * Si usa Link invece di un tag <a> per mantenere la navigazione SPA
       * senza ricaricare completamente la pagina.
       */}
      <Link className="button-link" to="/">
        Torna alla home
      </Link>
    </section>
  );
}

export default NotFoundPage;
