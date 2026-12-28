/* Random Group Generator — class.devtechlabs.xyz */
(function () {
  "use strict";
  var CT = window.ClassTools;
  var namesEl = document.getElementById("names");
  var countEl = document.getElementById("name-count");
  var apartEl = document.getElementById("keep-apart");
  var sizeInput = document.getElementById("group-value");
  var resultsEl = document.getElementById("results");
  var emptyEl = document.getElementById("empty-state");
  var statusEl = document.getElementById("status");
  var projector = document.getElementById("projector");
  var projectorBody = document.getElementById("projector-body");
  var lastGroups = null;

  var classList = CT.bindClassList(namesEl, countEl);
  var keepApart = CT.bindKeepApart(apartEl);
  CT.wireProjector(projector);

  document.getElementById("sample-btn").addEventListener("click", function () {
    classList.setText(CT.SAMPLE.join("\n"));
    setStatus("Sample class of 24 loaded. Replace it with your real class whenever you are ready.", "ok");
  });
  document.getElementById("clear-btn").addEventListener("click", function () {
    classList.clear();
    keepApart.clear();
    lastGroups = null;
    render(null);
    setStatus("Saved class list and keep-apart pairs cleared from this browser.", "ok");
  });

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function mode() {
    var checked = document.querySelector('input[name="mode"]:checked');
    return checked ? checked.value : "size";
  }

  function groupsHtml(groups) {
    return '<div class="groups-grid">' + groups.map(function (group, i) {
      return '<div class="group-card" style="animation-delay:' + (i * 45) + 'ms"><h3>Group ' + (i + 1) +
        " · " + group.length + "</h3><ol>" +
        group.map(function (n) { return "<li>" + CT.escapeHtml(n) + "</li>"; }).join("") +
        "</ol></div>";
    }).join("") + "</div>";
  }

  function render(groups) {
    if (!groups || !groups.length) {
      resultsEl.innerHTML = "";
      emptyEl.style.display = "";
      return;
    }
    emptyEl.style.display = "none";
    resultsEl.innerHTML = '<p class="print-title">Class groups</p>' + groupsHtml(groups);
  }

  function generate() {
    var names = classList.names();
    if (names.length < 2) {
      setStatus("Add at least 2 names to your class list first — one name per line.", "warn");
      namesEl.focus();
      return;
    }
    var value = parseInt(sizeInput.value, 10);
    if (!value || value < 1) {
      setStatus(mode() === "size" ? "Enter a group size of at least 1." : "Enter at least 1 group.", "warn");
      sizeInput.focus();
      return;
    }
    var parsed = CT.parseKeepApart(apartEl.value, names);
    var result = CT.makeGroups(names, mode(), value, parsed.pairs);
    lastGroups = result.groups;
    render(lastGroups);

    var sizes = lastGroups.map(function (g) { return g.length; });
    var msg = names.length + " students into " + lastGroups.length + " groups (" +
      Math.min.apply(null, sizes) + "–" + Math.max.apply(null, sizes) + " per group).";
    var kind = "ok";
    if (parsed.unknown.length) {
      msg += " Keep-apart names not found in your list: " + parsed.unknown.join(", ") + " — check the spelling matches exactly.";
      kind = "warn";
    }
    if (result.violations.length) {
      msg += " Could not separate: " + result.violations.map(function (p) { return p[0] + " & " + p[1]; }).join("; ") +
        ". Try fewer keep-apart pairs or a different group size.";
      kind = "warn";
    } else if (parsed.pairs.length) {
      msg += " All " + parsed.pairs.length + " keep-apart pair" + (parsed.pairs.length === 1 ? " is" : "s are") + " separated.";
    }
    setStatus(msg, kind);
  }

  document.getElementById("generate-btn").addEventListener("click", generate);
  document.getElementById("shuffle-btn").addEventListener("click", generate);

  document.getElementById("copy-btn").addEventListener("click", function () {
    if (!lastGroups) { setStatus("Generate groups first, then copy them.", "warn"); return; }
    var text = lastGroups.map(function (group, i) {
      return "Group " + (i + 1) + ": " + group.join(", ");
    }).join("\n");
    CT.copyText(text, statusEl, "Groups copied — paste them into your slides, planner or register.");
  });

  document.getElementById("print-btn").addEventListener("click", function () {
    if (!lastGroups) { setStatus("Generate groups first, then print them.", "warn"); return; }
    window.print();
  });

  document.getElementById("projector-btn").addEventListener("click", function () {
    if (!lastGroups) { generate(); if (!lastGroups) return; }
    projectorBody.innerHTML = groupsHtml(lastGroups);
    CT.openProjector(projector);
  });
  document.getElementById("projector-shuffle").addEventListener("click", function () {
    generate();
    if (lastGroups) projectorBody.innerHTML = groupsHtml(lastGroups);
  });
})();
