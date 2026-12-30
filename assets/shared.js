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
     every keep-apart pair is separated, keeping the best attempt, then
     repairs by swapping students between groups if needed. */
  function makeGroups(names, mode, value, keepApartPairs, maxAttempts) {
    var count = groupCountFor(names, mode, value);
    if (count === 0) return { groups: [], violations: [] };
    var pairs = keepApartPairs || [];
    function build(shuffled) {
      var groups = [];
      var i;
      for (i = 0; i < count; i++) groups.push([]);
      shuffled.forEach(function (name, idx) { groups[idx % count].push(name); });
      return groups;
    }
    function score(groups) {
      var violations = countViolations(groups, pairs);
      return { groups: groups, violations: violations, cost: violations.length };
    }
    function repair(start) {
      var current = score(start.groups.map(function (g) { return g.slice(); }));
      for (var step = 0; step < 60 && current.cost > 0; step++) {
        var bestSwap = null;
        for (var i = 0; i < current.groups.length; i++) {
          for (var j = i + 1; j < current.groups.length; j++) {
            for (var a = 0; a < current.groups[i].length; a++) {
              for (var b = 0; b < current.groups[j].length; b++) {
                var trial = current.groups.map(function (g) { return g.slice(); });
                var tmp = trial[i][a]; trial[i][a] = trial[j][b]; trial[j][b] = tmp;
                var scored = score(trial);
                if (scored.cost < current.cost && (!bestSwap || scored.cost < bestSwap.cost)) bestSwap = scored;
              }
            }
          }
        }
        if (!bestSwap) break;
        current = bestSwap;
      }
      return current;
    }
    var attempts = pairs.length ? (maxAttempts || 400) : 1;
    var best = null;
    for (var attempt = 0; attempt < attempts; attempt++) {
      var scored = score(build(shuffle(names)));
      if (!best || scored.cost < best.cost) best = scored;
      if (best.cost === 0) break;
    }
    for (var restart = 0; pairs.length && best.cost > 0 && restart < 8; restart++) {
      var repaired = repair(restart === 0 ? best : score(build(shuffle(names))));
      if (repaired.cost < best.cost) best = repaired;
    }
    return { groups: best.groups, violations: best.violations };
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


  /* ---------- random teams (captains, draft, skill balance) ---------- */

  var TEAM_STYLES = {
    colors: [
      ["Red Team", "#dc2626"], ["Blue Team", "#2563eb"], ["Green Team", "#16a34a"],
      ["Gold Team", "#d97706"], ["Purple Team", "#7c3aed"], ["Teal Team", "#0d9488"],
      ["Orange Team", "#ea580c"], ["Pink Team", "#db2777"], ["Silver Team", "#64748b"],
      ["Black Team", "#111827"], ["White Team", "#9ca3af"], ["Brown Team", "#92400e"]
    ],
    animals: [
      ["Lions", "#d97706"], ["Eagles", "#2563eb"], ["Sharks", "#0891b2"],
      ["Wolves", "#475569"], ["Tigers", "#ea580c"], ["Falcons", "#7c3aed"],
      ["Bears", "#92400e"], ["Foxes", "#dc2626"], ["Cobras", "#16a34a"],
      ["Rhinos", "#64748b"], ["Panthers", "#111827"], ["Hawks", "#0d9488"]
    ]
  };
  var TEAM_ROLES = ["Captain", "Recorder", "Presenter", "Timekeeper",
    "Materials manager", "Checker", "Encourager", "Reporter",
    "Questioner", "Summarizer", "Equipment lead", "Scorekeeper"];

  /* Skill tags, one per line: "Ava: 4" or "Ava (4)" or "Ava, 4".
     Levels are clamped to 1-5. Untagged students are simply absent
     from the map and count as 0 in team totals. */
  function parseSkillTags(text, names) {
    var lookup = {};
    (names || []).forEach(function (n) { lookup[n.toLowerCase()] = n; });
    var skills = {};
    var unknown = [];
    if (!text) return { skills: skills, unknown: unknown };
    String(text).split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^\s*(.+?)\s*[:,\(]\s*([1-5](?:\.\d+)?)\s*\)?\s*$/);
      if (!m) {
        if (line.trim()) unknown.push(line.trim());
        return;
      }
      var name = lookup[m[1].replace(/\s+/g, " ").trim().toLowerCase()];
      if (!name) { unknown.push(m[1].trim()); return; }
      skills[name] = Math.max(1, Math.min(5, parseFloat(m[2])));
    });
    return { skills: skills, unknown: unknown };
  }

  /* Random teams. Options:
       mode/value: "count" teams or "size" students per team.
       captains: pick one captain per team first.
       captainNames: optional teacher-chosen captains (used first,
         topped up at random when there are fewer than teams).
       draft: "snake" (1-2-3-3-2-1), "roundrobin" (1-2-3-1-2-3)
         or "random" deal.
       skills: {name: 1-5}; balance: spread skill totals evenly
         (strongest students become captains when captains is on).
       keepApartPairs, history, avoidRepeats: as in makePairs.
       nameStyle: "colors" | "animals" | "numbers".
       assignRoles: label members Captain/Recorder/Presenter/...
     Team sizes differ by at most 1. Returns
     { teams: [{name, color, captain, members, roles, skillTotal}],
       violations, repeats, skillSpread }. */
  function makeTeams(names, options) {
    var opts = options || {};
    if (!names || names.length === 0) return { teams: [], violations: [], togetherViolations: [], repeats: [], skillSpread: 0 };
    var count = groupCountFor(names, opts.mode === "size" ? "size" : "count", opts.value || 4);
    count = Math.max(1, Math.min(count, names.length));
    var keepApart = opts.keepApartPairs || [];
    var keepTogether = opts.keepTogetherPairs || [];
    var skills = opts.skills || {};
    var balance = !!opts.balance && Object.keys(skills).length > 0;
    var captainsOn = !!opts.captains;
    var draft = opts.draft === "roundrobin" || opts.draft === "random" ? opts.draft : "snake";
    var history = opts.history || [];
    var inHistory = typeof history.has === "function"
      ? function (k) { return history.has(k); }
      : (function () {
          var set = {};
          history.forEach(function (k) { set[k] = true; });
          return function (k) { return !!set[k]; };
        })();
    var avoidRepeats = !!opts.avoidRepeats && (history.length > 0 || (history.size || 0) > 0);
    var chosenCaptains = (opts.captainNames || []).filter(function (n) {
      return names.indexOf(n) !== -1;
    }).slice(0, count);

    var base = Math.floor(names.length / count);
    var extra = names.length % count;
    function capacities() {
      var caps = [];
      for (var i = 0; i < count; i++) caps.push(base + (i < extra ? 1 : 0));
      return shuffle(caps);
    }
    function skillOf(n) { return skills[n] || 0; }

    function startTeams() {
      var caps = capacities();
      var teams = caps.map(function () { return []; });
      var pool;
      if (balance) {
        /* Strongest first; shuffle first so equal levels order randomly. */
        pool = shuffle(names).sort(function (a, b) { return skillOf(b) - skillOf(a); });
      } else {
        pool = shuffle(names);
      }
      var rest = pool.slice();
      if (captainsOn) {
        var capsPicked = [];
        chosenCaptains.forEach(function (n) {
          if (capsPicked.indexOf(n) === -1) capsPicked.push(n);
        });
        /* Top up from the pool order: strongest first when balancing,
           random otherwise, so every team gets exactly one captain. */
        for (var i = 0; capsPicked.length < count && i < pool.length; i++) {
          if (capsPicked.indexOf(pool[i]) === -1) capsPicked.push(pool[i]);
        }
        capsPicked = shuffle(capsPicked);
        capsPicked.forEach(function (n, ti) { teams[ti].push(n); });
        rest = pool.filter(function (n) { return capsPicked.indexOf(n) === -1; });
      }
      return { caps: caps, teams: teams, rest: rest };
    }

    function build() {
      var started = startTeams();
      var caps = started.caps, teams = started.teams, rest = started.rest;
      /* Deal the rest. Snake reverses direction each round so the team
         that picked last picks first next time — the fairest draft when
         the pool is ordered by skill. */
      var order = [];
      /* Captains were round one of the draft, so a snake draft
         reverses direction for the first round of everyone else. */
      var round = captainsOn ? 1 : 0;
      while (order.length < rest.length + count * 2) {
        var idx = [];
        for (var t = 0; t < count; t++) idx.push(t);
        if (draft === "snake" && round % 2 === 1) idx.reverse();
        if (draft === "random") idx = shuffle(idx);
        order = order.concat(idx);
        round++;
        if (round > names.length + 2) break;
      }
      var oi = 0;
      rest.forEach(function (name) {
        var placed = false;
        while (!placed && oi < order.length) {
          var ti = order[oi++];
          if (teams[ti].length < caps[ti]) { teams[ti].push(name); placed = true; }
        }
        if (!placed) {
          for (var t = 0; t < count; t++) {
            if (teams[t].length < caps[t]) { teams[t].push(name); break; }
          }
        }
      });
      return teams;
    }

    /* Greedy constrained draft: each student joins the eligible team
       where they break the fewest rules — keep-apart first, then repeat
       teammates, then skill total. Random drafts alone rarely find a
       no-repeat split once history builds up; this does. */
    function buildGreedy() {
      var started = startTeams();
      var caps = started.caps, teams = started.teams;
      var apartWith = {};
      keepApart.forEach(function (pair) {
        (apartWith[pair[0]] = apartWith[pair[0]] || {})[pair[1]] = true;
        (apartWith[pair[1]] = apartWith[pair[1]] || {})[pair[0]] = true;
      });
      var togetherWith = {};
      keepTogether.forEach(function (pair) {
        (togetherWith[pair[0]] = togetherWith[pair[0]] || {})[pair[1]] = true;
        (togetherWith[pair[1]] = togetherWith[pair[1]] || {})[pair[0]] = true;
      });
      var rest = started.rest; /* already shuffled (or skill-ordered) */
      rest.forEach(function (name) {
        var bestTeam = -1, bestCost = Infinity;
        teams.forEach(function (_, ti) { /* cost jitter breaks ties */
          if (teams[ti].length >= caps[ti]) return;
          var cost = Math.random() * 0.5;
          teams[ti].forEach(function (member) {
            if (apartWith[name] && apartWith[name][member]) cost += 1000;
            if (togetherWith[name] && togetherWith[name][member]) cost -= 100;
            if (avoidRepeats && inHistory(pairKey(name, member))) cost += 10;
          });
          if (balance) {
            cost += teams[ti].reduce(function (sum, n) { return sum + skillOf(n); }, 0);
          }
          cost += teams[ti].length * 0.01;
          if (cost < bestCost) { bestCost = cost; bestTeam = ti; }
        });
        if (bestTeam === -1) bestTeam = 0;
        teams[bestTeam].push(name);
      });
      return teams;
    }

    function score(teams) {
      var violations = countViolations(teams, keepApart);
      var where = {};
      teams.forEach(function (team, ti) {
        team.forEach(function (name) { where[name] = ti; });
      });
      var togetherViolations = keepTogether.filter(function (pair) {
        return where[pair[0]] !== undefined && where[pair[1]] !== undefined &&
          where[pair[0]] !== where[pair[1]];
      });
      var repeats = [];
      if (avoidRepeats) {
        teams.forEach(function (team) {
          for (var i = 0; i < team.length; i++) {
            for (var j = i + 1; j < team.length; j++) {
              if (inHistory(pairKey(team[i], team[j]))) repeats.push([team[i], team[j]]);
            }
          }
        });
      }
      var totals = teams.map(function (team) {
        return team.reduce(function (sum, n) { return sum + skillOf(n); }, 0);
      });
      var spread = balance ? Math.max.apply(null, totals) - Math.min.apply(null, totals) : 0;
      return { teams: teams, violations: violations, togetherViolations: togetherViolations,
               repeats: repeats, spread: spread,
               cost: violations.length * 1000 + togetherViolations.length * 900 +
                     repeats.length * 10 + spread };
    }

    /* Swap repair: teacher-chosen captains never move. Randomly picked
       captains may swap places (the incoming student takes the armband),
       which keeps exactly one captain per team while giving the repair
       enough freedom to clear repeat teammates. */
    function repair(start) {
      var current = score(start.teams.map(function (t) { return t.slice(); }));
      var protectedCaptain = {};
      chosenCaptains.forEach(function (n) { protectedCaptain[n] = true; });
      for (var step = 0; step < 60 && current.cost > 0; step++) {
        var bestSwap = null;
        for (var i = 0; i < current.teams.length; i++) {
          for (var j = i + 1; j < current.teams.length; j++) {
            for (var a = 0; a < current.teams[i].length; a++) {
              if (protectedCaptain[current.teams[i][a]]) continue;
              for (var b = 0; b < current.teams[j].length; b++) {
                if (protectedCaptain[current.teams[j][b]]) continue;
                var trial = current.teams.map(function (t) { return t.slice(); });
                var tmp = trial[i][a]; trial[i][a] = trial[j][b]; trial[j][b] = tmp;
                var scored = score(trial);
                if (scored.cost < current.cost && (!bestSwap || scored.cost < bestSwap.cost)) bestSwap = scored;
              }
            }
          }
        }
        if (!bestSwap) break;
        current = bestSwap;
      }
      return current;
    }

    var constrained = keepApart.length > 0 || keepTogether.length > 0 || avoidRepeats || balance;
    var attempts = constrained ? (opts.maxAttempts || 160) : 1;
    var best = null;
    for (var attempt = 0; attempt < attempts; attempt++) {
      var scored = score(constrained && attempt % 2 === 1 ? buildGreedy() : build());
      if (!best || scored.cost < best.cost) best = scored;
      if (best.cost === 0) break;
    }
    for (var restart = 0; constrained && best.cost > 0 && restart < 6; restart++) {
      var repaired = repair(restart === 0 ? best : score(restart % 2 ? buildGreedy() : build()));
      if (repaired.cost < best.cost) best = repaired;
    }

    var style = TEAM_STYLES[opts.nameStyle] || null;
    var teams = best.teams.map(function (members, i) {
      var label = style ? style[i % style.length] : ["Team " + (i + 1), "#6d28d9"];
      var roles = members.map(function (_, mi) {
        if (!opts.assignRoles) return "";
        if (mi === 0) return captainsOn ? "Captain" : "Facilitator";
        return TEAM_ROLES[mi] || "Team member";
      });
      return {
        name: label[0], color: label[1],
        captain: captainsOn && members.length ? members[0] : null,
        members: members, roles: roles,
        skillTotal: members.reduce(function (sum, n) { return sum + skillOf(n); }, 0)
      };
    });
    return { teams: teams, violations: best.violations,
             togetherViolations: best.togetherViolations || [],
             repeats: best.repeats, skillSpread: best.spread };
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
    parseSkillTags: parseSkillTags, makeTeams: makeTeams, TEAM_ROLES: TEAM_ROLES,
    makeSeating: makeSeating, flipGrid: flipGrid, createPool: createPool,
    bindClassList: bindClassList, bindKeepApart: bindKeepApart,
    escapeHtml: escapeHtml, openProjector: openProjector,
    closeProjector: closeProjector, wireProjector: wireProjector,
    copyText: copyText
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.ClassTools = api;
})(typeof window !== "undefined" ? window : globalThis);
