/* Before the first paint: the language chosen last time, or index.html#en for a link to the English page. */
(function () {
  var l = "fa";
  try { l = localStorage.getItem("trl-lang") || l; } catch (e) {}
  if (location.hash === "#en") l = "en";
  if (location.hash === "#fa") l = "fa";
  if (l === "en") { document.documentElement.lang = "en"; document.documentElement.dir = "ltr"; }
  var c = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  try { var s = localStorage.getItem("trl-still"); if (s) still = s === "1"; } catch (e) {}
  if (still) c.setAttribute("data-still", "");
  c.classList.add("js");
})();
