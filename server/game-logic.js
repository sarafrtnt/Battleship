/*
 * Logica pura del gioco Battaglia Navale.
 *
 * Questo file NON conosce Express, il database, le sessioni o React.
 * Si occupa solo delle regole del gioco:
 * - generazione casuale delle navi;
 * - controllo del vincolo di non adiacenza;
 * - controllo delle celle dentro la griglia;
 * - valutazione di un tiro: acqua, colpito, affondato;
 * - verifica della vittoria, cioe' tutte le navi affondate.
 *
 * Tenere queste funzioni separate dal DAO rende il codice piu' chiaro:
 * game-dao.js gestisce lo stato della partita, mentre questo file gestisce
 * le regole matematiche/logiche della griglia.
 */

/*
 * Restituisce un intero casuale compreso tra min e max, estremi inclusi.
 * Serve per scegliere dimensioni casuali delle navi e coordinate iniziali.
 */
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/*
 * Converte una cella (row, col) in una stringa univoca.
 * La stringa viene usata come chiave dentro Set, per controllare velocemente
 * se una cella e' gia' occupata o se e' vicina a una nave esistente.
 */
function cellKey(row, col) {
  return `${row}-${col}`;
}

/*
 * Crea l'elenco delle dimensioni delle navi per una difficolta'.
 *
 * La traccia richiede che, per ogni livello, il numero di navi sia fisso,
 * mentre le dimensioni appartengano a un intervallo. Qui prendiamo prima
 * una nave per ogni dimensione dell'intervallo, poi completiamo con valori
 * casuali finche' raggiungiamo shipCount.
 *
 * Alla fine ordiniamo in modo decrescente: piazzare prima le navi grandi
 * riduce la probabilita' di fallire il posizionamento, perche' le navi grandi
 * sono piu' difficili da inserire in una griglia gia' occupata.
 */
function createShipSizes(config) {
  const sizes = [];

  for (let size = config.shipSizeMin; size <= config.shipSizeMax; size += 1) {
    if (sizes.length < config.shipCount) {
      sizes.push(size);
    }
  }

  while (sizes.length < config.shipCount) {
    sizes.push(randomInt(config.shipSizeMin, config.shipSizeMax));
  }

  return sizes.sort((a, b) => b - a);
}

/*
 * Data una cella iniziale, una dimensione e un orientamento, costruisce
 * l'elenco delle celle occupate da una nave.
 *
 * Se l'orientamento e' horizontal, aumenta la colonna.
 * Se l'orientamento e' vertical, aumenta la riga.
 */
function createShipCells(row, col, size, orientation) {
  const cells = [];

  for (let i = 0; i < size; i += 1) {
    if (orientation === 'horizontal') {
      cells.push({ row: row, col: col + i });
    } else {
      cells.push({ row: row + i, col: col });
    }
  }

  return cells;
}

/*
 * Verifica se una nave puo' essere posizionata.
 *
 * Per ogni cella della nuova nave controlla anche le otto celle vicine
 * usando deltaRow e deltaCol da -1 a 1. In questo modo impediamo:
 * - sovrapposizione tra navi;
 * - adiacenza verticale/orizzontale;
 * - adiacenza diagonale.
 *
 * Questo soddisfa il vincolo della traccia secondo cui tra due navi deve
 * esserci sempre almeno una cella d'acqua libera.
 */
function canPlaceShip(cells, occupiedCells) {
  for (const cell of cells) {
    for (let deltaRow = -1; deltaRow <= 1; deltaRow += 1) {
      for (let deltaCol = -1; deltaCol <= 1; deltaCol += 1) {
        const nearRow = cell.row + deltaRow;
        const nearCol = cell.col + deltaCol;

        if (occupiedCells.has(cellKey(nearRow, nearCol))) {
          return false;
        }
      }
    }
  }

  return true;
}

/*
 * Prova a posizionare una singola nave nella griglia.
 *
 * L'orientamento e' scelto casualmente tra horizontal e vertical.
 * Le coordinate iniziali sono scelte in modo che la nave resti sempre
 * dentro la griglia: maxRow e maxCol dipendono da orientamento e dimensione.
 *
 * Se trova una posizione valida, aggiorna occupiedCells e restituisce la nave.
 * Se dopo maxAttempts non trova spazio, restituisce false: sara' generateShips
 * a riprovare la costruzione dell'intera griglia da zero.
 */
function placeOneShip(size, gridSize, occupiedCells) {
  const maxAttempts = 300;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const orientation = Math.random() < 0.5 ? 'horizontal' : 'vertical';

    const maxRow = orientation === 'horizontal' ? gridSize - 1 : gridSize - size;
    const maxCol = orientation === 'horizontal' ? gridSize - size : gridSize - 1;

    const row = randomInt(0, maxRow);
    const col = randomInt(0, maxCol);

    const cells = createShipCells(row, col, size, orientation);

    if (canPlaceShip(cells, occupiedCells)) {
      for (const cell of cells) {
        occupiedCells.add(cellKey(cell.row, cell.col));
      }

      return {
        size: size,
        orientation: orientation,
        cells: cells,
      };
    }
  }

  return false;
}

