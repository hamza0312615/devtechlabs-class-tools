"use strict";

/* Random number generator for teachers.
   Fairness: values come from crypto.getRandomValues (the browser's
   cryptographically strong random source), mapped into the chosen range
   with rejection sampling so every number in the range has exactly the
   same probability. Math.random is not used. Nothing is uploaded and
   draw history is kept only in memory for this session.
   Pure helpers first so they can be unit-tested in Node. */

var UINT32_RANGE = 4294967296; /* 2^32 */
var MAX_COUNT = 100;
var MIN_LIMIT = -999999;
var MAX_LIMIT = 999999;

var PRESETS = {
  "1-10": { label: "1–10", min: 1, max: 10, count: 1, allowDuplicates: true, sort: "none", coin: false },
  "1-100": { label: "1–100", min: 1, max: 100, count: 1, allowDuplicates: true, sort: "none", coin: false },
  "dice": { label: "Dice (1–6)", min: 1, max: 6, count: 1, allowDuplicates: true, sort: "none", coin: false },
  "coin": { label: "Coin flip", min: 1, max: 2, count: 1, allowDuplicates: true, sort: "none", coin: true }
};

function defaultUint32() {
  var buf = new Uint32Array(1);
  var c = typeof crypto !== "undefined" ? crypto : null;
  if (!c || typeof c.getRandomValues !== "function") {
    throw new Error("This browser does not provide crypto.getRandomValues, so numbers cannot be drawn fairly here.");
  }
  c.getRandomValues(buf);
  return buf[0];
}

/* One uniformly random integer in [min, max], both ends included.
   Rejection sampling: 2^32 rarely divides evenly by the range size, so
   raw values in the uneven leftover at the top are thrown away and
   redrawn. Every value that survives then maps to each number in the
   range exactly the same number of times — no number is favoured. */
function randomIntInclusive(min, max, nextUint32) {
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new RangeError("Minimum and maximum must be whole numbers.");
  }
  if (min > max) {
    throw new RangeError("Minimum must not be greater than maximum.");
  }
  var rangeSize = max - min + 1;
  if (rangeSize > UINT32_RANGE) {
    throw new RangeError("That range is too large to draw from fairly.");
  }
  if (rangeSize === 1) return min;
  var draw = typeof nextUint32 === "function" ? nextUint32 : defaultUint32;
  var limit = Math.floor(UINT32_RANGE / rangeSize) * rangeSize;
  var value = draw() >>> 0;
  while (value >= limit) {
    value = draw() >>> 0;
  }
  return min + (value % rangeSize);
}

function validateOptions(options) {
  var min = options.min;
  var max = options.max;
  var count = options.count;
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new RangeError("Minimum and maximum must be whole numbers.");
  }
  if (min < MIN_LIMIT || max > MAX_LIMIT) {
    throw new RangeError("Keep the range between " + MIN_LIMIT + " and " + MAX_LIMIT + ".");
  }
  if (min > max) {
    throw new RangeError("Minimum must not be greater than maximum. Swap them or fix the range, then generate again.");
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
    throw new RangeError("How many numbers must be a whole number from 1 to " + MAX_COUNT + ".");
  }
  var rangeSize = max - min + 1;
  if (!options.allowDuplicates && count > rangeSize) {
    throw new RangeError(
      "You asked for " + count + " different numbers, but " + min + " to " + max +
      " only contains " + rangeSize + (rangeSize === 1 ? " number" : " numbers") +
      ". Lower how many, widen the range, or allow repeats."
    );
  }
  return { min: min, max: max, count: count, rangeSize: rangeSize };
}

/* Draw count numbers. With repeats off, each number can appear once.
   sort: "none" (draw order), "asc" or "desc". */
function generateNumbers(options, nextUint32) {
  var opts = options || {};
  var checked = validateOptions(opts);
  var out = [];
  if (opts.allowDuplicates) {
    for (var i = 0; i < checked.count; i++) {
      out.push(randomIntInclusive(checked.min, checked.max, nextUint32));
    }
  } else {
    var seen = {};
    while (out.length < checked.count) {
      var n = randomIntInclusive(checked.min, checked.max, nextUint32);
      if (!seen[n]) {
        seen[n] = true;
        out.push(n);
      }
    }
  }
  if (opts.sort === "asc") out.sort(function (a, b) { return a - b; });
  if (opts.sort === "desc") out.sort(function (a, b) { return b - a; });
  return out;
}

function coinLabel(n) {
  return n === 1 ? "Heads" : "Tails";
}

