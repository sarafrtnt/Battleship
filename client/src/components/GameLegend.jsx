/*
 * GameLegend mostra la legenda della griglia di Battaglia Navale.
 * Non contiene logica di gioco: serve solo a spiegare all'utente
 * il significato dei simboli usati da GameBoard.
 */
function GameLegend() {
  return (
    <section className="legend-box">
      {/* Contenitore dei simboli mostrati sotto la griglia. */}
      <div className="legend-items">
        {/* Cella in cui il tiro ha prodotto il risultato "water". */}
        <span>🌊 acqua</span>

        {/* Cella appartenente a una nave colpita, ma non ancora affondata. */}
        <span>💥 colpita</span>

        {/* Celle di una nave che è stata completamente affondata. */}
        <span>🚢 affondata</span>

        {/* Parte di nave mostrata solo a partita terminata, se non era stata trovata. */}
        <span>⚓ nave non trovata</span>
      </div>
    </section>
  );
}

export default GameLegend;
