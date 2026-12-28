/* Homepage saved-class-list editor — class.devtechlabs.xyz */
(function () {
  "use strict";
  var CT = window.ClassTools;
  var namesEl = document.getElementById("names");
  if (!namesEl) return;
  var countEl = document.getElementById("name-count");
  var statusEl = document.getElementById("status");
  var classList = CT.bindClassList(namesEl, countEl);
  document.getElementById("sample-btn").addEventListener("click", function () {
    classList.setText(CT.SAMPLE.join("\n"));
    statusEl.textContent = "Sample class of 24 loaded — try any tool above, it will already know these names.";
    statusEl.className = "status ok";
  });
  document.getElementById("clear-btn").addEventListener("click", function () {
    classList.clear();
    statusEl.textContent = "Saved class list cleared from this browser. Nothing was ever uploaded, so there is nothing else to delete.";
    statusEl.className = "status ok";
  });
})();
