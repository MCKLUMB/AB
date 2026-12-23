(function (root) {
  root.CDR_DATA = {
    units: {
      shield: { name: 'Escudeiro', mark: 'E', hp: 22, atk: 6, ranged: 0, def: 4, range: 1, speed: 4 },
      sword: { name: 'Espadachim', mark: 'S', hp: 18, atk: 10, ranged: 0, def: 2, range: 1, speed: 5 },
      archer: { name: 'Arqueiro', mark: 'A', hp: 12, atk: 3, ranged: 8, def: 1, range: 5, speed: 5 },
      hero: { name: 'Herói', mark: 'H', hp: 45, atk: 12, ranged: 0, def: 5, range: 1, speed: 5 },
      bandit: { name: 'Bandido', mark: 'B', hp: 15, atk: 7, ranged: 0, def: 1, range: 1, speed: 4 },
      enemyArcher: { name: 'Arq. Inimigo', mark: 'R', hp: 11, atk: 2, ranged: 6, def: 1, range: 5, speed: 4 }
    },
    army: ['hero', 'shield', 'shield', 'sword', 'sword', 'archer', 'archer']
  };
})(window);

// Aplica ao herói da batalha a ficha criada em partida.html.
(function (root) {
  try {
    var s = JSON.parse(localStorage.getItem('cdr_active_session'));
    var h = root.CDR_DATA.units.hero;
    if (!s || !s.stats) return;
    h.name = s.name; h.hp = s.stats.hp; h.atk = s.stats.atk; h.def = s.stats.def; h.speed = Math.round(s.stats.speed);
  } catch (e) {}
})(window);
