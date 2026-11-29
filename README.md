# Battleship 🚢

<div align="center">

**Web Applications I · Politecnico di Torino · Individual academic project · A.Y. 2025/2026**

[🇬🇧 Read in English](#english) | [🇮🇹 Leggi in italiano](#italiano)

![JavaScript](https://img.shields.io/badge/JavaScript-323330?style=for-the-badge&logo=javascript&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white) ![Bootstrap](https://img.shields.io/badge/Bootstrap-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white) ![Passport](https://img.shields.io/badge/Passport-34E27A?style=for-the-badge&logo=passport&logoColor=white)

</div>

---

## English

### Overview

Battleship is an individual full-stack academic project implementing the classic naval game, with anonymous casual matches, authenticated tournaments and public statistics. The portfolio edition is based on the submitted `final` version, with anonymized demo accounts, updated dependencies and a configurable session secret.

### Local setup

Install Node.js and npm (a version compatible with the dependencies in both `package.json` files). From the repository root, open two terminals.

**Backend:**

```sh
cd server
npm ci
node init-db.js
node index.js
```

The API listens on `http://localhost:3001`. The initialization script recreates the local database and resets existing data; run it only for initial setup or an intentional reset. The generated SQLite file is excluded from Git. `SESSION_SECRET` can be supplied via the environment; otherwise a random secret is generated at startup.

**Frontend (second terminal, from the repository root):**

```sh
cd client
npm ci
npm run dev
```

Open http://localhost:5173. The demo credentials below are for local development only, not production deployment.

### React Client Application Routes

- Route `/`: public home page. It shows the main game rules, the available actions according to the authentication state, and the link to the public statistics page.

- Route `/login`: login page. It allows registered users to authenticate with email and password.

- Route `/casual`: casual game page. It is available only to anonymous users. The user selects a difficulty level and plays a single game. Casual games are temporary and are not saved in the database or counted in the statistics.

- Route `/tournament`: tournament page. It is available only to authenticated users. It allows the user to create a tournament, obtain a textual code, join an existing tournament using a code, and play a game on the tournament grid.

- Route `/stats`: public statistics page. It shows, for each registered user and difficulty level, the number of completed tournament games played, won, lost, and the win percentage.

- Route `*`: fallback route. It is used when the requested URL does not match any defined route.

The React client does not use URL parameters such as `/game/:id`. Active games are created through API calls and then managed inside the corresponding page state. URL parameters are used only on the API side, for example in `POST /api/games/:id/shots`.

### API Server

#### `GET /api/health`

Checks whether the API server is running.

Request parameters: none.  
Request body: none.

Success response: `200 OK`.

Response body:

```json
{
  "status": "ok"
}
```

---

#### `GET /api/stats`

Returns public statistics for all registered users and all difficulty levels.

Request parameters: none.  
Request body: none.

Success response: `200 OK`.

Response body: an array of statistics objects.

Example response item:

```json
{
  "userId": 1,
  "name": "Player One",
  "difficulty": "easy",
  "difficultyLabel": "Facile",
  "played": 1,
  "won": 1,
  "lost": 0,
  "winPercentage": 100
}
```

Statistics are not stored in a separate table. They are computed from the final results of completed tournament games stored in the `games` table.

---

#### `POST /api/games/casual`

Creates a new casual game for an anonymous user.

Request parameters: none.

Request body:

```json
{
  "difficulty": "easy"
}
```

Success response: `201 Created`.

Response body: a public game object. While the game is ongoing, the response does not contain the hidden ship positions.

Example response body:

```json
{
  "id": 1,
  "mode": "casual",
  "difficulty": "easy",
  "gridSize": 8,
  "torpedoesLeft": 22,
  "status": "ongoing",
  "result": null,
  "ships": [
    { "id": 1, "size": 4 },
    { "id": 2, "size": 3 }
  ],
  "shots": []
}
```

Error responses:

- `400 Bad Request` if the difficulty is invalid.
- `403 Forbidden` if an authenticated user tries to start a casual game.
- `500 Internal Server Error` if a server-side error occurs.

Casual games are kept only in server memory while they are being played. They are never saved in the database.

---

#### `POST /api/tournaments`

Creates a new tournament for an authenticated user and immediately creates an active game for the tournament creator.

Authentication required.

Request parameters: none.

Request body:

```json
{
  "difficulty": "medium"
}
```

Response body:

```json
{
  "code": "ABC123",
  "game": {
    "id": 10,
    "mode": "tournament",
    "difficulty": "medium",
    "status": "ongoing"
  }
}
```

The tournament template is stored persistently in the `tournaments` table. The active game is kept in server memory until it is completed.

Success response: `201 Created`.

Error responses:

- `400 Bad Request` if the difficulty is invalid.
- `401 Unauthorized` if the user is not authenticated.
- `500 Internal Server Error` if a server-side error occurs.

---

#### `POST /api/tournaments/join`

Allows an authenticated user to join an existing tournament using its code.

Authentication required.

Request parameters: none.

Request body:

```json
{
  "code": "ABC123"
}
```

Response body:

```json
{
  "code": "ABC123",
  "game": {
    "id": 11,
    "mode": "tournament",
    "difficulty": "medium",
    "status": "ongoing"
  }
}
```

If the authenticated user already has an active game for that tournament, the same active game is returned instead of creating a new one.

If the authenticated user has already completed a game for that tournament, the request is rejected. This prevents the same user from replaying the same tournament after seeing the final ship positions.

Success response: `201 Created`.

Error responses:

- `400 Bad Request` if the tournament code is missing or empty.
- `401 Unauthorized` if the user is not authenticated.
- `404 Not Found` if the tournament code does not exist.
- `409 Conflict` if the user has already completed a game for that tournament.
- `500 Internal Server Error` if a server-side error occurs.

---

#### `POST /api/games/:id/shots`

Registers a shot on a cell of an active game.

Request parameter:

- `id`: identifier of the active game.

Request body:

```json
{
  "row": 2,
  "col": 5
}
```

Success response: `200 OK`.

Response body: the updated public game object.

While the game is ongoing, only public information is returned. When the game is completed, the response also includes `shipsPositions`, so the client can show all ship positions as required by the assignment.

Example final response fragment:

```json
{
  "status": "completed",
  "result": "won",
  "shipsPositions": [
    {
      "id": 1,
      "size": 4,
      "cells": [
        { "row": 1, "col": 2 },
        { "row": 1, "col": 3 },
        { "row": 1, "col": 4 },
        { "row": 1, "col": 5 }
      ]
    }
  ]
}
```

Error responses:

- `400 Bad Request` if the game id, row or column are invalid.
- `400 Bad Request` if the cell has already been targeted.
- `400 Bad Request` if the game is already completed.
- `401 Unauthorized` if an anonymous user tries to play a tournament game.
- `403 Forbidden` if an authenticated user tries to play a game that does not belong to them.
- `403 Forbidden` if an authenticated user tries to play a casual game.
- `404 Not Found` if the active game does not exist.
- `500 Internal Server Error` if a server-side error occurs.

---

#### `POST /api/sessions`

Authenticates a registered user using Passport local strategy.

Request body:

```json
{
  "username": "player1@example.com",
  "password": "password"
}
```

Success response: `201 Created`.

Response body:

```json
{
  "id": 1,
  "username": "player1@example.com",
  "name": "Player One"
}
```

Error responses:

- `400 Bad Request` if the request data are not valid.
- `401 Unauthorized` if the credentials are invalid.
- `500 Internal Server Error` if a server-side error occurs.

---

#### `GET /api/sessions/current`

Checks the current authentication state.

Request parameters: none.  
Request body: none.

Success response: `200 OK`.

Response body if the user is authenticated:

```json
{
  "authenticated": true,
  "user": {
    "id": 1,
    "username": "player1@example.com",
    "name": "Player One"
  }
}
```

Response body if the user is not authenticated:

```json
{
  "authenticated": false
}
```

---

#### `DELETE /api/sessions/current`

Logs out the current authenticated user.

Authentication required.

Request parameters: none.  
Request body: none.  
Success response: `200 OK`.  
Response body: none.

Error responses:

- `401 Unauthorized` if the user is not authenticated.
- `500 Internal Server Error` if a server-side error occurs.

### Database Tables

The database contains persistent data only. Active games and shots are temporary server-side state and are not stored in the database.

#### `users`

Stores registered users.

Main fields:

- `id`
- `username`
- `name`
- `hash`
- `salt`

Passwords are not stored in plain text. For each user, the database stores a salt and a password hash.

The initialized demo database contains exactly three users:

- Player One
- Player Two
- Player Three

Two users have completed tournament games used for the initial statistics. One user has no completed games.

---

#### `tournaments`

Stores tournament templates.

Main fields:

- `id`
- `code`
- `creator_id`
- `difficulty`
- `grid_size`
- `ships_json`
- `created_at`

Each tournament has a textual code. Other authenticated users can use the code to play a game on the same hidden grid.

The field `ships_json` stores the hidden ship configuration generated by the server. These positions are not sent to the client while the game is ongoing.

---

#### `games`

Stores only final results of completed tournament games.

Main fields:

- `id`
- `user_id`
- `tournament_id`
- `mode`
- `difficulty`
- `grid_size`
- `ships_json`
- `torpedoes_left`
- `status`
- `result`
- `started_at`
- `ended_at`

Casual games are never saved in this table.

Tournament games in progress are not saved in this table either. They are kept in server memory and inserted into `games` only when they are completed with result `won` or `lost`.

The initialized demo database initially contains four completed tournament results: two for Player One and two for Player Two. Player Three has no completed games.

The statistics page is computed from the completed tournament results stored in this table.

---

#### Temporary server memory: `activeGames`

`activeGames` is not a SQL table. It is a JavaScript `Map` used by the backend to store active games while the server is running.

Each active game contains:

- game id
- mode
- user id, for tournament games
- tournament id, for tournament games
- difficulty
- grid size
- hidden ships
- remaining torpedoes
- performed shots
- temporary status and result

This design keeps temporary game state out of the database while still keeping the server authoritative. The client never receives hidden ship positions before the game is completed.

When a casual game ends, it is removed from memory and nothing is saved in the database.

When a tournament game ends, the final result is inserted into the `games` table and the active game is removed from memory.

### Main React Components

- `App` (`client/src/App.jsx`): root component. It stores the authentication state, checks the current session when the application starts, manages login/logout, and defines the main React routes.

- `NavigationBar` (`client/src/components/NavigationBar.jsx`): common navigation bar. It shows different actions depending on whether the user is anonymous or authenticated.

- `HomePage` (`client/src/pages/HomePage.jsx`): public home page with the main rules and links to the available sections.

- `LoginPage` (`client/src/pages/LoginPage.jsx`): login page with a controlled React form.

- `CasualPage` (`client/src/pages/CasualPage.jsx`): manages the casual game flow: difficulty selection, game creation, shots, result display and final ship reveal.

- `TournamentPage` (`client/src/pages/TournamentPage.jsx`): manages the tournament flow: tournament creation, code display, code copy, joining an existing tournament, playing the active game and displaying the final result.

- `StatsPage` (`client/src/pages/StatsPage.jsx`): fetches and displays public statistics in a table.

- `NotFoundPage` (`client/src/pages/NotFoundPage.jsx`): fallback page for unknown routes.

- `GameBoard` (`client/src/components/GameBoard.jsx`): renders the game grid. It displays water, hit and sunk results. When the game is completed, it also displays the hidden ships that were not found.

- `GameInfo` (`client/src/components/GameInfo.jsx`): displays compact game information such as difficulty, grid size, remaining torpedoes, remaining ships and game status.

- `GameLegend` (`client/src/components/GameLegend.jsx`): displays the legend for the symbols used in the board.

### API Test File

The file `server/test.http` contains example HTTP requests that can be used during development with a REST Client extension to manually test the main API endpoints.

It is not required to run the application, but it is useful to check the API server independently from the React client.

### Screenshot
The following screenshot shows a completed tournament game with the board, game information, shot results and final ship reveal:

![Game screenshot](./img/game-screenshot.png)

### Users Credentials

- `player1@example.com`, password: `password`
- `player2@example.com`, password: `password`
- `player3@example.com`, password: `password`

### Difficulty Configuration

- Easy:
  - label: `Facile`
  - grid: 8x8
  - ships: 5
  - ship sizes: 2-4
  - torpedoes: 22

- Medium:
  - label: `Intermedia`
  - grid: 10x10
  - ships: 7
  - ship sizes: 2-5
  - torpedoes: 34

- Hard:
  - label: `Difficile`
  - grid: 12x12
  - ships: 9
  - ship sizes: 2-5
  - torpedoes: 46

### Design Choices

The server is the authoritative source of the game state. The client sends only the selected cell coordinates, while the server evaluates the shot and returns the public result.

Request input validation is implemented in the Express routes using `express-validator` for basic request shape checks, while game-specific validation is performed in the server-side game logic.

Hidden ship positions are never sent to the client while the game is ongoing. They are included in the response only after the game has been completed.

Active games are stored in server memory because they are temporary state. The database stores only persistent information: users, tournament templates and final tournament results.

Casual games are available only to anonymous users and are never saved in the database.

Tournament games are available only to authenticated users. A tournament code can be reused by different users, but the same user cannot complete the same tournament more than once.

Statistics are not stored in a separate table. They are computed from the final tournament results stored in the `games` table, avoiding duplicated data and inconsistencies.

### Use of AI Tools

I used ChatGPT as a support tool to clarify the assignment requirements, discuss design alternatives, review the code structure and improve comments and documentation.

The generated suggestions were manually reviewed, adapted and tested against the assignment requirements and the implemented project.

---

## Italiano

### Panoramica

Battleship è un progetto accademico individuale full-stack che implementa la battaglia navale, con partite casual anonime, tornei per utenti autenticati e statistiche pubbliche. La versione da portfolio deriva dalla consegna `final`, con account dimostrativi anonimizzati, dipendenze aggiornate e segreto di sessione configurabile.

### Avvio locale

Installa Node.js e npm (una versione compatibile con le dipendenze dei due file `package.json`). Dalla root del repository apri due terminali.

**Backend:**

```sh
cd server
npm ci
node init-db.js
node index.js
```

Le API ascoltano su `http://localhost:3001`. Lo script di inizializzazione ricrea il database locale e azzera i dati esistenti: eseguilo solo alla prima configurazione o per un reset intenzionale. Il file SQLite generato è escluso da Git. È possibile configurare `SESSION_SECRET` tramite l’ambiente; altrimenti viene generato un segreto casuale all’avvio.

**Frontend (secondo terminale, dalla root del repository):**

```sh
cd client
npm ci
npm run dev
```

Apri http://localhost:5173. Le credenziali dimostrative riportate di seguito sono destinate esclusivamente allo sviluppo locale, non alla produzione.

### Route dell’applicazione React

- Route `/`: homepage pubblica. Mostra le regole principali del gioco, le azioni disponibili in base allo stato di autenticazione e il collegamento alle statistiche pubbliche.

- Route `/login`: pagina di login. Permette agli utenti registrati di autenticarsi con email e password.

- Route `/casual`: pagina della modalità casual, disponibile solo agli utenti anonimi. L’utente seleziona una difficoltà e gioca una singola partita. Le partite casual sono temporanee e non vengono salvate nel database né conteggiate nelle statistiche.

- Route `/tournament`: pagina dei tornei, disponibile solo agli utenti autenticati. Permette di creare un torneo, ottenere un codice testuale, partecipare a un torneo esistente tramite codice e giocare sulla relativa griglia.

- Route `/stats`: pagina delle statistiche pubbliche. Mostra per ogni utente registrato e livello di difficoltà le partite di torneo completate, vinte e perse e la percentuale di vittorie.

- Route `*`: route di fallback, usata quando l’URL richiesto non corrisponde ad alcuna route definita.

Il client React non usa parametri URL come `/game/:id`. Le partite attive vengono create tramite chiamate API e gestite nello stato della pagina corrispondente. I parametri URL sono usati soltanto lato API, ad esempio in `POST /api/games/:id/shots`.

### Server API

#### `GET /api/health`

Verifica che il server API sia attivo.

Parametri della richiesta: nessuno.  
Corpo della richiesta: nessuno.

Risposta in caso di successo: `200 OK`.

Corpo della risposta:

```json
{
  "status": "ok"
}
```

---

#### `GET /api/stats`

Restituisce le statistiche pubbliche per tutti gli utenti registrati e tutti i livelli di difficoltà.

Parametri della richiesta: nessuno.  
Corpo della richiesta: nessuno.

Risposta in caso di successo: `200 OK`.

Corpo della risposta: array di oggetti statistici.

Esempio di elemento della risposta:

```json
{
  "userId": 1,
  "name": "Player One",
  "difficulty": "easy",
  "difficultyLabel": "Facile",
  "played": 1,
  "won": 1,
  "lost": 0,
  "winPercentage": 100
}
```

Le statistiche non sono salvate in una tabella separata. Sono calcolate dai risultati finali delle partite di torneo completate nella tabella `games`.

---

#### `POST /api/games/casual`

Crea una nuova partita casual per un utente anonimo.

Parametri della richiesta: nessuno.

Corpo della richiesta:

```json
{
  "difficulty": "easy"
}
```

Risposta in caso di successo: `201 Created`.

Corpo della risposta: un oggetto pubblico della partita. Durante la partita la risposta non contiene le posizioni nascoste delle navi.

Esempio di corpo della risposta:

```json
{
  "id": 1,
  "mode": "casual",
  "difficulty": "easy",
  "gridSize": 8,
  "torpedoesLeft": 22,
  "status": "ongoing",
  "result": null,
  "ships": [
    { "id": 1, "size": 4 },
    { "id": 2, "size": 3 }
  ],
  "shots": []
}
```

Risposte di errore:

- `400 Bad Request` se la difficoltà non è valida.
- `403 Forbidden` se un utente autenticato tenta di avviare una partita casual.
- `500 Internal Server Error` se si verifica un errore lato server.

Le partite casual sono mantenute soltanto nella memoria del server durante il gioco. Non vengono mai salvate nel database.

---

#### `POST /api/tournaments`

Crea un nuovo torneo per un utente autenticato e crea subito una partita attiva per il suo creatore.

Autenticazione richiesta.

Parametri della richiesta: nessuno.

Corpo della richiesta:

```json
{
  "difficulty": "medium"
}
```

Corpo della risposta:

```json
{
  "code": "ABC123",
  "game": {
    "id": 10,
    "mode": "tournament",
    "difficulty": "medium",
    "status": "ongoing"
  }
}
```

Il template del torneo viene salvato nella tabella `tournaments`. La partita attiva resta in memoria server fino al completamento.

Risposta in caso di successo: `201 Created`.

Risposte di errore:

- `400 Bad Request` se la difficoltà non è valida.
- `401 Unauthorized` se l’utente non è autenticato.
- `500 Internal Server Error` se si verifica un errore lato server.

---

#### `POST /api/tournaments/join`

Permette a un utente autenticato di partecipare a un torneo esistente tramite il suo codice.

Autenticazione richiesta.

Parametri della richiesta: nessuno.

Corpo della richiesta:

```json
{
  "code": "ABC123"
}
```

Corpo della risposta:

```json
{
  "code": "ABC123",
  "game": {
    "id": 11,
    "mode": "tournament",
    "difficulty": "medium",
    "status": "ongoing"
  }
}
```

Se l’utente ha già una partita attiva per quel torneo, viene restituita la stessa partita anziché crearne una nuova.

Se l’utente ha già completato una partita per quel torneo, la richiesta viene rifiutata. Ciò impedisce di rigiocare lo stesso torneo dopo aver visto le posizioni finali delle navi.

Risposta in caso di successo: `201 Created`.

Risposte di errore:

- `400 Bad Request` se il codice del torneo è mancante o vuoto.
- `401 Unauthorized` se l’utente non è autenticato.
- `404 Not Found` se il codice del torneo non esiste.
- `409 Conflict` se l’utente ha già completato una partita per quel torneo.
- `500 Internal Server Error` se si verifica un errore lato server.

---

#### `POST /api/games/:id/shots`

Registra un tiro su una cella di una partita attiva.

Parametro della richiesta:

- `id`: identificativo della partita attiva.

Corpo della richiesta:

```json
{
  "row": 2,
  "col": 5
}
```

Risposta in caso di successo: `200 OK`.

Corpo della risposta: l’oggetto pubblico aggiornato della partita.

Durante la partita vengono restituite soltanto informazioni pubbliche. Al completamento la risposta include anche `shipsPositions`, permettendo al client di mostrare tutte le posizioni delle navi come richiesto dalla traccia.

Esempio di frammento della risposta finale:

```json
{
  "status": "completed",
  "result": "won",
  "shipsPositions": [
    {
      "id": 1,
      "size": 4,
      "cells": [
        { "row": 1, "col": 2 },
        { "row": 1, "col": 3 },
        { "row": 1, "col": 4 },
        { "row": 1, "col": 5 }
      ]
    }
  ]
}
```

Risposte di errore:

- `400 Bad Request` se l’identificativo della partita, la riga o la colonna non sono validi.
- `400 Bad Request` se la cella è già stata colpita.
- `400 Bad Request` se la partita è già conclusa.
- `401 Unauthorized` se un utente anonimo tenta di giocare una partita di torneo.
- `403 Forbidden` se un utente autenticato tenta di giocare una partita non propria.
- `403 Forbidden` se un utente autenticato tenta di giocare una partita casual.
- `404 Not Found` se la partita attiva non esiste.
- `500 Internal Server Error` se si verifica un errore lato server.

---

#### `POST /api/sessions`

Autentica un utente registrato tramite la strategia locale di Passport.

Corpo della richiesta:

```json
{
  "username": "player1@example.com",
  "password": "password"
}
```

Risposta in caso di successo: `201 Created`.

Corpo della risposta:

```json
{
  "id": 1,
  "username": "player1@example.com",
  "name": "Player One"
}
```

Risposte di errore:

- `400 Bad Request` se i dati della richiesta non sono validi.
- `401 Unauthorized` se le credenziali non sono valide.
- `500 Internal Server Error` se si verifica un errore lato server.

---

#### `GET /api/sessions/current`

Verifica lo stato di autenticazione corrente.

Parametri della richiesta: nessuno.  
Corpo della richiesta: nessuno.

Risposta in caso di successo: `200 OK`.

Corpo della risposta se l’utente è autenticato:

```json
{
  "authenticated": true,
  "user": {
    "id": 1,
    "username": "player1@example.com",
    "name": "Player One"
  }
}
```

Corpo della risposta se l’utente non è autenticato:

```json
{
  "authenticated": false
}
```

---

#### `DELETE /api/sessions/current`

Disconnette l’utente autenticato corrente.

Autenticazione richiesta.

Parametri della richiesta: nessuno.  
Corpo della richiesta: nessuno.  
Risposta in caso di successo: `200 OK`.  
Corpo della risposta: nessuno.

Risposte di errore:

- `401 Unauthorized` se l’utente non è autenticato.
- `500 Internal Server Error` se si verifica un errore lato server.

### Tabelle del database

Il database contiene soltanto dati persistenti. Le partite attive e i tiri costituiscono stato temporaneo lato server e non sono salvati nel database.

#### `users`

Memorizza gli utenti registrati.

Campi principali:

- `id`
- `username`
- `name`
- `hash`
- `salt`

Le password non sono salvate in chiaro. Per ogni utente il database memorizza un salt e un hash della password.

Il database dimostrativo inizializzato contiene esattamente tre utenti:

- Player One
- Player Two
- Player Three

Due utenti hanno partite di torneo completate utilizzate per le statistiche iniziali. Un utente non ha partite completate.

---

#### `tournaments`

Memorizza i template dei tornei.

Campi principali:

- `id`
- `code`
- `creator_id`
- `difficulty`
- `grid_size`
- `ships_json`
- `created_at`

Ogni torneo ha un codice testuale. Altri utenti autenticati possono usarlo per giocare sulla stessa griglia nascosta.

Il campo `ships_json` memorizza la configurazione nascosta delle navi generata dal server. Le posizioni non sono inviate al client durante la partita.

---

#### `games`

Memorizza soltanto i risultati finali delle partite di torneo completate.

Campi principali:

- `id`
- `user_id`
- `tournament_id`
- `mode`
- `difficulty`
- `grid_size`
- `ships_json`
- `torpedoes_left`
- `status`
- `result`
- `started_at`
- `ended_at`

Le partite casual non sono mai salvate in questa tabella.

Nemmeno le partite di torneo in corso sono salvate nella tabella. Restano in memoria server e vengono inserite in `games` soltanto al completamento con risultato `won` o `lost`.

Il database dimostrativo contiene inizialmente quattro risultati di torneo: due per Player One e due per Player Two. Player Three non ha partite completate.

La pagina delle statistiche è calcolata dai risultati dei tornei completati salvati in questa tabella.

---

#### Memoria temporanea del server: `activeGames`

`activeGames` non è una tabella SQL. È una `Map` JavaScript usata dal backend per conservare le partite attive durante l’esecuzione del server.

Ogni partita attiva contiene:

- identificativo partita
- modalità
- identificativo utente, per le partite di torneo
- identificativo torneo, per le partite di torneo
- difficoltà
- dimensione griglia
- navi nascoste
- siluri rimanenti
- tiri effettuati
- stato e risultato temporanei

Questa scelta mantiene lo stato temporaneo fuori dal database e il server come fonte autorevole. Il client non riceve le posizioni nascoste delle navi prima del completamento della partita.

Quando una partita casual termina, viene rimossa dalla memoria e nulla viene salvato nel database.

Quando una partita di torneo termina, il risultato finale viene inserito nella tabella `games` e la partita attiva viene rimossa dalla memoria.

### Componenti React principali

- `App` (`client/src/App.jsx`): componente radice. Conserva lo stato di autenticazione, verifica la sessione all’avvio, gestisce login/logout e definisce le route React principali.

- `NavigationBar` (`client/src/components/NavigationBar.jsx`): barra di navigazione comune. Mostra azioni diverse a seconda che l’utente sia anonimo o autenticato.

- `HomePage` (`client/src/pages/HomePage.jsx`): homepage pubblica con le regole principali e i collegamenti alle sezioni disponibili.

- `LoginPage` (`client/src/pages/LoginPage.jsx`): pagina di login con form React controllato.

- `CasualPage` (`client/src/pages/CasualPage.jsx`): gestisce il flusso casual: selezione difficoltà, creazione partita, tiri, visualizzazione del risultato e rivelazione finale delle navi.

- `TournamentPage` (`client/src/pages/TournamentPage.jsx`): gestisce il flusso torneo: creazione, visualizzazione e copia del codice, partecipazione a un torneo esistente, gioco della partita attiva e visualizzazione del risultato finale.

- `StatsPage` (`client/src/pages/StatsPage.jsx`): recupera e visualizza le statistiche pubbliche in una tabella.

- `NotFoundPage` (`client/src/pages/NotFoundPage.jsx`): pagina di fallback per route sconosciute.

- `GameBoard` (`client/src/components/GameBoard.jsx`): renderizza la griglia di gioco. Mostra acqua, colpi a segno e navi affondate. Al completamento mostra anche le navi nascoste non individuate.

- `GameInfo` (`client/src/components/GameInfo.jsx`): mostra informazioni sintetiche sulla partita: difficoltà, dimensione della griglia, siluri e navi rimanenti e stato della partita.

- `GameLegend` (`client/src/components/GameLegend.jsx`): mostra la legenda dei simboli utilizzati nella griglia.

### File di test delle API

Il file `server/test.http` contiene esempi di richieste HTTP utilizzabili durante lo sviluppo con un’estensione REST Client per testare manualmente gli endpoint principali.

Non è necessario per eseguire l’applicazione, ma è utile per verificare il server API indipendentemente dal client React.

### Screenshot
Lo screenshot seguente mostra una partita di torneo completata con la griglia, le informazioni di gioco, i risultati dei tiri e la rivelazione finale delle navi:

![Game screenshot](./img/game-screenshot.png)

### Credenziali degli utenti

- `player1@example.com`, password: `password`
- `player2@example.com`, password: `password`
- `player3@example.com`, password: `password`

### Configurazione delle difficoltà

- Facile:
  - etichetta: `Facile`
  - griglia: 8x8
  - navi: 5
  - dimensioni delle navi: 2-4
  - siluri: 22

- Intermedia:
  - etichetta: `Intermedia`
  - griglia: 10x10
  - navi: 7
  - dimensioni delle navi: 2-5
  - siluri: 34

- Difficile:
  - etichetta: `Difficile`
  - griglia: 12x12
  - navi: 9
  - dimensioni delle navi: 2-5
  - siluri: 46

### Scelte progettuali

Il server è la fonte autorevole dello stato del gioco. Il client invia soltanto le coordinate della cella selezionata, mentre il server valuta il tiro e restituisce il risultato pubblico.

La validazione degli input è implementata nelle route Express tramite `express-validator` per i controlli sulla forma delle richieste; la validazione specifica del gioco è svolta dalla logica lato server.

Le posizioni nascoste delle navi non vengono mai inviate al client durante la partita. Sono incluse nella risposta soltanto dopo il completamento.

Le partite attive sono conservate in memoria server perché costituiscono stato temporaneo. Il database contiene soltanto informazioni persistenti: utenti, template dei tornei e risultati finali.

Le partite casual sono disponibili soltanto agli utenti anonimi e non sono mai salvate nel database.

Le partite di torneo sono disponibili soltanto agli utenti autenticati. Il codice può essere riutilizzato da utenti diversi, ma lo stesso utente non può completare lo stesso torneo più di una volta.

Le statistiche non sono salvate in una tabella separata. Sono calcolate dai risultati finali dei tornei nella tabella `games`, evitando duplicazioni e incoerenze.

### Utilizzo di strumenti AI

Ho utilizzato ChatGPT come strumento di supporto per chiarire i requisiti della traccia, discutere alternative progettuali, rivedere la struttura del codice e migliorare commenti e documentazione.

I suggerimenti generati sono stati revisionati manualmente, adattati e testati rispetto ai requisiti della traccia e al progetto implementato.
