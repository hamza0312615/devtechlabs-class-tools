/* Seating Chart Generator — class.devtechlabs.xyz */
(function () {
  "use strict";
  var CT = window.ClassTools;
  var namesEl = document.getElementById("names");
  var countEl = document.getElementById("name-count");
  var rowsInput = document.getElementById("rows");
  var colsInput = document.getElementById("cols");
  var flipToggle = document.getElementById("teacher-view");
  var resultsEl = document.getElementById("results");
  var emptyEl = document.getElementById("empty-state");
  var statusEl = document.getElementById("status");
  var projector = document.getElementById("projector");
  var projectorBody = document.getElementById("projector-body");
  var lastGrid = null;
  var lastUnseated = [];

  var classList = CT.bindClassList(namesEl, countEl);
  CT.wireProjector(projector);

  document.getElementById("sample-btn").addEventListener("click", function () {
    classList.setText(CT.SAMPLE.join("\n"));
    setStatus("Sample class of 24 loaded. Replace it with your real class whenever you are ready.", "ok");
  });
  document.getElementById("clear-btn").addEventListener("click", function () {
    classList.clear();
    lastGrid = null;
    render();
    setStatus("Saved class list cleared from this browser.", "ok");
  });

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function clamp(input, fallback) {
    var v = parseInt(input.value, 10);
    if (!v || v < 1) v = fallback;
    return Math.min(12, Math.max(1, v));
  }

  function gridHtml(grid, teacherView) {
    var cols = grid[0] ? grid[0].length : 1;
    var front = '<div class="front-label"' + (teacherView ? ' style="margin:16px 0 0"' : "") + ">" +
      (teacherView ? "Back of classroom — teacher view" : "Front of classroom · board") + "</div>";
    var seats = '<div class="seat-grid" style="grid-template-columns:repeat(' + cols + ',1fr)">' +
      grid.map(function (row) {
        return row.map(function (cell) {
          return cell
            ? '<div class="seat">' + CT.escapeHtml(cell) + "</div>"
            : '<div class="seat empty">Empty</div>';
        }).join("");
      }).join("") + "</div>";
    return teacherView ? seats + front : front + seats;
  }

  function currentView() {
    if (!lastGrid) return null;
    return flipToggle.checked ? CT.flipGrid(lastGrid) : lastGrid;
  }

  function render() {
    var view = currentView();
    if (!view) {
      resultsEl.innerHTML = "";
      emptyEl.style.display = "";
      return;
    }
    emptyEl.style.display = "none";
    var html = '<p class="print-title">Seating chart' + (flipToggle.checked ? " (teacher view)" : "") + "</p>" +
      gridHtml(view, flipToggle.checked);
    if (lastUnseated.length) {
      html += '<p class="status warn">No seat for: ' + lastUnseated.map(CT.escapeHtml).join(", ") +
        " — add a row or column, then shuffle again.</p>";
    }
    resultsEl.innerHTML = html;
  }

  function generate() {
    var names = classList.names();
    if (names.length < 1) {
      setStatus("Add your class list first — one name per line.", "warn");
      namesEl.focus();
      return;
    }
    var rows = clamp(rowsInput, 5);
    var cols = clamp(colsInput, 6);
    rowsInput.value = rows;
    colsInput.value = cols;
    var result = CT.makeSeating(names, rows, cols);
    lastGrid = result.grid;
    lastUnseated = result.unseated;
    render();
    var empty = result.capacity - Math.min(names.length, result.capacity);
    var msg = rows + " × " + cols + " = " + result.capacity + " seats for " + names.length + " students";
    msg += empty > 0 ? " (" + empty + " empty seat" + (empty === 1 ? "" : "s") + ")." : ".";
    if (lastUnseated.length) {
      msg += " " + lastUnseated.length + " student" + (lastUnseated.length === 1 ? " has" : "s have") + " no seat — the room is too small.";
      setStatus(msg, "warn");
    } else {
      setStatus(msg, "ok");
    }
  }

  document.getElementById("generate-btn").addEventListener("click", generate);
  document.getElementById("shuffle-btn").addEventListener("click", generate);
  flipToggle.addEventListener("change", function () {
    render();
    if (lastGrid) {
      setStatus(flipToggle.checked
        ? "Teacher view: the chart is flipped so it matches what you see standing at the front."
        : "Student view: the chart matches what students see facing the board.", "ok");
    }
  });

  document.getElementById("copy-btn").addEventListener("click", function () {
    var view = currentView();
    if (!view) { setStatus("Generate a seating chart first, then copy it.", "warn"); return; }
    var text = view.map(function (row) {
      return row.map(function (c) { return c || "—"; }).join(" | ");
    }).join("\n");
    CT.copyText(text, statusEl, "Seating chart copied as text rows.");
  });

  document.getElementById("print-btn").addEventListener("click", function () {
    if (!lastGrid) { setStatus("Generate a seating chart first, then print it.", "warn"); return; }
    window.print();
  });

  document.getElementById("projector-btn").addEventListener("click", function () {
    if (!lastGrid) { generate(); if (!lastGrid) return; }
    projectorBody.innerHTML = gridHtml(currentView(), flipToggle.checked);
    CT.openProjector(projector);
  });
  document.getElementById("projector-shuffle").addEventListener("click", function () {
    generate();
    if (lastGrid) projectorBody.innerHTML = gridHtml(currentView(), flipToggle.checked);
  });
})();
