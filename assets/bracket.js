/* DevTech Labs — Tournament Bracket Generator.
   Pure bracket logic (unit-tested in Node) + page UI.
   Privacy: entrant names live ONLY in this browser's localStorage,
   in the shared class list. Nothing here sends data anywhere. */
(function (global) {
  "use strict";

  /* ---------- pure logic ---------- */

  function nextPowerOfTwo(n) {
    var size = 1;
    while (size < n) size *= 2;
    return size;
  }

  /* Standard seeding order for a bracket of `size` slots.
     seedOrder(8) = [1,8,4,5,2,7,3,6]: consecutive pairs are the
     first-round matches, so seed 1 meets the weakest seed, the top
     seeds are spread across the bracket, and seeds 1 and 2 can only
     meet in the final. Slots numbered above the entrant count are
     byes, and they land opposite the top seeds automatically. */
  function seedOrder(size) {
    var order = [1, 2];
    while (order.length < size) {
      var next = [];
      var sum = order.length * 2 + 1;
      order.forEach(function (seed) { next.push(seed, sum - seed); });
      order = next;
    }
    return order.slice(0, size);
  }

  function roundName(matchesInRound) {
    if (matchesInRound === 1) return "Final";
    if (matchesInRound === 2) return "Semifinals";
    if (matchesInRound === 4) return "Quarterfinals";
    return "Round of " + matchesInRound * 2;
  }

  /* entrants: names in seed order (entrants[0] is seed 1).
     Returns every round. A first-round match against a bye slot is
     pre-decided: its winner is already placed in the next round. */
  function makeSingleElimination(entrants) {
    var n = entrants.length;
    var size = nextPowerOfTwo(Math.max(2, n));
    var order = seedOrder(size);
    var rounds = [];
    var matchNumber = 0;
    var matchesInRound = size / 2;
    var roundIndex = 0;
    while (matchesInRound >= 1) {
      var matches = [];
      for (var i = 0; i < matchesInRound; i++) {
        matchNumber += 1;
        var match = {
          id: matchNumber, round: roundIndex, index: i,
          aName: null, aSeed: null, aLabel: null,
          bName: null, bSeed: null, bLabel: null,
          winner: null, bye: false
        };
        if (roundIndex === 0) {
          var seedA = order[i * 2], seedB = order[i * 2 + 1];
          if (seedA <= n) { match.aName = entrants[seedA - 1]; match.aSeed = seedA; }
          if (seedB <= n) { match.bName = entrants[seedB - 1]; match.bSeed = seedB; }
          if (!match.aName || !match.bName) {
            match.bye = true;
            match.winner = match.aName || match.bName;
          }
        } else {
          match.aLabel = "Winner of Match " + rounds[roundIndex - 1].matches[i * 2].id;
          match.bLabel = "Winner of Match " + rounds[roundIndex - 1].matches[i * 2 + 1].id;
        }
        matches.push(match);
      }
      rounds.push({ name: roundName(matchesInRound), matches: matches });
      matchesInRound /= 2;
      roundIndex += 1;
    }
    var bracket = {
      format: "single", entrants: entrants.slice(), size: size,
      byes: size - n, rounds: rounds
    };
    // Place bye winners into their next-round slots.
    rounds[0].matches.forEach(function (m) {
      if (m.bye) propagate(bracket, m);
    });
    return bracket;
  }

  function nextSlot(bracket, match) {
    if (match.round + 1 >= bracket.rounds.length) return null;
    var next = bracket.rounds[match.round + 1].matches[Math.floor(match.index / 2)];
    return { match: next, side: match.index % 2 === 0 ? "a" : "b" };
  }

  /* Push a match's winner into the next round. If that changes a
     slot whose match already had a winner, clear that winner and
     keep clearing downstream — a changed result can never leave a
     stale champion standing. */
  function propagate(bracket, match) {
    var slot = nextSlot(bracket, match);
    if (!slot) return;
    var seed = match.winner === match.aName ? match.aSeed
      : match.winner === match.bName ? match.bSeed : null;
    var nameKey = slot.side + "Name", seedKey = slot.side + "Seed";
    if (slot.match[nameKey] === match.winner) { slot.match[seedKey] = seed; return; }
    slot.match[nameKey] = match.winner;
    slot.match[seedKey] = seed;
    if (slot.match.winner && slot.match.winner !== match.winner) {
      slot.match.winner = null;
      propagate(bracket, slot.match);
    }
  }

  function setWinner(bracket, roundIndex, matchIndex, name) {
    var match = bracket.rounds[roundIndex].matches[matchIndex];
    if (match.bye) return false;
    if (name !== match.aName && name !== match.bName) return false;
    match.winner = match.winner === name ? null : name; // click again to undo
    propagate(bracket, match);
    return true;
  }

  function champion(bracket) {
    var final = bracket.rounds[bracket.rounds.length - 1].matches[0];
    return final.winner;
  }

  /* Round robin by the circle method: one entrant stays fixed, the
     rest rotate, so everyone plays everyone exactly once. An odd
     count adds a bye slot — one entrant rests each round. */
  function makeRoundRobin(entrants) {
    var ring = entrants.slice();
    if (ring.length % 2 === 1) ring.push(null);
    var half = ring.length / 2;
    var rounds = [];
    var matchNumber = 0;
    for (var r = 0; r < ring.length - 1; r++) {
      var matches = [];
      for (var i = 0; i < half; i++) {
        var a = ring[i], b = ring[ring.length - 1 - i];
        if (a === null || b === null) {
          matches.push({ id: null, round: r, index: i, aName: a || b, bName: null, winner: null, bye: true });
        } else {
          matchNumber += 1;
          matches.push({ id: matchNumber, round: r, index: i, aName: a, bName: b, winner: null, bye: false });
        }
      }
      rounds.push({ name: "Round " + (r + 1), matches: matches });
      ring = [ring[0], ring[ring.length - 1]].concat(ring.slice(1, ring.length - 1));
    }
    return { format: "roundrobin", entrants: entrants.slice(), rounds: rounds, totalMatches: matchNumber };
  }

  function setRoundRobinWinner(tournament, roundIndex, matchIndex, name) {
    var match = tournament.rounds[roundIndex].matches[matchIndex];
    if (match.bye) return false;
    if (name !== match.aName && name !== match.bName) return false;
    match.winner = match.winner === name ? null : name;
    return true;
  }

  function standings(tournament) {
    var wins = {};
    tournament.entrants.forEach(function (name) { wins[name] = 0; });
    tournament.rounds.forEach(function (round) {
      round.matches.forEach(function (m) { if (m.winner) wins[m.winner] += 1; });
    });
    return tournament.entrants.slice()
      .map(function (name) { return { name: name, wins: wins[name] }; })
      .sort(function (x, y) { return y.wins - x.wins || x.name.localeCompare(y.name); });
  }

  var api = {
    nextPowerOfTwo: nextPowerOfTwo, seedOrder: seedOrder, roundName: roundName,
    makeSingleElimination: makeSingleElimination, setWinner: setWinner,
    champion: champion, makeRoundRobin: makeRoundRobin,
    setRoundRobinWinner: setRoundRobinWinner, standings: standings
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.BracketTools = api;

  /* ---------- page UI (browser only) ---------- */
  if (typeof document === "undefined" || !global.ClassTools) return;
  var CT = global.ClassTools;
  var namesEl = document.getElementById("names");
  if (!namesEl) return;

  var countEl = document.getElementById("name-count");
  var statusEl = document.getElementById("status");
  var resultsEl = document.getElementById("results");
  var emptyEl = document.getElementById("empty-state");
  var projector = document.getElementById("projector");
  var projectorBody = document.getElementById("projector-body");
  var list = CT.bindClassList(namesEl, countEl);
  var current = null;

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }
  function esc(s) { return CT.escapeHtml(s); }

  function entrantButton(match, side) {
    var name = match[side + "Name"], seed = match[side + "Seed"];
    var label = match[side + "Label"];
    if (!name) {
      return '<span class="bracket-entrant is-empty">' +
        (match.bye ? "Bye" : esc(label || "To be decided")) + "</span>";
    }
    var cls = "bracket-entrant" + (match.winner === name ? " is-winner" : "");
    var seedBadge = seed ? '<span class="seed-badge">' + seed + "</span>" : "";
    if (match.bye) {
      return '<span class="' + cls + '">' + seedBadge + esc(name) +
        '<span class="bye-badge">bye</span></span>';
    }
    return '<button type="button" class="' + cls + '" data-round="' + match.round +
      '" data-match="' + match.index + '" data-name="' + esc(name) +
      '" aria-pressed="' + (match.winner === name) + '" title="Click to advance ' +
      esc(name) + '">' + seedBadge + esc(name) + "</button>";
  }

  function matchHtml(match) {
    return '<div class="bracket-match' + (match.bye ? " is-bye" : "") + '">' +
      '<p class="bracket-match-label">Match ' + match.id + "</p>" +
      entrantButton(match, "a") +
      '<span class="bracket-vs" aria-hidden="true">vs</span>' +
      entrantButton(match, "b") + "</div>";
  }

  function summaryText(t) {
    var n = t.entrants.length;
    if (t.format === "single") {
      return n + " entrants · " + t.size + "-slot bracket · " +
        (t.byes ? t.byes + (t.byes === 1 ? " bye" : " byes") + " · " : "no byes · ") +
        t.rounds.length + (t.rounds.length === 1 ? " round" : " rounds") + " · " +
        (n - 1) + " matches to play. Click a winner to advance them.";
    }
    return n + " entrants · round robin · " + t.rounds.length + " rounds · " +
      t.totalMatches + " matches — everyone plays everyone once. Click each winner to update the standings.";
  }

  function tournamentHtml(t) {
    var html = '<p class="bracket-summary">' + esc(summaryText(t)) + "</p>";
    if (t.format === "single") {
      var champ = champion(t);
      if (champ) {
        html += '<p class="champion-banner"><span>Champion</span>' + esc(champ) + "</p>";
      }
      html += '<div class="bracket-rounds" style="--rounds:' + t.rounds.length + '">';
      t.rounds.forEach(function (round) {
        html += '<section class="bracket-round"><h3>' + esc(round.name) + "</h3>" +
          round.matches.map(matchHtml).join("") + "</section>";
      });
      html += "</div>";
    } else {
      html += '<div class="bracket-rounds rr-rounds">';
      t.rounds.forEach(function (round) {
        html += '<section class="bracket-round"><h3>' + esc(round.name) + "</h3>";
        round.matches.forEach(function (m) {
          html += m.bye
            ? '<div class="bracket-match is-bye"><p class="bracket-match-label">Resting</p>' +
              '<span class="bracket-entrant is-winner">' + esc(m.aName) +
              '<span class="bye-badge">bye</span></span></div>'
            : matchHtml(m);
        });
        html += "</section>";
      });
      html += "</div>";
      var rows = standings(t).map(function (row, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(row.name) + "</td><td>" + row.wins + "</td></tr>";
      }).join("");
      html += '<h3 class="standings-heading">Standings (wins)</h3>' +
        '<div class="table-wrap"><table class="data standings-table">' +
        "<thead><tr><th scope=\"col\">Place</th><th scope=\"col\">Entrant</th><th scope=\"col\">Wins</th></tr></thead>" +
        "<tbody>" + rows + "</tbody></table></div>";
    }
    return html;
  }

  function render() {
    if (!current) return;
    emptyEl.style.display = "none";
    resultsEl.innerHTML = tournamentHtml(current);
    if (projector.classList.contains("open")) {
      projectorBody.innerHTML = tournamentHtml(current);
    }
  }

  function generate(forceShuffle) {
    var names = list.names();
    var format = document.querySelector('input[name="format"]:checked').value;
    var seeding = document.querySelector('input[name="seeding"]:checked').value;
    if (names.length < 2) {
      setStatus("Add at least 2 players or teams — one per line — then generate the bracket.", "warn");
      return;
    }
    if (format === "single" && names.length > 64) {
      setStatus("That is " + names.length + " entrants. Single elimination here supports up to 64 — split the class into two brackets, or run heats first.", "warn");
      return;
    }
    if (format === "roundrobin" && names.length > 24) {
      setStatus("Round robin with " + names.length + " entrants needs " +
        (names.length * (names.length - 1) / 2) + " matches — too many for one lesson. " +
        "Use single elimination, or split into groups of 8 or fewer (24 maximum here).", "warn");
      return;
    }
    var ordered = (forceShuffle || seeding === "shuffle") ? CT.shuffle(names) : names.slice();
    current = format === "single" ? makeSingleElimination(ordered) : makeRoundRobin(ordered);
    render();
    setStatus(format === "single"
      ? "Bracket ready: " + names.length + " entrants in a " + current.size + "-slot bracket" +
        (current.byes ? " with " + current.byes + (current.byes === 1 ? " bye" : " byes") : "") +
        ". Click each match winner to advance them."
      : "Round robin ready: " + current.rounds.length + " rounds, " + current.totalMatches +
        " matches. Click each winner to update the standings.", "ok");
  }

  function onEntrantClick(e) {
    var btn = e.target.closest("button.bracket-entrant");
    if (!btn || !current) return;
    var r = Number(btn.getAttribute("data-round"));
    var m = Number(btn.getAttribute("data-match"));
    var name = btn.getAttribute("data-name");
    var ok = current.format === "single"
      ? setWinner(current, r, m, name)
      : setRoundRobinWinner(current, r, m, name);
    if (ok) render();
  }
  resultsEl.addEventListener("click", onEntrantClick);
  projectorBody.addEventListener("click", onEntrantClick);

  document.getElementById("generate-btn").addEventListener("click", function () { generate(false); });
  document.getElementById("shuffle-btn").addEventListener("click", function () { generate(true); });
  document.getElementById("sample-btn").addEventListener("click", function () {
    list.setText(CT.SAMPLE.slice(0, 12).join("\n"));
    setStatus("Sample loaded: 12 entrants. Generate to see a 16-slot bracket with 4 byes.", "ok");
  });
  document.getElementById("clear-btn").addEventListener("click", function () {
    list.clear();
    current = null;
    resultsEl.innerHTML = "";
    emptyEl.style.display = "";
    setStatus("Saved list cleared from this browser.", "ok");
  });
  document.getElementById("reset-winners-btn").addEventListener("click", function () {
    if (!current) { setStatus("Generate a bracket first.", "warn"); return; }
    current = current.format === "single"
      ? makeSingleElimination(current.entrants)
      : makeRoundRobin(current.entrants);
    render();
    setStatus("Winners reset — same draw, fresh start.", "ok");
  });

  function copyText() {
    var lines = [current.format === "single" ? "Tournament bracket" : "Round robin schedule",
      summaryText(current), ""];
    current.rounds.forEach(function (round) {
      lines.push(round.name);
      round.matches.forEach(function (m) {
        if (m.bye && current.format === "roundrobin") {
          lines.push("  Bye: " + m.aName);
        } else if (m.bye) {
          lines.push("  Match " + m.id + ": " + m.winner + " (bye — advances)");
        } else {
          var a = m.aName || m.aLabel, b = m.bName || m.bLabel;
          lines.push("  Match " + m.id + ": " + a + " vs " + b +
            (m.winner ? " — winner: " + m.winner : ""));
        }
      });
      lines.push("");
    });
    if (current.format === "single" && champion(current)) {
      lines.push("Champion: " + champion(current));
    }
    if (current.format === "roundrobin") {
      lines.push("Standings (wins)");
      standings(current).forEach(function (row, i) {
        lines.push("  " + (i + 1) + ". " + row.name + " — " + row.wins);
      });
    }
    return lines.join("\n");
  }

  document.getElementById("copy-btn").addEventListener("click", function () {
    if (!current) { setStatus("Generate a bracket first, then copy it.", "warn"); return; }
    CT.copyText(copyText(), statusEl, "Bracket copied — paste it into your slides or planner.");
  });
  document.getElementById("print-btn").addEventListener("click", function () {
    if (!current) { setStatus("Generate a bracket first, then print it.", "warn"); return; }
    window.print();
  });
  CT.wireProjector(projector);
  document.getElementById("projector-btn").addEventListener("click", function () {
    if (!current) { generate(false); if (!current) return; }
    projectorBody.innerHTML = tournamentHtml(current);
    CT.openProjector(projector);
  });
  document.getElementById("projector-shuffle").addEventListener("click", function () {
    generate(true);
    if (current) projectorBody.innerHTML = tournamentHtml(current);
  });
})(typeof window !== "undefined" ? window : globalThis);
