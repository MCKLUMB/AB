(function (root, factory) { root.CDR_SMART_MAP = factory(); })(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var WIDTH = 314, HEIGHT = 250, TOTAL = WIDTH * HEIGHT, KEY = 'cdr_custom_world_v1';
  var T = { WATER: 0, GRASS: 1, ROAD: 2, FOREST: 3, HILL: 4, MOUNTAIN: 5 };
  var COST = [0, 2, 1, 3, 4, 0]; // PA; 0 = bloqueado
  var COLORS = [[46,94,138],[104,143,70],[181,154,106],[47,91,52],[140,122,76],[112,108,104]];

  function hash(x, y, seed) {
    var h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, seed) {
    var xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    var a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, seed) {
    var s = 0, amp = 0.5, f = 1 / 48;
    for (var o = 0; o < 4; o++, amp /= 2, f *= 2) s += amp * noise(x * f, y * f, seed + o);
    return s / 0.9375;
  }
  function grassVariant(x, y, seed) { return 1 + Math.floor(hash(x, y, seed) * 3); }

  function create(seed) {
    return { width: WIDTH, height: HEIGHT, seed: seed | 0, terrain: new Uint8Array(TOTAL),
      owner: new Uint8Array(TOTAL), locked: new Uint8Array(TOTAL), settlements: [], kingdoms: [] };
  }

  // Único método que usa DOM.
  function importFromImage(world, img) {
    var c = document.createElement('canvas'); c.width = WIDTH; c.height = HEIGHT;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0, WIDTH, HEIGHT);
    var px = g.getImageData(0, 0, WIDTH, HEIGHT).data;
    for (var i = 0; i < TOTAL; i++) {
      var best = 0, bd = Infinity;
      for (var t = 0; t < 6; t++) {
        var dr = px[i*4] - COLORS[t][0], dg = px[i*4+1] - COLORS[t][1], db = px[i*4+2] - COLORS[t][2];
        var d = dr*dr + dg*dg + db*db;
        if (d < bd) { bd = d; best = t; }
      }
      world.terrain[i] = best; world.locked[i] = 1;
    }
    world.owner.fill(0); world.settlements = [];
  }

  function smoothTerrain(world, passes) {
    for (var p = 0; p < (passes || 2); p++) {
      var src = world.terrain.slice();
      for (var y = 1; y < HEIGHT - 1; y++) for (var x = 1; x < WIDTH - 1; x++) {
        var i = y * WIDTH + x;
        if (world.locked[i] || src[i] === T.ROAD) continue;
        var n = [0,0,0,0,0,0];
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) if (dx || dy) n[src[i + dy * WIDTH + dx]]++;
        for (var t = 0; t < 6; t++) if (t !== T.ROAD && n[t] >= 5) world.terrain[i] = t;
      }
    }
  }

  function neighbors(i) {
    var x = i % WIDTH, out = [];
    if (x > 0) out.push(i - 1);
    if (x < WIDTH - 1) out.push(i + 1);
    if (i >= WIDTH) out.push(i - WIDTH);
    if (i < TOTAL - WIDTH) out.push(i + WIDTH);
    return out;
  }

  // Dijkstra com heap: do ponto "from" até qualquer tile em "goals".
  function road(world, from, goals) {
    var dist = new Float64Array(TOTAL).fill(Infinity), prev = new Int32Array(TOTAL).fill(-1), heap = [[0, from]];
    dist[from] = 0;
    function push(e) {
      var k = heap.push(e) - 1;
      while (k && heap[(k-1) >> 1][0] > e[0]) { heap[k] = heap[(k-1) >> 1]; k = (k-1) >> 1; }
      heap[k] = e;
    }
    function pop() {
      var top = heap[0], e = heap.pop(), k = 0, c;
      if (heap.length) {
        while ((c = 2*k + 1) < heap.length) {
          if (c + 1 < heap.length && heap[c+1][0] < heap[c][0]) c++;
          if (heap[c][0] >= e[0]) break;
          heap[k] = heap[c]; k = c;
        }
        heap[k] = e;
      }
      return top;
    }
    while (heap.length) {
      var cur = pop(), i = cur[1];
      if (cur[0] > dist[i]) continue;
      if (goals.has(i)) { for (var j = i; j !== -1; j = prev[j]) world.terrain[j] = T.ROAD; return true; }
      neighbors(i).forEach(function (n) {
        var cost = COST[world.terrain[n]], d = dist[i] + cost;
        if (cost && d < dist[n]) { dist[n] = d; prev[n] = i; push([d, n]); }
      });
    }
    return false; // separadas por água ou montanha
  }

  function smartComplete(world, options) {
    var opt = options || {}, seed = world.seed, x, y, i;
    for (y = 0; y < HEIGHT; y++) for (x = 0; x < WIDTH; x++) {
      i = y * WIDTH + x;
      if (world.locked[i]) continue;
      var e = fbm(x, y, seed);
      world.terrain[i] = e < 0.42 ? T.WATER : e > 0.73 ? T.MOUNTAIN : e > 0.64 ? T.HILL : T.GRASS;
      if (world.terrain[i] === T.GRASS && fbm(x, y, seed + 101) > 0.58) world.terrain[i] = T.FOREST;
    }
    smoothTerrain(world, 2);

    var list = world.settlements.filter(function (s) { return !s.auto; });
    var min = opt.capitals || 4;
    if (list.length < 2) {
      for (var k = 0; k < 4000 && list.length < min; k++) {
        x = Math.floor(hash(k, 1, seed) * WIDTH); y = Math.floor(hash(k, 2, seed) * HEIGHT);
        if (world.terrain[y * WIDTH + x] !== T.GRASS) continue;
        if (list.some(function (s) { return Math.hypot(s.x - x, s.y - y) < 60; })) continue;
        list.push({ x: x, y: y, name: 'Capital ' + (list.length + 1), type: 'capital', auto: true });
      }
    }
    world.settlements = list;
    world.kingdoms = list.map(function (s, n) { return { id: n + 1, name: s.name }; });

    for (i = 0; i < TOTAL; i++) {
      var owner = 0, bd = Infinity;
      if (world.terrain[i] !== T.WATER) list.forEach(function (s, n) {
        var d = Math.pow(s.x - i % WIDTH, 2) + Math.pow(s.y - Math.floor(i / WIDTH), 2);
        if (d < bd) { bd = d; owner = n + 1; }
      });
      world.owner[i] = owner;
    }

    var linked = new Set();
    list.forEach(function (s, n) {
      var at = s.y * WIDTH + s.x;
      if (n && road(world, at, linked)) linked.add(at);
      if (!n) linked.add(at);
    });
    return world;
  }

  function toB64(a) {
    var s = '';
    for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
    return btoa(s);
  }
  function fromB64(b) {
    var s = atob(b);
    if (s.length !== TOTAL) throw new Error('Tamanho de mapa inválido');
    var a = new Uint8Array(TOTAL);
    for (var i = 0; i < TOTAL; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function exportWorldJson(w) {
    return JSON.stringify({ width: WIDTH, height: HEIGHT, seed: w.seed, terrainB64: toB64(w.terrain),
      ownerB64: toB64(w.owner), lockedB64: toB64(w.locked), settlements: w.settlements,
      kingdoms: w.kingdoms, savedAt: Date.now() });
  }
  function importWorldJson(text) {
    var d = JSON.parse(text);
    if (d.width !== WIDTH || d.height !== HEIGHT) throw new Error('O mapa precisa ser 314×250');
    var w = create(d.seed);
    w.terrain = fromB64(d.terrainB64); w.owner = fromB64(d.ownerB64);
    if (d.lockedB64) w.locked = fromB64(d.lockedB64);
    if (w.terrain.some(function (t) { return t > 5; })) throw new Error('Terreno desconhecido');
    w.settlements = d.settlements || []; w.kingdoms = d.kingdoms || [];
    return w;
  }
  function saveToLocalStorage(w) {
    try { localStorage.setItem(KEY, exportWorldJson(w)); return true; } catch (e) { return false; }
  }
  function loadFromLocalStorage() {
    try { var s = localStorage.getItem(KEY); return s ? importWorldJson(s) : null; } catch (e) { return null; }
  }

  return { WIDTH: WIDTH, HEIGHT: HEIGHT, TOTAL_TILES: TOTAL, STORAGE_KEY: KEY, TERRAIN: T, COST: COST,
    COLORS: COLORS, grassVariant: grassVariant, create: create, importFromImage: importFromImage,
    smoothTerrain: smoothTerrain, smartComplete: smartComplete, saveToLocalStorage: saveToLocalStorage,
    loadFromLocalStorage: loadFromLocalStorage, exportWorldJson: exportWorldJson, importWorldJson: importWorldJson };
});
