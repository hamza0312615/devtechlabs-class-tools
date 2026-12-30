"use strict";

/* Classroom timer — pure helpers first so they can be unit-tested in Node. */

function formatTime(totalSeconds) {
  var s = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
  var h = Math.floor(s / 3600);
  var m = Math.floor((s % 3600) / 60);
  var sec = s % 60;
  var mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  var ss = String(sec).padStart(2, "0");
  return h > 0 ? h + ":" + mm + ":" + ss : mm + ":" + ss;
}

/* Wall-clock remaining time: derived from an end timestamp, so a
   background tab or a sleeping laptop cannot make the timer drift. */
function remainingFromEnd(endAt, now) {
  return Math.max(0, endAt - now);
}

function timerState(remainingMs, finished) {
  if (finished || remainingMs <= 0) return "finished";
  if (remainingMs <= 10000) return "last-seconds";
  if (remainingMs <= 60000) return "last-minute";
  return "plenty";
}

function clampDurationSeconds(minutes, seconds) {
  var total = Math.round((Number(minutes) || 0) * 60 + (Number(seconds) || 0));
  if (!isFinite(total) || total < 1) return null;
  return Math.min(total, 24 * 60 * 60);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { formatTime, remainingFromEnd, timerState, clampDurationSeconds };
}

