(function (root, factory) { root.CDR_FORMATIONS = factory(); })(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var LIST = { linhas: { name: '2 Linhas', width: 10 }, fileira: { name: 'Fileira', width: 20 },
    bloco: { name: 'Bloco', width: 5 }, coluna: { name: 'Coluna', width: 2 },
    fila: { name: 'Fila Única', width: 1 }, cunha: { name: 'Cunha', width: 7, rows: [1, 3, 5, 7, 4] } };

  // x = lateral, y = profundidade (0 = frente)
  function slots(id, count, width) {
    var f = LIST[id], rows = width ? null : f.rows, out = [], w = width || f.width;
    for (var y = 0; out.length < count; y++) {
      var n = Math.min(rows ? rows[y] : w, count - out.length), full = rows ? rows[y] : w;
      for (var x = 0; x < n; x++) out.push({ x: x - Math.floor(full / 2), y: y });
    }
    return out;
  }
  function rotate(s, dir) { // 0 norte, 1 leste, 2 sul, 3 oeste
    var x = s.x, y = s.y;
    for (var i = 0; i < (dir & 3); i++) { var t = x; x = -y; y = t; }
    return { x: x, y: y };
  }
  // verde = cabe, ambar = comprimida, vermelho = bloqueada
  function plan(id, anchor, dir, count, passable) {
    count = Math.min(count, 20);
    function attempt(width) {
      var cells = slots(id, count, width).map(function (s) {
        var r = rotate(s, dir); return { x: anchor.x + r.x, y: anchor.y + r.y };
      });
      return cells.every(function (c) { return passable(c.x, c.y); }) ? cells : null;
    }
    var cells = attempt();
    if (cells) return { status: 'verde', cells: cells };
    for (var w = Math.min(LIST[id].width, count) - 1; w >= 1; w--)
      if ((cells = attempt(w))) return { status: 'ambar', cells: cells, width: w };
    return { status: 'vermelho', cells: [] };
  }
  function scatter(squad) { squad.scattered = true; return squad; }
  // Cada unidade anda no máximo 1 tile por chamada em direção à sua vaga (sem teleporte).
  function regroup(squad, cells, passable) {
    var used = new Set(squad.units.map(function (u) { return u.x + ',' + u.y; }));
    squad.units.forEach(function (u, i) {
      var c = cells[i];
      if (!c) return;
      var dx = Math.sign(c.x - u.x), dy = Math.sign(c.y - u.y);
      [[dx, 0], [0, dy]].some(function (m) {
        var x = u.x + m[0], y = u.y + m[1];
        if ((!m[0] && !m[1]) || used.has(x + ',' + y) || !passable(x, y)) return false;
        used.delete(u.x + ',' + u.y); used.add(x + ',' + y); u.x = x; u.y = y; return true;
      });
    });
    squad.scattered = !squad.units.every(function (u, i) { return cells[i] && u.x === cells[i].x && u.y === cells[i].y; });
    return squad;
  }

  function runTests() {
    var open = function () { return true; }, narrow = function (x) { return x === 0 || x === -1; };
    var tests = [
      ['6 formações com 20 vagas únicas', Object.keys(LIST).every(function (id) {
        return new Set(slots(id, 20).map(function (s) { return s.x + ',' + s.y; })).size === 20; })],
      ['campo aberto fica verde', plan('bloco', { x: 0, y: 0 }, 0, 20, open).status === 'verde'],
      ['passagem de 2 tiles comprime', plan('linhas', { x: 0, y: 0 }, 0, 20, narrow).width === 2],
      ['sem espaço fica vermelho', plan('fila', { x: 0, y: 0 }, 0, 20, function () { return false; }).status === 'vermelho'],
      ['reagrupar anda 1 tile', regroup(scatter({ units: [{ x: 0, y: 0 }] }), [{ x: 3, y: 0 }], open).units[0].x === 1]
    ];
    return tests.map(function (t) { return { name: t[0], ok: !!t[1] }; });
  }

  return { LIST: LIST, slots: slots, rotate: rotate, plan: plan, scatter: scatter, regroup: regroup, runTests: runTests };
});