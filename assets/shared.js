/* DevTech Labs classroom tools — shared class list + pure logic.
   Privacy: names live ONLY in this browser's localStorage.
   Nothing here sends data anywhere. */
(function (global) {
  "use strict";

  var NAMES_KEY = "devtech.class.names.v1";
  var APART_KEY = "devtech.class.keepApart.v1";

  /* ---------- pure logic (also unit-tested in Node) ---------- */

  function parseNames(text) {
    if (!text) return [];
    var seen = {};
    var out = [];
    String(text).split(/\r?\n/).forEach(function (line) {
      var name = line.replace(/\s+/g, " ").trim();
      if (!name) return;
      var key = name.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      out.push(name);
    });
    return out;
  }

  function parseKeepApart(text, names) {
    var lookup = {};
    (names || []).forEach(function (n) { lookup[n.toLowerCase()] = n; });
    var pairs = [];
    var unknown = [];
    if (!text) return { pairs: pairs, unknown: unknown };
    String(text).split(/\r?\n/).forEach(function (line) {
      var parts = line.split(/[,\t;]|\s+and\s+|\s*\+\s*/i)
        .map(function (s) { return s.replace(/\s+/g, " ").trim(); })
        .filter(Boolean);
      if (parts.length < 2) return;
      var a = lookup[parts[0].toLowerCase()];
      var b = lookup[parts[1].toLowerCase()];
      if (!a) unknown.push(parts[0]);
      if (!b) unknown.push(parts[1]);
      if (a && b && a !== b) pairs.push([a, b]);
    });
    return { pairs: pairs, unknown: unknown };
  }

  function randomInt(max) {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      var limit = Math.floor(4294967296 / max) * max;
      var buf = new Uint32Array(1);
      do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
      return buf[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randomInt(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function groupCountFor(names, mode, value) {
    var n = names.length;
    if (n === 0) return 0;
    value = Math.max(1, Math.floor(value) || 1);
    if (mode === "count") return Math.min(value, n);
    return Math.max(1, Math.ceil(n / value)); // mode === "size"
  }

  function countViolations(groups, pairs) {
    var where = {};
    groups.forEach(function (g, gi) {
      g.forEach(function (name) { where[name] = gi; });
    });
    var bad = [];
    pairs.forEach(function (p) {
      if (where[p[0]] !== undefined && where[p[0]] === where[p[1]]) bad.push(p);
    });
    return bad;
  }

  /* Balanced groups (sizes differ by at most 1). Retries shuffles until
     every keep-apart pair is separated, keeping the best attempt. */
  function makeGroups(names, mode, value, keepApartPairs, maxAttempts) {
    var count = groupCountFor(names, mode, value);
    if (count === 0) return { groups: [], violations: [] };
    var pairs = keepApartPairs || [];
    function score(pairs) {
      var violations = countViolations(pairs, keepApart);
      var repeats = [];
      if (avoidRepeats) {
        pairs.forEach(function (group) {
          for (var i = 0; i < group.length; i++) {
            for (var j = i + 1; j < group.length; j++) {
              if (inHistory(pairKey(group[i], group[j]))) repeats.push([group[i], group[j]]);
            }
          }
        });
      }
      return { pairs: pairs, violations: violations, repeats: repeats,
               cost: violations.length * 100 + repeats.length };
    }

    /* Hill-climbing repair: swap one student between two groups whenever
       it lowers the cost (keep-apart violations weigh far more than repeat
       partnerships). Group sizes never change, so pairs stay pairs, the
       trio stays a trio and a solo stays solo. */
    function repair(start) {
      var current = score(start.pairs.map(function (g) { return g.slice(); }));
      for (var step = 0; step < 80 && current.cost > 0; step++) {
        var bestSwap = null;
        for (var i = 0; i < current.pairs.length; i++) {
          for (var j = i + 1; j < current.pairs.length; j++) {
            for (var a = 0; a < current.pairs[i].length; a++) {
              for (var b = 0; b < current.pairs[j].length; b++) {
                var trial = current.pairs.map(function (g) { return g.slice(); });
                var tmp = trial[i][a]; trial[i][a] = trial[j][b]; trial[j][b] = tmp;
                var scored = score(trial);
                if (scored.cost < current.cost && (!bestSwap || scored.cost < bestSwap.cost)) {
                  bestSwap = scored;
                }
              }
            }
          }
        }
        if (!bestSwap) break;
        current = bestSwap;
      }
      return current;
    }

    var constrained = keepApart.length > 0 || avoidRepeats;
    var attempts = constrained ? (opts.maxAttempts || 300) : 1;
    var best = null;
    for (var attempt = 0; attempt < attempts; attempt++) {
      var scored = score(build(shuffle(names)));
      if (!best || scored.cost < best.cost) best = scored;
      if (best.cost === 0) break;
    }
    /* If shuffling alone could not satisfy every rule, repair the best
       attempt with swaps, restarting from fresh shuffles a few times. */
    for (var restart = 0; constrained && best.cost > 0 && restart < 8; restart++) {
      var repaired = repair(restart === 0 ? best : score(build(shuffle(names))));
      if (repaired.cost < best.cost) best = repaired;
    }
    return { pairs: best.pairs, violations: best.violations, repeats: best.repeats };
  }

  /* Stable key for an unordered partnership, used for repeat history. */
  function pairKey(a, b) {
    return a < b ? a + "\u0000" + b : b + "\u0000" + a;
  }

  /* Every partnership inside a set of pairs/trios (a trio holds 3). */
  function partnershipKeys(pairs) {
    var keys = [];
    (pairs || []).forEach(function (group) {
      for (var i = 0; i < group.length; i++) {
        for (var j = i + 1; j < group.length; j++) keys.push(pairKey(group[i], group[j]));
      }
    });
    return keys;
  }

  /* Random pairs. Options:
       odd: "trio" (one group of 3) or "solo" (one student alone)
            when the class size is odd. Even classes always get pairs.
       keepApartPairs: [[a, b], ...] who must not share a pair/trio.
       history: array (or Set-like with .has) of pairKey() strings from
            earlier rounds; when avoidRepeats is true the search prefers
            partnerships that are not in the history.
     Retries shuffles, keeping the best attempt: fewest keep-apart
     violations first, then fewest repeat partnerships. Returns
     { pairs, violations, repeats } where repeats lists the repeated
     partnerships as [a, b] (empty when a fresh matching was found). */
  function makePairs(names, options) {
    var opts = options || {};
    var odd = opts.odd === "solo" ? "solo" : "trio";
    var keepApart = opts.keepApartPairs || [];
    var history = opts.history || [];
    var inHistory = typeof history.has === "function"
      ? function (k) { return history.has(k); }
      : (function () {
          var set = {};
          history.forEach(function (k) { set[k] = true; });
          return function (k) { return !!set[k]; };
        })();
    var avoidRepeats = !!opts.avoidRepeats && (history.length > 0 || (history.size || 0) > 0);
    if (!names || names.length === 0) return { pairs: [], violations: [], repeats: [] };
    if (names.length === 1) return { pairs: [[names[0]]], violations: [], repeats: [] };

    function build(shuffled) {
      var groups = [];
      var rest = shuffled;
      if (shuffled.length % 2 === 1) {
        if (odd === "solo") { groups.push([shuffled[0]]); rest = shuffled.slice(1); }
        else { groups.push(shuffled.slice(0, 3)); rest = shuffled.slice(3); }
      }
      for (var i = 0; i < rest.length; i += 2) groups.push([rest[i], rest[i + 1]]);
      return groups;
    }

    var attempts = (keepApart.length || avoidRepeats) ? (opts.maxAttempts || 2500) : 1;
    var best = null;
    for (var attempt = 0; attempt < attempts; attempt++) {
      var pairs = build(shuffle(names));
      var violations = countViolations(pairs, keepApart);
      var repeats = [];
      if (avoidRepeats) {
        pairs.forEach(function (group) {
          for (var i = 0; i < group.length; i++) {
            for (var j = i + 1; j < group.length; j++) {
              if (inHistory(pairKey(group[i], group[j]))) repeats.push([group[i], group[j]]);
            }
          }
        });
      }
      if (!best || violations.length < best.violations.length ||
          (violations.length === best.violations.length && repeats.length < best.repeats.length)) {
        best = { pairs: pairs, violations: violations, repeats: repeats };
      }
      if (best.violations.length === 0 && best.repeats.length === 0) break;
    }
    return best;
  }

  /* Seats: returns array of rows; each cell is a name or null (empty seat).
     Names beyond capacity are returned as unseated. */
  function makeSeating(names, rows, cols) {
    rows = Math.max(1, Math.floor(rows) || 1);
    cols = Math.max(1, Math.floor(cols) || 1);
    var capacity = rows * cols;
    var shuffled = shuffle(names);
    var seated = shuffled.slice(0, capacity);
    var unseated = shuffled.slice(capacity);
    var grid = [];
    for (var r = 0; r < rows; r++) {
      var row = [];
      for (var c = 0; c < cols; c++) {
        var idx = r * cols + c;
        row.push(idx < seated.length ? seated[idx] : null);
      }
      grid.push(row);
    }
    return { grid: grid, unseated: unseated, capacity: capacity };
  }

  /* Teacher view = the same grid seen from the front of the room. */
  function flipGrid(grid) {
    return grid.slice().reverse().map(function (row) { return row.slice().reverse(); });
  }

  /* Name-picker pool. noRepeat: refill automatically once everyone has had
     a turn. removeWinner: picked names stay out until manual reset. */
  function createPool(names, options) {
    var opts = options || {};
    var available = names.slice();
    var picked = [];
    return {
      pick: function () {
        if (available.length === 0) {
          if (opts.noRepeat && !opts.removeWinner && names.length) {
            available = names.slice();
            picked = [];
          } else {
            return null;
          }
        }
        var idx = randomInt(available.length);
        var name = available[idx];
        if (opts.noRepeat || opts.removeWinner) {
          available.splice(idx, 1);
          picked.push(name);
        }
        return name;
      },
      reset: function () { available = names.slice(); picked = []; },
      remaining: function () { return available.slice(); },
      pickedSoFar: function () { return picked.slice(); },
      size: function () { return available.length; }
    };
  }

  /* ---------- browser storage ---------- */

  function storageGet(key) {
    try { return global.localStorage.getItem(key) || ""; } catch (e) { return ""; }
  }
  function storageSet(key, value) {
    try { global.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }
  function storageRemove(key) {
    try { global.localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  var SAMPLE = ["Ava", "Ben", "Chloe", "Dev", "Ella", "Finn", "Grace", "Hugo",
    "Isla", "Jack", "Kira", "Leo", "Maya", "Noah", "Olivia", "Omar",
    "Priya", "Quinn", "Rosa", "Sam", "Tara", "Umar", "Vera", "Will"];

  /* Binds a textarea to the shared saved class list. Editing here updates
     every tool, because they all read the same localStorage key. */
  function bindClassList(textarea, countEl, onChange) {
    if (!textarea) return;
    textarea.value = storageGet(NAMES_KEY);
    function refresh() {
      var names = parseNames(textarea.value);
      if (countEl) {
        countEl.innerHTML = names.length
          ? "<strong>" + names.length + "</strong> student" + (names.length === 1 ? "" : "s") + " in your saved class list"
          : "No names yet — paste your class list, one name per line.";
      }
      if (onChange) onChange(names);
    }
    textarea.addEventListener("input", function () {
      storageSet(NAMES_KEY, textarea.value);
      refresh();
    });
    refresh();
    return {
      names: function () { return parseNames(textarea.value); },
      setText: function (text) {
        textarea.value = text;
        storageSet(NAMES_KEY, text);
        refresh();
      },
      clear: function () {
        textarea.value = "";
        storageRemove(NAMES_KEY);
        refresh();
      },
      refresh: refresh
    };
  }

  function bindKeepApart(textarea) {
    if (!textarea) return null;
    textarea.value = storageGet(APART_KEY);
    textarea.addEventListener("input", function () {
      storageSet(APART_KEY, textarea.value);
    });
    return {
      clear: function () { textarea.value = ""; storageRemove(APART_KEY); }
    };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function openProjector(el) {
    el.classList.add("open");
    document.body.style.overflow = "hidden";
    if (el.requestFullscreen) {
      var p = el.requestFullscreen();
      if (p && p.catch) p.catch(function () { /* overlay still works */ });
    }
    var closeBtn = el.querySelector("[data-close-projector]");
    if (closeBtn) closeBtn.focus();
  }
  function closeProjector(el) {
    el.classList.remove("open");
    document.body.style.overflow = "";
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () { /* ignore */ });
    }
  }
  function wireProjector(el) {
    if (!el) return;
    el.addEventListener("click", function (e) {
      if (e.target.closest("[data-close-projector]")) closeProjector(el);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.classList.contains("open")) closeProjector(el);
    });
    document.addEventListener("fullscreenchange", function () {
      if (!document.fullscreenElement) {
        el.classList.remove("open");
        document.body.style.overflow = "";
      }
    });
  }

  function copyText(text, statusEl, okMessage) {
    function done() { if (statusEl) { statusEl.textContent = okMessage; statusEl.className = "status ok"; } }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { if (statusEl) { statusEl.textContent = "Copy did not work in this browser — select the results and copy manually."; statusEl.className = "status warn"; } }
      document.body.removeChild(ta);
    }
  }

  var api = {
    NAMES_KEY: NAMES_KEY, APART_KEY: APART_KEY, SAMPLE: SAMPLE,
    parseNames: parseNames, parseKeepApart: parseKeepApart,
    shuffle: shuffle, randomInt: randomInt,
    groupCountFor: groupCountFor, makeGroups: makeGroups,
    countViolations: countViolations,
    pairKey: pairKey, partnershipKeys: partnershipKeys, makePairs: makePairs,
    makeSeating: makeSeating, flipGrid: flipGrid, createPool: createPool,
    bindClassList: bindClassList, bindKeepApart: bindKeepApart,
    escapeHtml: escapeHtml, openProjector: openProjector,
    closeProjector: closeProjector, wireProjector: wireProjector,
    copyText: copyText
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.ClassTools = api;
})(typeof window !== "undefined" ? window : globalThis);
