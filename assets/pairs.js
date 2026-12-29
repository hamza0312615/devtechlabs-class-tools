/* Random Pair Generator — class.devtechlabs.xyz
   Partner history lives only in this browser's localStorage, like the
   class list itself. Nothing is uploaded. */
(function () {
  "use strict";
  var CT = window.ClassTools;
  var HISTORY_KEY = "devtech.class.pairHistory.v1";

  var namesEl = document.getElementById("names");
  var countEl = document.getElementById("name-count");
  var apartEl = document.getElementById("keep-apart");
  var avoidEl = document.getElementById("avoid-repeats");
  var historyNoteEl = document.getElementById("history-note");
  var resultsEl = document.getElementById("results");
  var emptyEl = document.getElementById("empty-state");
  var statusEl = document.getElementById("status");
  var projector = document.getElementById("projector");
  var projectorBody = document.getElementById("projector-body");
  var lastPairs = null;

  var classList = CT.bindClassList(namesEl, countEl);
  var keepApart = CT.bindKeepApart(apartEl);
  CT.wireProjector(projector);

  /* ---------- partner history (localStorage only) ---------- */
  function loadHistory() {
    try {
      var parsed = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "null");
      if (parsed && Array.isArray(parsed.keys)) {
        return { rounds: Math.max(0, parsed.rounds | 0), keys: parsed.keys };
      }
    } catch (e) { /* corrupted or unavailable storage: start fresh */ }
    return { rounds: 0, keys: [] };
  }
  function saveHistory(history) {
    try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); }
    catch (e) { /* private mode: history simply will not persist */ }
  }
  function refreshHistoryNote() {
    var history = loadHistory();
    historyNoteEl.textContent = history.rounds
      ? "Partner history: " + history.rounds + " round" + (history.rounds === 1 ? "" : "s") +
        " saved in this browser. New pairs avoid those partnerships when possible."
      : "Partner history: no rounds saved yet. Each set of pairs you generate is remembered here so partners do not repeat.";
  }
  refreshHistoryNote();

  document.getElementById("reset-history-btn").addEventListener("click", function () {
    try { window.localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
    refreshHistoryNote();
    setStatus("Partner history cleared. The next round can pair anyone with anyone again.", "ok");
  });

  document.getElementById("sample-btn").addEventListener("click", function () {
    classList.setText(CT.SAMPLE.join("\n"));
    setStatus("Sample class of 24 loaded. Replace it with your real class whenever you are ready.", "ok");
  });
  document.getElementById("clear-btn").addEventListener("click", function () {
    classList.clear();
    keepApart.clear();
    try { window.localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
    refreshHistoryNote();
    lastPairs = null;
    render(null);
    setStatus("Saved class list, keep-apart pairs and partner history cleared from this browser.", "ok");
  });

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function oddMode() {
    var checked = document.querySelector('input[name="odd"]:checked');
    return checked ? checked.value : "trio";
  }

  function labelFor(group, pairNumber) {
    if (group.length === 3) return "Trio";
    if (group.length === 1) return "Solo";
    return "Pair " + pairNumber;
  }

  function pairsHtml(pairs) {
    var pairNumber = 0;
    return '<div class="groups-grid pairs-grid">' + pairs.map(function (group, i) {
      if (group.length === 2) pairNumber++;
      var kind = group.length === 3 ? " trio" : group.length === 1 ? " solo" : "";
      var names = group.map(function (n) {
        return '<span class="pair-name">' + CT.escapeHtml(n) + "</span>";
      }).join('<span class="pair-amp" aria-hidden="true">&amp;</span>');
      return '<div class="group-card pair-card' + kind + '" style="animation-delay:' + (i * 45) +
        'ms"><h3>' + labelFor(group, pairNumber) + '</h3><p class="pair-names">' + names + "</p></div>";
    }).join("") + "</div>";
  }

  function render(pairs) {
    if (!pairs || !pairs.length) {
      resultsEl.innerHTML = "";
      emptyEl.style.display = "";
      return;
    }
    emptyEl.style.display = "none";
    resultsEl.innerHTML = '<p class="print-title">Class pairs</p>' + pairsHtml(pairs);
  }

  function generate() {
    var names = classList.names();
    if (names.length < 2) {
      setStatus("Add at least 2 names to your class list first — one name per line.", "warn");
      namesEl.focus();
      return;
    }
    var parsed = CT.parseKeepApart(apartEl.value, names);
    var history = loadHistory();
    var result = CT.makePairs(names, {
      odd: oddMode(),
      keepApartPairs: parsed.pairs,
      avoidRepeats: avoidEl.checked,
      history: history.keys
    });
    lastPairs = result.pairs;
    render(lastPairs);

    /* Remember this round so future rounds can avoid repeat partners. */
    var seen = {};
    history.keys.forEach(function (k) { seen[k] = true; });
    CT.partnershipKeys(lastPairs).forEach(function (k) {
      if (!seen[k]) { seen[k] = true; history.keys.push(k); }
    });
    history.rounds += 1;
    saveHistory(history);
    refreshHistoryNote();

    var pairCount = lastPairs.filter(function (g) { return g.length === 2; }).length;
    var trio = lastPairs.some(function (g) { return g.length === 3; });
    var solo = lastPairs.some(function (g) { return g.length === 1; });
    var msg = names.length + " students into " + pairCount + " pair" + (pairCount === 1 ? "" : "s") +
      (trio ? " and 1 trio" : "") + (solo ? " and 1 solo" : "") +
      ". Round " + history.rounds + " saved to partner history.";
    var kind = "ok";
    if (avoidEl.checked && history.rounds > 1) {
      if (result.repeats.length) {
        msg += " " + result.repeats.length + " repeat partnership" + (result.repeats.length === 1 ? "" : "s") +
          " could not be avoided (" +
          result.repeats.map(function (p) { return p[0] + " & " + p[1]; }).join("; ") +
          ") — reset partner history to start fresh.";
        kind = "warn";
      } else {
        msg += " No repeat partners from earlier rounds.";
      }
    }
    if (parsed.unknown.length) {
      msg += " Keep-apart names not found in your list: " + parsed.unknown.join(", ") +
        " — check the spelling matches exactly.";
      kind = "warn";
    }
    if (result.violations.length) {
      msg += " Could not separate: " +
        result.violations.map(function (p) { return p[0] + " & " + p[1]; }).join("; ") +
        ". Try removing a keep-apart rule.";
      kind = "warn";
    } else if (parsed.pairs.length) {
      msg += " All " + parsed.pairs.length + " keep-apart pair" +
        (parsed.pairs.length === 1 ? " is" : "s are") + " separated.";
    }
    setStatus(msg, kind);
  }

  document.getElementById("generate-btn").addEventListener("click", generate);
  document.getElementById("shuffle-btn").addEventListener("click", generate);

  document.getElementById("copy-btn").addEventListener("click", function () {
    if (!lastPairs) { setStatus("Generate pairs first, then copy them.", "warn"); return; }
    var pairNumber = 0;
    var text = lastPairs.map(function (group) {
      if (group.length === 2) pairNumber++;
      return labelFor(group, pairNumber) + ": " + group.join(" & ");
    }).join("\n");
    CT.copyText(text, statusEl, "Pairs copied — paste them into your slides, planner or register.");
  });


  document.getElementById("csv-btn").addEventListener("click", function () {
    if (!lastPairs) { setStatus("Generate pairs first, then download them.", "warn"); return; }
    function cell(value) {
      return '"' + String(value).replace(/"/g, '""') + '"';
    }
    var pairNumber = 0;
    var rows = [["Group", "Student 1", "Student 2", "Student 3"]];
    lastPairs.forEach(function (group) {
      if (group.length === 2) pairNumber++;
      rows.push([labelFor(group, pairNumber), group[0] || "", group[1] || "", group[2] || ""]);
    });
    var csv = rows.map(function (row) { return row.map(cell).join(","); }).join("\r\n") + "\r\n";
    var blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "class-pairs.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    setStatus("Pairs downloaded as class-pairs.csv — open it in Excel, Google Sheets or your register.", "ok");
  });

  document.getElementById("print-btn").addEventListener("click", function () {
    if (!lastPairs) { setStatus("Generate pairs first, then print them.", "warn"); return; }
    window.print();
  });

  document.getElementById("projector-btn").addEventListener("click", function () {
    if (!lastPairs) { generate(); if (!lastPairs) return; }
    projectorBody.innerHTML = pairsHtml(lastPairs);
    CT.openProjector(projector);
  });
  document.getElementById("projector-shuffle").addEventListener("click", function () {
    generate();
    if (lastPairs) projectorBody.innerHTML = pairsHtml(lastPairs);
  });
})();
