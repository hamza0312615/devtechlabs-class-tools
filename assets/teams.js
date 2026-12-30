/* Random Team Generator — class.devtechlabs.xyz
   Captains, skill tags and teammate history live only in this
   browser's localStorage, like the class list itself. Nothing is
   uploaded. */
(function () {
  "use strict";
  var CT = window.ClassTools;
  var HISTORY_KEY = "devtech.class.teamHistory.v1";
  var SKILLS_KEY = "devtech.class.teamSkills.v1";
  var CAPTAINS_KEY = "devtech.class.teamCaptains.v1";
  var TOGETHER_KEY = "devtech.class.teamTogether.v1";

  var namesEl = document.getElementById("names");
  var countEl = document.getElementById("name-count");
  var apartEl = document.getElementById("keep-apart");
  var togetherEl = document.getElementById("keep-together");
  var captainsEl = document.getElementById("captains");
  var skillsEl = document.getElementById("skills");
  var valueInput = document.getElementById("team-value");
  var draftEl = document.getElementById("draft");
  var nameStyleEl = document.getElementById("name-style");
  var captainsOnEl = document.getElementById("captains-on");
  var rolesEl = document.getElementById("roles-on");
  var balanceEl = document.getElementById("balance-on");
  var avoidEl = document.getElementById("avoid-repeats");
  var historyNoteEl = document.getElementById("history-note");
  var resultsEl = document.getElementById("results");
  var emptyEl = document.getElementById("empty-state");
  var statusEl = document.getElementById("status");
  var projector = document.getElementById("projector");
  var projectorBody = document.getElementById("projector-body");
  var lastTeams = null;

  var classList = CT.bindClassList(namesEl, countEl);
  var keepApart = CT.bindKeepApart(apartEl);
  CT.wireProjector(projector);

  function bindSaved(textarea, key) {
    try { textarea.value = window.localStorage.getItem(key) || ""; } catch (e) { /* private mode */ }
    textarea.addEventListener("input", function () {
      try { window.localStorage.setItem(key, textarea.value); } catch (e) { /* ignore */ }
    });
    return {
      clear: function () {
        textarea.value = "";
        try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
      }
    };
  }
  var savedCaptains = bindSaved(captainsEl, CAPTAINS_KEY);
  var savedSkills = bindSaved(skillsEl, SKILLS_KEY);
  var savedTogether = bindSaved(togetherEl, TOGETHER_KEY);

  /* ---------- teammate history (localStorage only) ---------- */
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
      ? "Teammate history: " + history.rounds + " round" + (history.rounds === 1 ? "" : "s") +
        " saved in this browser. New teams avoid those teammates when possible."
      : "Teammate history: no rounds saved yet. Each set of teams you generate is remembered here so teammates do not repeat.";
  }
  refreshHistoryNote();

  document.getElementById("reset-history-btn").addEventListener("click", function () {
    try { window.localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
    refreshHistoryNote();
    setStatus("Teammate history cleared. The next round can team anyone with anyone again.", "ok");
  });

  document.getElementById("sample-btn").addEventListener("click", function () {
    classList.setText(CT.SAMPLE.join("\n"));
    setStatus("Sample class of 24 loaded. Replace it with your real class whenever you are ready.", "ok");
  });
  document.getElementById("clear-btn").addEventListener("click", function () {
    classList.clear();
    keepApart.clear();
    savedCaptains.clear();
    savedSkills.clear();
    savedTogether.clear();
    try { window.localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
    refreshHistoryNote();
    lastTeams = null;
    render(null);
    setStatus("Saved class list, keep-apart and keep-together pairs, captains, skill tags and teammate history cleared from this browser.", "ok");
  });

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function mode() {
    var checked = document.querySelector('input[name="mode"]:checked');
    return checked ? checked.value : "count";
  }

  function teamsHtml(teams) {
    return '<div class="groups-grid">' + teams.map(function (team, i) {
      var rows = team.members.map(function (name, mi) {
        var role = team.roles[mi]
          ? '<span class="team-role">' + CT.escapeHtml(team.roles[mi]) + "</span>" : "";
        var cls = team.captain === name && mi === 0 ? ' class="captain-row"' : "";
        return "<li" + cls + "><span>" + (cls ? "★ " : "") + CT.escapeHtml(name) + "</span>" + role + "</li>";
      }).join("");
      return '<div class="group-card team-card" style="border-top-color:' + team.color +
        ";animation-delay:" + (i * 45) + 'ms"><h3><span class="team-dot" style="background:' +
        team.color + '"></span>' + CT.escapeHtml(team.name) + " · " + team.members.length +
        "</h3><ol>" + rows + "</ol></div>";
    }).join("") + "</div>";
  }

  function render(teams, summary) {
    if (!teams || !teams.length) {
      resultsEl.innerHTML = "";
      emptyEl.style.display = "";
      return;
    }
    emptyEl.style.display = "none";
    resultsEl.innerHTML = '<p class="print-title">Class teams</p>' +
      (summary ? '<p class="team-summary">' + CT.escapeHtml(summary) + "</p>" : "") +
      teamsHtml(teams);
  }

  function generate() {
    var names = classList.names();
    if (names.length < 2) {
      setStatus("Add at least 2 names to your class list first — one name per line.", "warn");
      namesEl.focus();
      return;
    }
    var value = parseInt(valueInput.value, 10);
    if (!value || value < 1) {
      setStatus(mode() === "count" ? "Enter at least 1 team." : "Enter a team size of at least 1.", "warn");
      valueInput.focus();
      return;
    }
    var parsedApart = CT.parseKeepApart(apartEl.value, names);
    var parsedTogether = CT.parseKeepApart(togetherEl.value, names);
    var parsedSkills = CT.parseSkillTags(skillsEl.value, names);
    var lookup = {};
    names.forEach(function (n) { lookup[n.toLowerCase()] = n; });
    var captainNames = [];
    var unknownCaptains = [];
    CT.parseNames(captainsEl.value).forEach(function (n) {
      var match = lookup[n.toLowerCase()];
      if (match) captainNames.push(match); else unknownCaptains.push(n);
    });
    var history = loadHistory();
    var result = CT.makeTeams(names, {
      mode: mode(),
      value: value,
      captains: captainsOnEl.checked,
      captainNames: captainNames,
      draft: draftEl.value,
      nameStyle: nameStyleEl.value,
      assignRoles: rolesEl.checked,
      skills: parsedSkills.skills,
      balance: balanceEl.checked,
      keepApartPairs: parsedApart.pairs,
      keepTogetherPairs: parsedTogether.pairs,
      avoidRepeats: avoidEl.checked,
      history: history.keys
    });
    lastTeams = result.teams;

    /* Remember this round so future rounds can avoid repeat teammates. */
    var seen = {};
    history.keys.forEach(function (k) { seen[k] = true; });
    CT.partnershipKeys(lastTeams.map(function (t) { return t.members; })).forEach(function (k) {
      if (!seen[k]) { seen[k] = true; history.keys.push(k); }
    });
    history.rounds += 1;
    saveHistory(history);
    refreshHistoryNote();

    var sizes = lastTeams.map(function (t) { return t.members.length; });
    var summary = lastTeams.length + " teams · " +
      Math.min.apply(null, sizes) + "–" + Math.max.apply(null, sizes) + " per team" +
      (captainsOnEl.checked ? " · 1 captain each" : "") +
      (balanceEl.checked && Object.keys(parsedSkills.skills).length
        ? " · skill spread " + result.skillSpread : "") +
      (parsedApart.pairs.length
        ? " · keep-apart " + (parsedApart.pairs.length - result.violations.length) +
          "/" + parsedApart.pairs.length + " honored" : "") +
      (parsedTogether.pairs.length
        ? " · keep-together " + (parsedTogether.pairs.length - result.togetherViolations.length) +
          "/" + parsedTogether.pairs.length + " honored" : "");
    render(lastTeams, summary);
    var msg = names.length + " students into " + lastTeams.length + " teams (" +
      Math.min.apply(null, sizes) + "–" + Math.max.apply(null, sizes) + " per team)" +
      (captainsOnEl.checked ? ", one captain each" : "") +
      ". Round " + history.rounds + " saved to teammate history.";
    var kind = "ok";
    if (balanceEl.checked && Object.keys(parsedSkills.skills).length) {
      msg += " Skill totals differ by at most " + result.skillSpread + ".";
    }
    if (avoidEl.checked && history.rounds > 1) {
      if (result.repeats.length) {
        msg += " " + result.repeats.length + " repeat teammate pairing" +
          (result.repeats.length === 1 ? "" : "s") + " could not be avoided — reset teammate history to start fresh.";
        kind = "warn";
      } else {
        msg += " No repeat teammates from earlier rounds.";
      }
    }
    if (parsedApart.unknown.length) {
      msg += " Keep-apart names not found in your list: " + parsedApart.unknown.join(", ") +
        " — check the spelling matches exactly.";
      kind = "warn";
    }
    if (unknownCaptains.length) {
      msg += " Captains not found in your list: " + unknownCaptains.join(", ") + ".";
      kind = "warn";
    }
    if (parsedSkills.unknown.length) {
      msg += " Skill lines not understood: " + parsedSkills.unknown.join("; ") +
        " — use the form “Ava: 4”.";
      kind = "warn";
    }
    if (parsedTogether.unknown.length) {
      msg += " Keep-together names not found in your list: " + parsedTogether.unknown.join(", ") + ".";
      kind = "warn";
    }
    if (result.togetherViolations.length) {
      msg += " Could not keep together: " +
        result.togetherViolations.map(function (p) { return p[0] + " & " + p[1]; }).join("; ") +
        " — check for a conflicting keep-apart rule.";
      kind = "warn";
    } else if (parsedTogether.pairs.length) {
      msg += " All keep-together pairs are on the same team.";
    }
    if (result.violations.length) {
      msg += " Could not separate: " +
        result.violations.map(function (p) { return p[0] + " & " + p[1]; }).join("; ") +
        ". Try fewer keep-apart pairs or more teams.";
      kind = "warn";
    } else if (parsedApart.pairs.length) {
      msg += " All " + parsedApart.pairs.length + " keep-apart pair" +
        (parsedApart.pairs.length === 1 ? " is" : "s are") + " on different teams.";
    }
    setStatus(msg, kind);
  }

  document.getElementById("generate-btn").addEventListener("click", generate);
  document.getElementById("shuffle-btn").addEventListener("click", generate);

  document.getElementById("copy-btn").addEventListener("click", function () {
    if (!lastTeams) { setStatus("Generate teams first, then copy them.", "warn"); return; }
    var text = lastTeams.map(function (team) {
      var members = team.members.map(function (name, mi) {
        return team.roles[mi] ? name + " (" + team.roles[mi] + ")" : name;
      }).join(", ");
      return team.name + ": " + members;
    }).join("\n");
    CT.copyText(text, statusEl, "Teams copied — paste them into your slides, planner or register.");
  });

  document.getElementById("csv-btn").addEventListener("click", function () {
    if (!lastTeams) { setStatus("Generate teams first, then download them.", "warn"); return; }
    function cell(value) {
      return '"' + String(value).replace(/"/g, '""') + '"';
    }
    var rows = [["Team", "Student", "Role"]];
    lastTeams.forEach(function (team) {
      team.members.forEach(function (name, mi) {
        rows.push([team.name, name, team.roles[mi] || ""]);
      });
    });
    var csv = rows.map(function (row) { return row.map(cell).join(","); }).join("\r\n") + "\r\n";
    var blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "class-teams.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    setStatus("Teams downloaded as class-teams.csv — open it in Excel, Google Sheets or your register.", "ok");
  });

  document.getElementById("print-btn").addEventListener("click", function () {
    if (!lastTeams) { setStatus("Generate teams first, then print them.", "warn"); return; }
    window.print();
  });

  document.getElementById("projector-btn").addEventListener("click", function () {
    if (!lastTeams) { generate(); if (!lastTeams) return; }
    projectorBody.innerHTML = teamsHtml(lastTeams);
    CT.openProjector(projector);
  });
  document.getElementById("projector-shuffle").addEventListener("click", function () {
    generate();
    if (lastTeams) projectorBody.innerHTML = teamsHtml(lastTeams);
  });
})();
