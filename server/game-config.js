// Configurazione centrale dei livelli di difficolta' del gioco.
// Tutti i file che devono conoscere dimensione griglia, numero di navi,
// dimensione minima/massima delle navi e numero di siluri passano da qui.
// In questo modo i valori non sono duplicati nel codice e sono piu' facili
// da spiegare e modificare.
const DIFFICULTIES = {
  // Livello facile: griglia piu' piccola, meno navi e meno siluri.
  // I valori rispettano i vincoli della traccia:
  // griglia tra 5x5 e 15x15, numero navi tra 4 e 20,
  // dimensione navi tra 2 e 5.
  easy: {
    label: 'Facile',
    gridSize: 8,
    shipCount: 5,
    shipSizeMin: 2,
    shipSizeMax: 4,
    torpedoes: 22,
  },

  // Livello intermedio: griglia e numero di navi maggiori rispetto al facile.
  // La label e' quella mostrata all'utente, mentre l'id tecnico resta "medium".
  medium: {
    label: 'Intermedia',
    gridSize: 10,
    shipCount: 7,
    shipSizeMin: 2,
    shipSizeMax: 5,
    torpedoes: 34,
  },

  // Livello difficile: griglia piu' grande e piu' navi.
  // Anche qui le dimensioni delle navi restano nell'intervallo ammesso 2-5.
  hard: {
    label: 'Difficile',
    gridSize: 12,
    shipCount: 9,
    shipSizeMin: 2,
    shipSizeMax: 5,
    torpedoes: 46,
  },
};

// Restituisce la configurazione completa di una difficolta'.
// Viene usata dal backend quando deve generare navi, creare partite,
// inizializzare tornei o conoscere quanti siluri assegnare.
export function getDifficultyConfig(difficulty) {
  const config = DIFFICULTIES[difficulty];

  // Se la difficolta' non esiste, viene lanciato un errore.
  // Normalmente questo caso viene gia' intercettato da express-validator
  // in index.js, ma il controllo qui rende il modulo robusto anche se
  // venisse usato direttamente da altri file.
  if (!config) {
    throw new Error('Invalid difficulty');
  }

  return config;
}

// Restituisce tutte le difficolta' in formato array.
// Questo formato e' piu' comodo per costruire statistiche, select e tabelle,
// perche' si puo' ciclare con for...of o map.
export function getDifficulties() {
  return Object.entries(DIFFICULTIES).map(([id, config]) => ({
    id: id,
    label: config.label,
    gridSize: config.gridSize,
    shipCount: config.shipCount,
    shipSizeMin: config.shipSizeMin,
    shipSizeMax: config.shipSizeMax,
    torpedoes: config.torpedoes,
  }));
}

// Controlla se una stringa corrisponde a una difficolta' esistente.
// Viene usata nelle route Express per validare i dati ricevuti dal client.
export function isValidDifficulty(difficulty) {
  return Object.hasOwn(DIFFICULTIES, difficulty);
}
