(function (root) {
  'use strict';
  root.CDR_SESSION = {
    get: function (k, def) {
      try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? def : v; } catch (e) { return def; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    },
    remove: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    url: function (page) { return page + location.search; } // mantém ?sala= e ?seed=
  };
})(window);