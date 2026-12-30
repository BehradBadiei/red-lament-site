/* One question before something is deleted for good. Everything else in the panel works without JavaScript. */
document.addEventListener("submit", function (e) {
  var q = e.target.getAttribute("data-sure");
  if (q && !window.confirm(q)) e.preventDefault();
});
