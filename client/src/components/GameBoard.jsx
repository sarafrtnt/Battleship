/*
 * GameBoard visualizza la griglia della partita.
 * Riceve dal componente pagina l'oggetto game, la funzione onShoot e un flag disabled.
 * Non conosce le posizioni delle navi durante la partita: usa solo le informazioni pubbliche
 * ricevute dal server. Le posizioni complete delle navi vengono usate solo quando la partita
 * e' terminata, per rispettare il requisito anti-imbroglio della traccia.
 */
function GameBoard(props) {
  // Se game.shots non e' ancora disponibile, uso un array vuoto per evitare errori.
  // In pratica, shots contiene tutti i tiri gia' effettuati e restituiti dal server.
  const shots = props.game.shots || [];

  // Cerca se una specifica cella e' gia' stata colpita.
  // Restituisce l'oggetto shot se esiste, altrimenti undefined.
  const getShot = (row, col) => {
    return shots.find((shot) => shot.row === row && shot.col === col);
  };

  // Costruisce l'insieme degli id delle navi gia' affondate.
  // Serve per mostrare come affondate tutte le celle gia' colpite di quella nave.
  const getSunkShipIds = () => {
    const sunkShipIds = new Set();

    for (const shot of shots) {
      if (shot.result === 'sunk') {
        sunkShipIds.add(shot.shipId);
      }
    }

    return sunkShipIds;
  };

  // Cerca se, a fine partita, una cella contiene una nave.
  // Durante la partita props.game.shipsPositions non esiste, quindi la funzione restituisce false.
  const getShipAtCell = (row, col) => {
    if (!props.game.shipsPositions) {
      return false;
    }

    return props.game.shipsPositions.find((ship) =>
      ship.cells.some((cell) => cell.row === row && cell.col === col)
    );
  };

  // Decide il contenuto testuale/grafico di una cella della griglia.
  // I simboli sono solo rappresentazione grafica: la logica del risultato arriva dal server.
  const renderCellContent = (row, col, sunkShipIds) => {
    const shot = getShot(row, col);

    if (shot) {
      if (shot.result === 'water') {
        return '🌊';
      }

      if (sunkShipIds.has(shot.shipId)) {
        return '🚢';
      }

      return '💥';
    }

    // Le navi non trovate vengono mostrate solo quando la partita e' completata.
    if (props.game.status === 'completed' && getShipAtCell(row, col)) {
      return '⚓';
    }

    return '';
  };

  // Decide le classi CSS della cella in base al suo stato.
  // La classe determina colore e stile: acqua, colpito, affondata o nave rivelata a fine partita.
  const getCellClassName = (row, col, sunkShipIds) => {
    const shot = getShot(row, col);
    const classes = ['board-cell'];

    if (shot) {
      if (shot.result === 'water') {
        classes.push('water');
      } else if (sunkShipIds.has(shot.shipId)) {
        classes.push('sunk');
      } else {
        classes.push('hit');
      }
    } else if (props.game.status === 'completed' && getShipAtCell(row, col)) {
      classes.push('hidden-ship');
    }

    return classes.join(' ');
  };

  // Calcolo una sola volta gli id delle navi affondate prima del render della griglia.
  const sunkShipIds = getSunkShipIds();

  return (
    <div className="board">
      {/* Creo tante righe quante indicate da game.gridSize. */}
      {Array.from({ length: props.game.gridSize }).map((_, row) => (
        <div className="board-row" key={row}>
          {/* Per ogni riga creo tante celle quante indicate da game.gridSize. */}
          {Array.from({ length: props.game.gridSize }).map((_, col) => {
            const shot = getShot(row, col);

            return (
              <button
                type="button"
                className={getCellClassName(row, col, sunkShipIds)}
                key={`${row}-${col}`}
                onClick={() => props.onShoot(row, col)}
                disabled={
                  props.disabled ||
                  shot !== undefined ||
                  props.game.status === 'completed'
                }
              >
                {renderCellContent(row, col, sunkShipIds)}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default GameBoard;