if (typeof document !== "undefined") {
  (function initTimer() {
    var STORAGE_KEY = "devtech.classTimer.v1";
    var RING_CIRCUMFERENCE = 2 * Math.PI * 104;

    var els = {
      stage: document.getElementById("timer-stage"),
      activityDisplay: document.getElementById("timer-activity-display"),
      countdown: document.getElementById("timer-countdown"),
      stateLabel: document.getElementById("timer-state"),
      ring: document.getElementById("timer-ring-progress"),
      bar: document.getElementById("timer-bar-fill"),
      barWrap: document.getElementById("timer-bar"),
      announce: document.getElementById("timer-announce"),
      status: document.getElementById("timer-status"),
      startPause: document.getElementById("timer-start-pause"),
      reset: document.getElementById("timer-reset"),
      addMinute: document.getElementById("timer-add-minute"),
      fullscreen: document.getElementById("timer-fullscreen"),
      exitFallback: document.getElementById("timer-exit-fallback"),
      activityInput: document.getElementById("timer-activity"),
      customMinutes: document.getElementById("timer-custom-minutes"),
      customSeconds: document.getElementById("timer-custom-seconds"),
      customApply: document.getElementById("timer-custom-apply"),
      soundToggle: document.getElementById("timer-sound"),
      soundTest: document.getElementById("timer-sound-test"),
      presets: Array.prototype.slice.call(document.querySelectorAll("[data-preset-minutes]"))
    };
    if (!els.stage || !els.countdown) return;

    var originalTitle = document.title;
    var totalMs = 5 * 60 * 1000;
    var remainingMs = totalMs;
    var endAt = null;          /* timestamp while running, else null */
    var ticker = null;
    var finished = false;
    var audioCtx = null;

    /* ---- restore last duration / label / sound choice ---- */
    try {
      var saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
      if (saved) {
        if (saved.durationSeconds >= 1 && saved.durationSeconds <= 86400) {
          totalMs = saved.durationSeconds * 1000;
          remainingMs = totalMs;
        }
        if (typeof saved.label === "string") els.activityInput.value = saved.label.slice(0, 80);
        if (typeof saved.sound === "boolean") els.soundToggle.checked = saved.sound;
      }
    } catch (e) { /* localStorage unavailable — timer still works */ }

    function persist() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          durationSeconds: Math.round(totalMs / 1000),
          label: els.activityInput.value.slice(0, 80),
          sound: els.soundToggle.checked
        }));
      } catch (e) { /* ignore */ }
    }

    function isRunning() { return endAt !== null; }

    function currentRemaining() {
      return isRunning() ? remainingFromEnd(endAt, Date.now()) : remainingMs;
    }

    var STATE_TEXT = {
      "plenty": "Plenty of time",
      "last-minute": "Last minute — start finishing up",
      "last-seconds": "Last 10 seconds",
      "finished": "Time's up"
    };

    function render() {
      var rem = currentRemaining();
      var state = timerState(rem, finished);
      var fraction = totalMs > 0 ? Math.min(1, Math.max(0, rem / totalMs)) : 0;

      els.countdown.textContent = formatTime(rem / 1000);
      els.activityDisplay.textContent = els.activityInput.value.trim() || "Classroom timer";
      els.stateLabel.textContent = finished
        ? STATE_TEXT.finished
        : (isRunning() ? STATE_TEXT[state]
           : (rem < totalMs ? "Paused — " + STATE_TEXT[state].toLowerCase() : "Ready when you are"));
      els.stage.dataset.state = state;
      els.stage.classList.toggle("is-running", isRunning());
      els.stage.classList.toggle("is-finished", finished);

      /* Shrinking ring + bar: size carries the message, not colour alone. */
      els.ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
      els.ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - fraction));
      els.bar.style.width = (fraction * 100).toFixed(2) + "%";
      els.barWrap.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));

      els.startPause.textContent = isRunning() ? "Pause" : (finished ? "Start again" : (rem < totalMs ? "Resume" : "Start"));
      els.presets.forEach(function (btn) {
        var presetMs = Number(btn.dataset.presetMinutes) * 60 * 1000;
        btn.setAttribute("aria-pressed", String(presetMs === totalMs && !finished));
      });

      if (isRunning()) {
        document.title = formatTime(rem / 1000) + " — " + (els.activityInput.value.trim() || "Classroom timer");
      } else if (finished) {
        document.title = "Time's up — Classroom Timer";
      } else {
        document.title = originalTitle;
      }
    }

    function stopTicker() {
      if (ticker !== null) { window.clearInterval(ticker); ticker = null; }
    }

    function tick() {
      if (currentRemaining() <= 0) { finish(); return; }
      render();
    }

    function start() {
      if (finished || remainingMs <= 0) { remainingMs = totalMs; finished = false; }
      endAt = Date.now() + remainingMs;
      stopTicker();
      ticker = window.setInterval(tick, 100);
      els.status.textContent = "";
      render();
    }

    function pause() {
      remainingMs = currentRemaining();
      endAt = null;
      stopTicker();
      render();
    }

    function reset() {
      endAt = null;
      stopTicker();
      finished = false;
      remainingMs = totalMs;
      els.announce.textContent = "";
      els.status.textContent = "";
      render();
    }

    function setDuration(seconds) {
      totalMs = seconds * 1000;
      endAt = null;
      stopTicker();
      finished = false;
      remainingMs = totalMs;
      els.announce.textContent = "";
      els.status.textContent = "Timer set to " + formatTime(seconds) + ". Press Start when the class is ready.";
      persist();
      render();
    }

    function finish() {
      endAt = null;
      stopTicker();
      remainingMs = 0;
      finished = true;
      render();
      /* aria-live announces the finish once — never every second. */
      els.announce.textContent = "Time's up" + (els.activityInput.value.trim() ? " for " + els.activityInput.value.trim() : "") + ".";
      playChime();
    }

    /* ---- gentle end sound via Web Audio (no audio file needed) ---- */
    function ensureAudio() {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    }

    function playChime() {
      if (!els.soundToggle.checked) return;
      var ctx = ensureAudio();
      if (!ctx) return;
      var notes = [523.25, 659.25, 783.99]; /* C5 E5 G5 — soft, not a buzzer */
      notes.forEach(function (freq, i) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var t = ctx.currentTime + i * 0.22;
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.18, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.6);
      });
    }

    /* ---- controls ---- */
    els.startPause.addEventListener("click", function () {
      ensureAudio(); /* unlock audio on a user gesture so the chime can play later */
      if (isRunning()) pause(); else start();
    });
    els.reset.addEventListener("click", reset);
    els.addMinute.addEventListener("click", function () {
      totalMs += 60 * 1000;
      if (isRunning()) endAt += 60 * 1000;
      else if (!finished) remainingMs += 60 * 1000;
      if (finished) { finished = false; remainingMs = 60 * 1000; totalMs = 60 * 1000; }
      els.announce.textContent = "";
      els.status.textContent = "One minute added.";
      persist();
      render();
    });
    els.presets.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setDuration(Number(btn.dataset.presetMinutes) * 60);
      });
    });
    els.customApply.addEventListener("click", function () {
      var seconds = clampDurationSeconds(els.customMinutes.value, els.customSeconds.value);
      if (seconds === null) {
        els.status.textContent = "Enter at least 1 second — for example 4 minutes 30 seconds.";
        els.status.className = "status warn";
        return;
      }
      els.status.className = "status";
      setDuration(seconds);
    });
    els.activityInput.addEventListener("input", function () { persist(); render(); });
    els.soundToggle.addEventListener("change", persist);
    els.soundTest.addEventListener("click", function () {
      if (!els.soundToggle.checked) {
        els.status.textContent = "Sound is off — tick “Play a gentle sound” first, then test.";
        els.status.className = "status warn";
        return;
      }
      els.status.className = "status";
      els.status.textContent = "That is the sound the class will hear when time runs out.";
      playChime();
    });

    /* ---- fullscreen / projector mode with a graceful fallback ---- */
    function enterFullscreen() {
      if (els.stage.requestFullscreen) {
        var p = els.stage.requestFullscreen();
        if (p && p.catch) p.catch(function () { els.stage.classList.add("timer-fallback-full"); });
      } else {
        els.stage.classList.add("timer-fallback-full");
      }
      els.exitFallback.hidden = false;
    }
    function exitFullscreen() {
      els.stage.classList.remove("timer-fallback-full");
      els.exitFallback.hidden = true;
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
    }
    els.fullscreen.addEventListener("click", function () {
      if (document.fullscreenElement || els.stage.classList.contains("timer-fallback-full")) exitFullscreen();
      else enterFullscreen();
    });
    els.exitFallback.addEventListener("click", exitFullscreen);
    document.addEventListener("fullscreenchange", function () {
      if (!document.fullscreenElement) els.exitFallback.hidden = true;
    });

    /* ---- keyboard: Space start/pause, R reset, F fullscreen ---- */
    document.addEventListener("keydown", function (event) {
      var t = event.target;
      var typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" ||
                         t.tagName === "SELECT" || t.isContentEditable);
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === " " && t.tagName !== "BUTTON" && t.tagName !== "A") {
        event.preventDefault();
        ensureAudio();
        if (isRunning()) pause(); else start();
      } else if (event.key === "r" || event.key === "R") {
        reset();
      } else if (event.key === "f" || event.key === "F") {
        if (document.fullscreenElement || els.stage.classList.contains("timer-fallback-full")) exitFullscreen();
        else enterFullscreen();
      }
    });

    /* Keep the display honest after sleep / tab switches. */
    document.addEventListener("visibilitychange", function () { if (isRunning()) tick(); });

    render();
  })();
}
