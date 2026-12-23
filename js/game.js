(function () {
  'use strict';
  var D = CDR_DATA, S = CDR_SESSION, W = 12, H = 8, rocks = [17, 29, 41, 66, 78];
  var $ = function (id) { return document.getElementById(id); };
  var pending = S.get('cdr_pending_battle', null), units = [], sel = null, over = false, log = 'Sua vez.';

  function add(type, foe, x, y) {
    units.push({ type: type, foe: foe, x: x, y: y, hp: D.units[type].hp, moved: false, acted: false });
  }
  D.army.forEach(function (t, i) { add(t, false, i < 4 ? 1 : 0, i < 4 ? i + 2 : i - 2); });
  var enemy = pending ? pending.enemy : { bandit: 4, enemyArcher: 2 }, n = 0;
  Object.keys(enemy).forEach(function (t) {
    for (var i = 0; i < enemy[t]; i++, n++) add(t, true, 10 + Math.floor(n / 6), 1 + n % 6);
  });

  function at(x, y) { return units.find(function (u) { return u.hp > 0 && u.x === x && u.y === y; }); }
  function gap(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
  function reach(u) {
    var out = [{ x: u.x, y: u.y, d: 0 }], seen = new Set([u.y * W + u.x]);
    for (var h = 0; h < out.length; h++) {
      var p = out[h];
      if (p.d === D.units[u.type].speed) continue;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function (m) {
        var x = p.x + m[0], y = p.y + m[1], k = y * W + x;
        if (x < 0 || y < 0 || x >= W || y >= H || seen.has(k) || rocks.indexOf(k) >= 0 || at(x, y)) return;
        seen.add(k); out.push({ x: x, y: y, d: p.d + 1 });
      });
    }
    return out;
  }
  function canHit(a, b) { return a.foe !== b.foe && b.hp > 0 && gap(a, b) <= D.units[a.type].range; }
  function hit(a, b) {
    var s = D.units[a.type], power = gap(a, b) > 1 ? s.ranged : s.atk;
    var dmg = Math.max(1, power - D.units[b.type].def);
    b.hp -= dmg;
    log = s.name + ' causa ' + dmg + ' em ' + D.units[b.type].name + (b.hp <= 0 ? ', que cai.' : '.');
    check();
  }
  function check() {
    var foes = units.some(function (u) { return u.foe && u.hp > 0; });
    var allies = units.some(function (u) { return !u.foe && u.hp > 0; });
    if (foes && allies) return;
    over = true; sel = null;
    log = foes ? 'Derrota. O bando continua no mapa.' : 'Vitória!';
    if (!pending) return;
    if (!foes) {
      var done = S.get('cdr_cleared_encounters', []);
      if (done.indexOf(pending.encounterId) < 0) done.push(pending.encounterId);
      if (!S.set('cdr_cleared_encounters', done)) log += ' Não foi possível salvar o resultado.';
    }
    S.remove('cdr_pending_battle');
  }
  function enemyTurn() {
    units.filter(function (u) { return u.foe; }).forEach(function (u) {
      if (over || u.hp <= 0) return;
      var targets = units.filter(function (t) { return !t.foe && t.hp > 0; });
      targets.sort(function (a, b) { return gap(u, a) - gap(u, b); });
      if (!canHit(u, targets[0])) {
        var best = reach(u).sort(function (a, b) { return gap(a, targets[0]) - gap(b, targets[0]) || a.d - b.d; })[0];
        u.x = best.x; u.y = best.y;
      }
      var victim = targets.find(function (t) { return canHit(u, t); });
      if (victim) hit(u, victim);
    });
    units.forEach(function (u) { u.moved = u.acted = false; });
  }
  function click(x, y) {
    if (over) return;
    var u = at(x, y);
    if (u && !u.foe) sel = u.acted ? null : u;
    else if (sel && u && canHit(sel, u)) { hit(sel, u); sel && (sel.acted = true); sel = null; }
    else if (sel && !u && !sel.moved && reach(sel).some(function (p) { return p.x === x && p.y === y; })) {
      sel.x = x; sel.y = y; sel.moved = true;
    }
    draw();
  }
  function draw() {
    var board = $('board'), moves = sel && !sel.moved ? reach(sel) : [];
    board.textContent = '';
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) (function (x, y) {
      var b = document.createElement('button'), u = at(x, y);
      if (rocks.indexOf(y * W + x) >= 0) b.className = 'rock';
      if (moves.some(function (p) { return p.x === x && p.y === y; })) b.className = 'can';
      if (u) {
        b.className = (u.foe ? 'foe' : 'ally') + (u === sel ? ' sel' : '') + (u.acted ? ' done' : '') + (sel && canHit(sel, u) ? ' target' : '');
        b.textContent = D.units[u.type].mark + ' ' + u.hp;
        b.title = D.units[u.type].name;
      }
      b.setAttribute('aria-label', (u ? D.units[u.type].name + ', ' + u.hp + ' HP' : 'Tile') + ', coluna ' + (x + 1) + ', linha ' + (y + 1));
      b.onclick = function () { click(x, y); };
      board.appendChild(b);
    })(x, y);
    $('status').textContent = log;
    $('end').disabled = over;
  }
  $('end').onclick = function () { sel = null; log = 'Sua vez.'; enemyTurn(); draw(); };
  $('back').href = S.url('mapa.html');
  draw();
})();