/* Classroom jobs chart — fair rotation.
   Week w (0-based), job j -> student (j + w*step) mod n, where step is
   coprime with the class size n and chosen to keep job totals balanced
   over 4/6/12-week horizons. Because step is coprime, over n weeks every
   student does every job exactly once. (A plain shift-by-one would leave
   half the class jobless for weeks — checked numerically, 1 Jan 2027.)
   Names live only in localStorage via shared.js. Nothing is uploaded. */
(function () {
  "use strict";
  var CT = window.ClassTools;
  if (!CT) return;

  var JOBS_KEY = "devtech.class.jobs.v1";
  var STARTER = ["Line leader", "Door holder", "Calendar helper", "Weather reporter",
    "Supply manager", "Paper passer", "Plant helper", "Board cleaner",
    "Lights helper", "Messenger", "Librarian", "Floor checker"];

  function parseJobs(text) { return CT.parseNames(text); }

  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  /* Rotation step: coprime with n (full cycle), minimising the spread of
     per-student job totals over 4, 6 and 12 weeks. */
  function chooseStep(n, jobCount) {
    if (n <= 1) return 1;
    var best = null;
    for (var s = 1; s < n; s++) {
      if (gcd(s, n) !== 1) continue;
      var score = 0;
      [4, 6, 12].forEach(function (W) {
        var w = Math.min(W, n), t = [], k, j;
        for (k = 0; k < n; k++) t.push(0);
        for (k = 0; k < w; k++) for (j = 0; j < jobCount; j++) t[(j + k * s) % n]++;
        score += Math.max.apply(null, t) - Math.min.apply(null, t);
      });
      var cand = { s: s, score: score, dist: Math.abs(s - jobCount) };
      if (!best || cand.score < best.score ||
          (cand.score === best.score && cand.dist < best.dist)) best = cand;
    }
    return best.s;
  }

  /* Pure rotation: returns weeks[w][j] = student name (or "" if no students). */
  function buildRotation(names, jobs, weeks) {
    var n = names.length, out = [];
    var step = chooseStep(n, jobs.length);
    for (var w = 0; w < weeks; w++) {
      var row = [];
      for (var j = 0; j < jobs.length; j++) {
        row.push(n ? names[(j + w * step) % n] : "");
      }
      out.push(row);
    }
    return out;
  }

  function totals(names, rotation) {
    var t = {};
    names.forEach(function (name) { t[name] = 0; });
    rotation.forEach(function (row) {
      row.forEach(function (name) { if (name in t) t[name]++; });
    });
    return t;
  }

  /* Full cycle length: weeks until every student has done every job once. */
  function cycleWeeks(names, jobs) {
    return names.length && jobs.length ? names.length : 0;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { buildRotation: buildRotation, totals: totals, cycleWeeks: cycleWeeks, chooseStep: chooseStep };
  }
  if (typeof document === "undefined") return;

  var $ = function (id) { return document.getElementById(id); };
  var namesEl = $("jobs-names"), jobsEl = $("jobs-list"), weeksEl = $("jobs-weeks"),
      startEl = $("jobs-start"), statusEl = $("jobs-status"),
      chartWrap = $("jobs-chart-wrap"), chartEl = $("jobs-chart"),
      cardsWrap = $("jobs-cards-wrap"), cardsEl = $("jobs-cards"),
      totalsEl = $("jobs-totals"), summaryEl = $("jobs-summary");

  var bound = null;
  var swaps = {}; /* "w:j" -> name override, same-week swaps only */
  var selected = null;
  bound = CT.bindClassList(namesEl, $("jobs-count"), render);
  try { jobsEl.value = window.localStorage.getItem(JOBS_KEY) || ""; } catch (e) { jobsEl.value = ""; }
  if (!jobsEl.value.trim()) jobsEl.value = STARTER.join("\n");

  function weekLabel(w) {
    if (startEl.value) {
      var d = new Date(startEl.value + "T12:00:00");
      if (!isNaN(d)) {
        d.setDate(d.getDate() + w * 7);
        return "Week of " + d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      }
    }
    return "Week " + (w + 1);
  }

  function current() {
    var names = bound.names();
    var jobs = parseJobs(jobsEl.value);
    var weeks = Math.max(1, Math.min(12, parseInt(weeksEl.value, 10) || 4));
    var rotation = buildRotation(names, jobs, weeks);
    Object.keys(swaps).forEach(function (key) {
      var p = key.split(":"), w = +p[0], j = +p[1];
      if (rotation[w] && j < rotation[w].length) rotation[w][j] = swaps[key];
    });
    return { names: names, jobs: jobs, weeks: weeks, rotation: rotation };
  }

  function render() {
    if (!bound) return; /* bindClassList fires onChange before returning */
    var c = current();
    try { window.localStorage.setItem(JOBS_KEY, jobsEl.value); } catch (e) { /* private mode */ }
    if (!c.names.length || !c.jobs.length) {
      chartWrap.hidden = true; cardsWrap.hidden = true;
      summaryEl.textContent = !c.names.length
        ? "Add your class list to build the chart."
        : "Add at least one job to build the chart.";
      return;
    }
    chartWrap.hidden = false; cardsWrap.hidden = false;

    var cycle = cycleWeeks(c.names, c.jobs);
    var warn = c.jobs.length > c.names.length
      ? " You have more jobs than students, so some students hold two jobs in the same week — trim the job list or accept doubles."
      : "";
    summaryEl.textContent = c.names.length + " students · " + c.jobs.length + " jobs · " +
      c.weeks + " weeks shown. A full fair cycle is " + cycle + " weeks: by then every student has done every job exactly once." + warn;

    var html = "<thead><tr><th scope=\"col\">Job</th>";
    for (var w = 0; w < c.weeks; w++) html += "<th scope=\"col\">" + CT.escapeHtml(weekLabel(w)) + "</th>";
    html += "</tr></thead><tbody>";
    c.jobs.forEach(function (job, j) {
      html += "<tr><th scope=\"row\">" + CT.escapeHtml(job) + "</th>";
      for (var w2 = 0; w2 < c.weeks; w2++) {
        var sel = selected && selected.w === w2 && selected.j === j;
        html += "<td><button type=\"button\" class=\"job-cell" + (sel ? " job-cell-selected" : "") +
          "\" data-w=\"" + w2 + "\" data-j=\"" + j + "\" aria-label=\"Swap " +
          CT.escapeHtml(c.rotation[w2][j]) + ", " + CT.escapeHtml(job) + ", " + CT.escapeHtml(weekLabel(w2)) + "\">" +
          CT.escapeHtml(c.rotation[w2][j]) + "</button></td>";
      }
      html += "</tr>";
    });
    html += "</tbody>";
    chartEl.innerHTML = html;

    /* Job cards for week 1 (the week you print and pin up). */
    cardsEl.innerHTML = c.jobs.map(function (job, j) {
      return "<article class=\"job-card\"><p class=\"job-card-job\">" + CT.escapeHtml(job) +
        "</p><p class=\"job-card-name\">" + CT.escapeHtml(c.rotation[0][j]) + "</p></article>";
    }).join("");

    var t = totals(c.names, c.rotation);
    var counts = c.names.map(function (name) { return t[name]; });
    var lo = Math.min.apply(null, counts), hi = Math.max.apply(null, counts);
    totalsEl.innerHTML = "<p><strong>Fairness check:</strong> over these " + c.weeks +
      " weeks each student holds between " + lo + " and " + hi + " jobs" +
      (hi - lo <= 1 ? " — counts differ by at most one, so nobody is carrying the class."
        : " — the rotation step is chosen to keep these as even as the numbers allow, and they level out completely over the full cycle.") +
      "</p><p class=\"hint\">" + c.names.map(function (name) {
        return CT.escapeHtml(name) + ": " + t[name];
      }).join(" · ") + "</p>";
  }

  chartEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".job-cell");
    if (!btn) return;
    var w = +btn.getAttribute("data-w"), j = +btn.getAttribute("data-j");
    if (!selected) { selected = { w: w, j: j }; render(); return; }
    if (selected.w === w && selected.j === j) { selected = null; render(); return; }
    if (selected.w !== w) {
      statusEl.textContent = "Swaps stay inside one week, so the rotation stays fair. Pick a second name in " + weekLabel(selected.w) + ".";
      return;
    }
    var c = current();
    var a = c.rotation[w][selected.j], b = c.rotation[w][j];
    swaps[w + ":" + selected.j] = b;
    swaps[w + ":" + j] = a;
    selected = null;
    statusEl.textContent = "Swapped " + a + " and " + b + " in " + weekLabel(w) + ".";
    render();
  });

  [jobsEl, weeksEl, startEl].forEach(function (el) {
    el.addEventListener("input", function () { swaps = {}; selected = null; render(); });
  });

  $("jobs-starter").addEventListener("click", function () {
    jobsEl.value = STARTER.join("\n"); swaps = {}; render();
    statusEl.textContent = "Starter jobs loaded — edit the list to match your room.";
  });
  $("jobs-sample").addEventListener("click", function () {
    bound.setText(CT.SAMPLE.join("\n"));
    statusEl.textContent = "Sample class loaded. Replace it with your real list when ready.";
  });
  $("jobs-clear-swaps").addEventListener("click", function () {
    swaps = {}; selected = null; render();
    statusEl.textContent = "Swaps cleared — back to the pure fair rotation.";
  });
  $("jobs-print").addEventListener("click", function () { window.print(); });
  $("jobs-copy").addEventListener("click", function () {
    var c = current();
    var lines = ["Job\t" + Array.from({ length: c.weeks }, function (_, w) { return weekLabel(w); }).join("\t")];
    c.jobs.forEach(function (job, j) {
      lines.push(job + "\t" + c.rotation.map(function (row) { return row[j]; }).join("\t"));
    });
    var text = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        statusEl.textContent = "Chart copied — paste it into a spreadsheet or document.";
      }, function () { statusEl.textContent = "Copy was blocked by the browser. Print the chart instead."; });
    } else {
      statusEl.textContent = "Copy is not available in this browser. Print the chart instead.";
    }
  });

  render();
})();
