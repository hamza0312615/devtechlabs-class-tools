/* Random Name Picker — class.devtechlabs.xyz */
(function () {
  "use strict";
  var CT = window.ClassTools;
  var namesEl = document.getElementById("names");
  var countEl = document.getElementById("name-count");
  var statusEl = document.getElementById("status");
  var winnerEl = document.getElementById("winner-name");
  var poolNote = document.getElementById("pool-note");
  var canvas = document.getElementById("wheel");
  var listStage = document.getElementById("list-stage");
  var wheelStage = document.getElementById("wheel-stage");
  var projector = document.getElementById("projector");
  var projectorName = document.getElementById("projector-name");
  var noRepeatEl = document.getElementById("no-repeat");
  var removeWinnerEl = document.getElementById("remove-winner");
  var spinBtn = document.getElementById("spin-btn");

  var COLORS = ["#6d28d9", "#0d9488", "#f59e0b", "#e11d63", "#2563eb", "#7c3aed",
    "#059669", "#d97706", "#db2777", "#0891b2", "#9333ea", "#16a34a"];
  var pool = null;
  var spinning = false;
  var rotation = 0;
  var lastWinner = null;

  var classList = CT.bindClassList(namesEl, countEl, function () { resetPool(false); });
  CT.wireProjector(projector);

  document.getElementById("sample-btn").addEventListener("click", function () {
    classList.setText(CT.SAMPLE.join("\n"));
    setStatus("Sample class of 24 loaded. Replace it with your real class whenever you are ready.", "ok");
  });
  document.getElementById("clear-btn").addEventListener("click", function () {
    classList.clear();
    winnerEl.textContent = "—";
    setStatus("Saved class list cleared from this browser.", "ok");
  });

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function mode() {
    var checked = document.querySelector('input[name="pick-mode"]:checked');
    return checked ? checked.value : "wheel";
  }

  function resetPool(announce) {
    if (!classList) return; // bindClassList fires onChange before it returns
    var names = classList.names();
    pool = CT.createPool(names, {
      noRepeat: noRepeatEl.checked,
      removeWinner: removeWinnerEl.checked
    });
    lastWinner = null;
    drawWheel(names);
    drawList(names, []);
    updatePoolNote();
    if (announce) setStatus("Picker reset — everyone is back in.", "ok");
  }

  function updatePoolNote() {
    var names = classList.names();
    if (!names.length) { poolNote.textContent = "Add names to your class list to begin."; return; }
    if (removeWinnerEl.checked) {
      poolNote.textContent = pool.size() + " of " + names.length + " names still in the picker (winners are removed until you reset).";
    } else if (noRepeatEl.checked) {
      poolNote.textContent = pool.size() + " of " + names.length + " students still to be picked this round — nobody repeats until everyone has had a turn.";
    } else {
      poolNote.textContent = names.length + " students in the picker. Every spin is independent — repeats are possible.";
    }
  }

  /* ----- wheel ----- */
  function drawWheel(names) {
    var ctx = canvas.getContext("2d");
    var size = canvas.width;
    var cx = size / 2, cy = size / 2, r = size / 2 - 8;
    ctx.clearRect(0, 0, size, size);
    if (!names.length) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = "#efeafd"; ctx.fill();
      ctx.fillStyle = "#6d28d9";
      ctx.font = "700 34px -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("Add names", cx, cy);
      return;
    }
    var slice = (Math.PI * 2) / names.length;
    names.forEach(function (name, i) {
      var start = rotation + i * slice;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, start + slice);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
      if (names.length <= 40) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(start + slice / 2);
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        var fontSize = names.length <= 12 ? 30 : names.length <= 24 ? 23 : 18;
        ctx.font = "700 " + fontSize + "px -apple-system, 'Segoe UI', Roboto, sans-serif";
        var label = name.length > 16 ? name.slice(0, 15) + "…" : name;
        ctx.fillText(label, r - 18, 0);
        ctx.restore();
      }
    });
    ctx.beginPath(); ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fillStyle = "#fff"; ctx.fill();
    ctx.strokeStyle = "#e6e2f2"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#6d28d9";
    ctx.font = "800 25px -apple-system, 'Segoe UI', Roboto, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("PICK", cx, cy);
  }

  function spinWheel(winner, names) {
    var idx = names.indexOf(winner);
    var slice = (Math.PI * 2) / names.length;
    /* Pointer is at the top (-90°). Land the winner's segment centre there. */
    var target = -Math.PI / 2 - (idx * slice + slice / 2);
    var twoPi = Math.PI * 2;
    var current = ((rotation % twoPi) + twoPi) % twoPi;
    var delta = ((target - current) % twoPi + twoPi) % twoPi;
    var total = delta + twoPi * 5; // five full turns
    var startRot = rotation;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var duration = reduced ? 60 : 4200;
    var startTime = null;
    function frame(ts) {
      if (!startTime) startTime = ts;
      var t = Math.min(1, (ts - startTime) / duration);
      var eased = 1 - Math.pow(1 - t, 4);
      rotation = startRot + total * eased;
      drawWheel(names);
      if (t < 1) { requestAnimationFrame(frame); }
      else { finishPick(winner); }
    }
    requestAnimationFrame(frame);
  }

  /* ----- list mode ----- */
  function drawList(names, picked) {
    listStage.innerHTML = names.length
      ? '<div class="pick-list">' + names.map(function (n) {
          var cls = "pick-chip" + (picked.indexOf(n) !== -1 ? " done" : "");
          return '<span class="' + cls + '" data-name="' + CT.escapeHtml(n) + '">' + CT.escapeHtml(n) + "</span>";
        }).join("") + "</div>"
      : '<p class="pool-note">Add names to your class list to begin.</p>';
  }

  function cycleList(winner, names) {
    var chips = listStage.querySelectorAll(".pick-chip");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var steps = reduced ? 1 : 26;
    var step = 0;
    function tick() {
      chips.forEach(function (c) { c.classList.remove("hot"); });
      if (step >= steps) {
        chips.forEach(function (c) {
          if (c.getAttribute("data-name") === winner) c.classList.add("hot");
        });
        finishPick(winner);
        return;
      }
      var chip = chips[CT.randomInt(chips.length)];
      if (chip) chip.classList.add("hot");
      step++;
      setTimeout(tick, 55 + step * 7);
    }
    tick();
  }

  function finishPick(winner) {
    spinning = false;
    spinBtn.disabled = false;
    lastWinner = winner;
    winnerEl.textContent = winner;
    projectorName.textContent = winner;
    drawList(classList.names(), pool.pickedSoFar());
    updatePoolNote();
    if (pool.size() === 0 && removeWinnerEl.checked) {
      setStatus(winner + " picked. Everyone has been removed — press Reset picker to start again.", "ok");
    } else if (pool.size() === 0 && noRepeatEl.checked) {
      setStatus(winner + " picked — that completes the round. The next spin starts a fresh round with everyone back in.", "ok");
    } else {
      setStatus(winner + " picked.", "ok");
    }
  }

  function pick() {
    if (spinning) return;
    var names = classList.names();
    if (names.length < 1) {
      setStatus("Add your class list first — one name per line.", "warn");
      namesEl.focus();
      return;
    }
    if (!pool) resetPool(false);
    var winner = pool.pick();
    if (winner === null) {
      setStatus("Everyone has been picked and removed. Press Reset picker to put the whole class back in.", "warn");
      return;
    }
    spinning = true;
    spinBtn.disabled = true;
    winnerEl.textContent = "…";
    if (mode() === "wheel") { spinWheel(winner, names); }
    else { cycleList(winner, names); }
  }

  spinBtn.addEventListener("click", pick);
  document.getElementById("reset-btn").addEventListener("click", function () { resetPool(true); });
  noRepeatEl.addEventListener("change", function () { resetPool(false); });
  removeWinnerEl.addEventListener("change", function () { resetPool(false); });
  document.querySelectorAll('input[name="pick-mode"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      var isWheel = mode() === "wheel";
      wheelStage.style.display = isWheel ? "" : "none";
      listStage.style.display = isWheel ? "none" : "";
      if (isWheel) drawWheel(classList.names());
    });
  });

  document.getElementById("projector-btn").addEventListener("click", function () {
    projectorName.textContent = lastWinner || "Ready?";
    CT.openProjector(projector);
  });
  document.getElementById("projector-pick").addEventListener("click", function () {
    pick();
    var wait = setInterval(function () {
      if (!spinning) { projectorName.textContent = lastWinner || "Ready?"; clearInterval(wait); }
    }, 150);
  });

  resetPool(false);
})();
