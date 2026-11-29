function GameInfo(props) {
  // Traduce gli identificativi tecnici usati dal backend in etichette leggibili.
  // Il server usa valori stabili in inglese ('easy', 'medium', 'hard'), mentre
  // l'interfaccia mostra le etichette richieste dall'applicazione in italiano.
  const difficultyLabels = {
    easy: 'Facile',
    medium: 'Intermedia',
    hard: 'Difficile',
  };

  // Calcola quali navi non sono ancora state affondate.
  // Il server invia in props.game.ships solo informazioni pubbliche sulle navi
  // (id e size), quindi questo componente può mostrare quante navi restano e le
  // loro dimensioni senza conoscere le posizioni segrete nella griglia.
  const getRemainingShips = () => {
    const sunkShipIds = new Set();

    // Ogni volta che il backend restituisce un tiro con result === 'sunk',
    // significa che la nave con quell'id è stata completamente affondata.
    for (const shot of props.game.shots) {
      if (shot.result === 'sunk') {
        sunkShipIds.add(shot.shipId);
      }
    }

    // Restano solo le navi il cui id non compare nell'insieme delle navi affondate.
    return props.game.ships.filter((ship) => !sunkShipIds.has(ship.id));
  };

  const remainingShips = getRemainingShips();

  return (
    <section className="game-info">
      {/* Campo opzionale: resta supportato se una pagina vuole mostrare il codice
          dentro GameInfo. Nel flusso torneo attuale il codice viene mostrato da
          TournamentPage in una barra dedicata. */}
      {props.code ? (
        <div className="game-stat">
          <span>Codice</span>
          <strong>{props.code}</strong>
        </div>
      ) : false}

      {/* Difficoltà della partita: l'identificativo tecnico viene convertito in label. */}
      <div className="game-stat">
        <span>Difficoltà</span>
        <strong>{difficultyLabels[props.game.difficulty]}</strong>
      </div>

      {/* Dimensione della griglia NxN, scelta dal server in base alla difficoltà. */}
      <div className="game-stat">
        <span>Griglia</span>
        <strong>
          {props.game.gridSize} x {props.game.gridSize}
        </strong>
      </div>

      {/* Siluri rimanenti. Il valore arriva dal server ed è aggiornato dopo ogni tiro. */}
      <div className="game-stat">
        <span>Siluri</span>
        <strong>{props.game.torpedoesLeft}</strong>
      </div>

      {/* Numero e dimensioni delle navi non ancora affondate.
          Questo soddisfa la richiesta della traccia di mostrare le navi presenti
          e le loro dimensioni, senza rivelare la posizione delle navi. */}
      <div className="game-stat game-stat-wide">
        <span>Navi rimaste</span>
        <strong>
          {remainingShips.length === 0
            ? '0'
            : `${remainingShips.length} navi · ${remainingShips
                .map((ship) => ship.size)
                .join(', ')}`}
        </strong>
      </div>

      {/* Stato sintetico della partita, utile per capire se si può ancora giocare. */}
      <div className="game-stat">
        <span>Stato</span>
        <strong>
          {props.game.status === 'ongoing' ? 'In corso' : 'Terminata'}
        </strong>
      </div>
    </section>
  );
}

export default GameInfo;