function formatDraw(numbers, coin) {
  return numbers.map(function (n) { return coin ? coinLabel(n) : String(n); }).join(", ");
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PRESETS: PRESETS,
    MAX_COUNT: MAX_COUNT,
    randomIntInclusive: randomIntInclusive,
    validateOptions: validateOptions,
    generateNumbers: generateNumbers,
    coinLabel: coinLabel,
    formatDraw: formatDraw
  };
}

if (typeof document !== "undefined") {
  (function initNumbers() {
    var els = {
      min: document.getElementById("numbers-min"),
      max: document.getElementById("numbers-max"),
      count: document.getElementById("numbers-count"),
      duplicates: document.getElementById("numbers-duplicates"),
      sort: document.getElementById("numbers-sort"),
      generate: document.getElementById("numbers-generate"),
      copy: document.getElementById("numbers-copy"),
      fullscreen: document.getElementById("numbers-fullscreen"),
      stage: document.getElementById("numbers-stage"),
      meta: document.getElementById("numbers-meta"),
      result: document.getElementById("numbers-result"),
      status: document.getElementById("numbers-status"),
      historyWrap: document.getElementById("numbers-history-wrap"),
      history: document.getElementById("numbers-history"),
      clearHistory: document.getElementById("numbers-clear-history"),
      presets: document.querySelectorAll("[data-numbers-preset]")
    };
    if (!els.stage || !els.generate) return;

    var coinMode = false;
    var current = [];
    var history = []; /* session only: in memory, never stored or uploaded */

    function setStatus(msg, ok) {
      els.status.textContent = msg || "";
      els.status.className = "status" + (msg ? (ok ? " ok" : " warn") : "");
    }
    function readOptions() {
      return {
        min: Number(els.min.value),
        max: Number(els.max.value),
        count: Number(els.count.value),
        allowDuplicates: els.duplicates.checked,
        sort: els.sort.value
      };
    }
    function renderHistory() {
      els.historyWrap.hidden = history.length === 0;
      els.history.innerHTML = "";
      history.forEach(function (entry) {
        var li = document.createElement("li");
        li.textContent = entry;
        els.history.appendChild(li);
      });
    }
    function render(numbers, options) {
      current = numbers;
      els.meta.textContent = coinMode
        ? "Coin flip"
        : options.min + " to " + options.max + " · " + numbers.length +
          (numbers.length === 1 ? " number" : " numbers") +
          (options.allowDuplicates ? " · repeats allowed" : " · no repeats");
      els.result.innerHTML = "";
      numbers.forEach(function (n) {
        var li = document.createElement("li");
        li.textContent = coinMode ? coinLabel(n) : String(n);
        els.result.appendChild(li);
      });
      els.result.className = "numbers-result" + (numbers.length === 1 ? " numbers-single" : "");
    }
    function generate() {
      var options = readOptions();
      var numbers;
      try {
        numbers = generateNumbers(options);
      } catch (err) {
        setStatus(err.message);
        return;
      }
      render(numbers, options);
      history.unshift(
        (coinMode ? "Coin flip: " : options.min + "–" + options.max + ": ") +
        formatDraw(numbers, coinMode)
      );
      if (history.length > 10) history.length = 10;
      renderHistory();
      setStatus("");
    }
    function copyText(text, doneMsg) {
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "absolute";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        setStatus(ok ? doneMsg : "Copy did not work in this browser — select the numbers and copy them manually.", ok);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { setStatus(doneMsg, true); }, fallback);
      } else {
        fallback();
      }
    }

    els.generate.addEventListener("click", generate);
    els.copy.addEventListener("click", function () {
      if (!current.length) { setStatus("Generate numbers first, then copy the list."); return; }
      copyText(formatDraw(current, coinMode), "Copied — paste the list into your lesson plan or worksheet.");
    });
    els.clearHistory.addEventListener("click", function () {
      history = [];
      renderHistory();
      setStatus("Draw history cleared for this session.", true);
    });
    els.fullscreen.addEventListener("click", function () {
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (els.stage.requestFullscreen) {
        var p = els.stage.requestFullscreen();
        if (p && p.catch) p.catch(function () { setStatus("Fullscreen was blocked by the browser — the numbers above are still projector-sized."); });
      }
    });
    els.presets.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var preset = PRESETS[btn.getAttribute("data-numbers-preset")];
        if (!preset) return;
        els.min.value = preset.min;
        els.max.value = preset.max;
        els.count.value = preset.count;
        els.duplicates.checked = preset.allowDuplicates;
        els.sort.value = preset.sort;
        coinMode = preset.coin;
        generate();
      });
    });
    [els.min, els.max].forEach(function (input) {
      input.addEventListener("input", function () { coinMode = false; });
    });

    generate();
  })();
}