/*
 * Genera tutte le navi di una partita.
 *
 * A ogni tentativo riparte da una griglia vuota, crea le dimensioni delle
 * navi e prova a posizionarle una per una. Se riesce a piazzare tutte le
 * navi richieste dalla difficolta', restituisce l'array completo.
 *
 * Se un tentativo fallisce, non conserva una griglia parziale: riparte da
 * zero. Questo evita configurazioni incomplete o non valide.
 */
export function generateShips(config) {
  const maxBoardAttempts = 300;

  for (let attempt = 0; attempt < maxBoardAttempts; attempt += 1) {
    const occupiedCells = new Set();
    const ships = [];
    const shipSizes = createShipSizes(config);

    for (let i = 0; i < shipSizes.length; i += 1) {
      const ship = placeOneShip(shipSizes[i], config.gridSize, occupiedCells);

      if (!ship) {
        break;
      }

      ships.push({
        id: i + 1,
        ...ship,
      });
    }

    if (ships.length === config.shipCount) {
      return ships;
    }
  }

  throw new Error('Unable to place ships');
}

/*
 * Restituisce solo le informazioni pubbliche sulle navi.
 *
 * Durante la partita il client deve conoscere quante navi ci sono e le loro
 * dimensioni, ma non deve conoscere le posizioni. Per questo vengono inviati
 * solo id e size, senza cells e senza orientation.
 */
export function getShipsPublicInfo(ships) {
  return ships.map((ship) => ({
    id: ship.id,
    size: ship.size,
  }));
}

/*
 * Controlla che una cella sia valida per una griglia gridSize x gridSize.
 *
 * Le coordinate partono da 0, quindi devono essere comprese tra 0 e
 * gridSize - 1. Il controllo Number.isInteger evita coordinate decimali
 * o valori non numerici convertiti male.
 */
export function isInsideGrid(row, col, gridSize) {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < gridSize &&
    col >= 0 &&
    col < gridSize
  );
}

/*
 * Verifica se una cella e' gia' stata bersagliata in precedenza.
 * Serve a impedire che un giocatore lanci due siluri sulla stessa cella.
 */
export function isAlreadyShot(shots, row, col) {
  return shots.some((shot) => shot.row === row && shot.col === col);
}

/*
 * Cerca la nave che occupa una certa cella.
 *
 * Se nessuna nave contiene quella cella, restituisce undefined.
 * evaluateShot usera' questo risultato per distinguere acqua da colpito.
 */
function findShipAtCell(ships, row, col) {
  return ships.find((ship) =>
    ship.cells.some((cell) => cell.row === row && cell.col === col)
  );
}

/*
 * Controlla se una nave e' affondata.
 *
 * Costruisce l'insieme delle celle colpite considerando i tiri con risultato
 * hit o sunk. Una nave e' affondata solo se tutte le sue celle sono presenti
 * in questo insieme.
 */
function isShipSunk(ship, shotsAfterCurrentShot) {
  const hitCells = new Set();

  for (const shot of shotsAfterCurrentShot) {
    if (shot.result === 'hit' || shot.result === 'sunk') {
      hitCells.add(cellKey(shot.row, shot.col));
    }
  }

  return ship.cells.every((cell) => hitCells.has(cellKey(cell.row, cell.col)));
}

/*
 * Valuta un tiro del giocatore.
 *
 * Questa funzione non modifica direttamente lo stato della partita: riceve
 * navi e tiri precedenti, calcola il risultato e lo restituisce. Sara'
 * game-dao.js ad aggiornare l'array dei tiri e i siluri rimasti.
 *
 * Possibili risultati:
 * - water: la cella e' acqua;
 * - hit: la cella contiene una nave, ma non e' l'ultima cella mancante;
 * - sunk: la cella colpisce e completa l'affondamento della nave.
 */
export function evaluateShot(ships, previousShots, row, col) {
  if (isAlreadyShot(previousShots, row, col)) {
    throw new Error('Cell already targeted');
  }

  const ship = findShipAtCell(ships, row, col);

  if (!ship) {
    return {
      result: 'water',
      shipId: null,
    };
  }

  const temporaryShots = [
    ...previousShots,
    {
      row: row,
      col: col,
      result: 'hit',
      shipId: ship.id,
    },
  ];

  if (isShipSunk(ship, temporaryShots)) {
    return {
      result: 'sunk',
      shipId: ship.id,
    };
  }

  return {
    result: 'hit',
    shipId: ship.id,
  };
}

/*
 * Verifica se tutte le navi sono state affondate.
 *
 * game-dao.js usa questa funzione dopo ogni tiro per decidere se la partita
 * deve terminare con risultato won.
 */
export function areAllShipsSunk(ships, shots) {
  return ships.every((ship) => isShipSunk(ship, shots));
}
