/* Words, links, form and everything that moves in front of the world. The world itself is in world.js. */
(function () {
  "use strict";
  var html = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var all = function (q, e) { return Array.prototype.slice.call((e || document).querySelectorAll(q)); };
  var S = window.SITE || { links: [] };
  function still() { return html.hasAttribute("data-still"); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------------------------------------------------------------- two languages
  var SAY = {
    copied: ["کپی شد", "Copied"],
    pageCopied: ["لینک کپی شد", "Link copied"],
    byHand: ["مرورگر اجازه‌ی کپی نداد. لطفاً متن را انتخاب و کپی کنید.", "Your browser blocked copying. Please select the text and copy it."],
    started: ["دانلود تا چند لحظه‌ی دیگر آغاز می‌شود. پس از پایان آن، راهنمای اجرا را دنبال کنید.", "Your download should begin shortly. When it is finished, follow the steps under Getting started."],
    soon: ["نسخه‌ی {v} آماده است. لینک دانلود به‌زودی در همین صفحه قرار می‌گیرد.", "Version {v} is ready. The download link will be available here soon."],
    size: ["نسخه‌ی {v}، ⁦{m} MB⁩", "Version {v}, {m} MB"],
    needName: ["لطفاً یک نام وارد کنید.", "Please enter a name."],
    needText: ["لطفاً پیام خود را بنویسید.", "Please write a message."],
    sending: ["در حال ارسال...", "Sending..."],
    send: ["ارسال Feedback", "Send feedback"],
    notSent: ["پیام ارسال نشد. متن شما حفظ شده است. لطفاً چند دقیقه‌ی دیگر دوباره تلاش کنید.", "Your message could not be sent. Your text has been kept. Please try again in a few minutes."],
    tooMany: ["تعداد پیام‌ها زیاد است. متن شما حفظ شده است. لطفاً یک ساعت دیگر دوباره تلاش کنید.", "Too many messages have arrived. Your text has been kept. Please try again in an hour."]
  };
  var en = html.lang === "en";
  function say(k, with_) {
    var t = SAY[k][en ? 1 : 0];
    for (var n in with_ || {}) t = t.replace("{" + n + "}", with_[n]);
    return t;
  }
  var words = all("[data-en]").map(function (e) { return { e: e, fa: e.textContent, en: e.getAttribute("data-en") }; });
  var labels = all("[data-en-label]").map(function (e) { return { e: e, fa: e.getAttribute("aria-label"), en: e.getAttribute("data-en-label") }; });
  var fresh = [];                              // what has to be written again in the other language

  function speak(first) {
    var l = en ? "en" : "fa";
    html.lang = l;
    html.dir = en ? "ltr" : "rtl";
    if (!first || en) {
      words.forEach(function (w) { w.e.textContent = w[l]; });
      labels.forEach(function (w) { w.e.setAttribute("aria-label", w[l]); });
    }
    var b = $("lang");
    b.textContent = en ? "فارسی" : "English";
    b.lang = en ? "fa" : "en";
    b.dir = en ? "rtl" : "ltr";
    all(".words").forEach(split);
    all("#why-text p").forEach(lit);
    fresh.forEach(function (f) { f(first); });
    dispatchEvent(new CustomEvent("trl-lang"));
  }
  $("lang").addEventListener("click", function () {
    // the reader stays at the same place of the page
    function turn() {
      var mid = innerHeight * 0.35, keep = null, part = 0;
      all("main > section, footer").forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { keep = s; part = (mid - r.top) / r.height; } });
      en = !en;
      try { localStorage.setItem("trl-lang", en ? "en" : "fa"); } catch (e) {}
      speak(false);
      if (keep && scrollY > 4) { var r = keep.getBoundingClientRect(); scrollBy({ top: r.top + part * r.height - mid, behavior: "instant" }); }
      frame();
    }
    if (document.startViewTransition && !still()) document.startViewTransition(turn); else turn();
  });

  /** Every word of a heading in a frame of its own, so that they can rise one after the other. */
  function split(h) {
    var t = h.textContent.trim();
    h.textContent = "";
    t.split(/\s+/).forEach(function (w, i) {
      var a = document.createElement("span"), b = document.createElement("span");
      a.className = "w";
      b.textContent = w;
      b.style.setProperty("--i", i);
      a.appendChild(b);
      if (i) h.appendChild(document.createTextNode(" "));
      h.appendChild(a);
    });
  }
  /** The words of the developer light up as they come to the middle of the screen. They can be read before that as well. */
  function lit(p) {
    var t = p.textContent.trim();
    p.textContent = "";
    t.split(/\s+/).forEach(function (w, i) {
      var a = document.createElement("span");
      a.className = "lit";
      a.textContent = w;
      if (i) p.appendChild(document.createTextNode(" "));
      p.appendChild(a);
    });
  }

  // ---------------------------------------------------------------- short messages
  var saidTimer = 0;
  function said(t) {
    var b = $("said");
    b.textContent = t;
    b.classList.add("on");
    clearTimeout(saidTimer);
    saidTimer = setTimeout(function () { b.classList.remove("on"); }, 2600);
  }
  function copy(text, done) {
    var no = function () { said(say("byHand")); };
    try { navigator.clipboard.writeText(text).then(function () { said(say(done)); }, no); } catch (e) { no(); }
  }
  function burst(e, n) {
    var r = e.getBoundingClientRect();
    if (window.WORLD) WORLD.burst(r.left + r.width / 2, r.top + r.height * 0.3, n, r.width * 0.9);
  }

  // ---------------------------------------------------------------- download
  var links = (S.links || []).filter(function (l) { return l && l.url; });
  var ready = links.length > 0;
  all("[data-get]").forEach(function (e) { e.hidden = !ready; });
  all("[data-soon]").forEach(function (e) { e.hidden = ready; });
  var phone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  $("phone").hidden = !phone;
  if (ready) {
    all("a[data-get]").forEach(function (a) {
      if (a.id !== "get" && phone) return;                           // a phone is led to the section that explains it
      a.href = links[0].url;
      a.addEventListener("click", function () {
        $("get-state").textContent = say("started");
        burst(a, 60);
        $(a.id === "get" ? "steps" : "download").scrollIntoView({ block: a.id === "get" ? "center" : "start" });
      });
    });
  }
  $("sha").textContent = S.sha256 || "";
  $("sha-how").textContent = "certutil -hashfile " + (S.file || "") + " SHA256";
  $("copy-sha").addEventListener("click", function () { copy(S.sha256, "copied"); });
  $("copy-page").addEventListener("click", function () { copy(location.href.split("#")[0] + (en ? "#en" : ""), "pageCopied"); });
  fresh.push(function () {
    $("get-size").textContent = say("size", { v: S.version, m: S.sizeMB });
    $("get-state").textContent = ready ? "" : say("soon", { v: S.version });
    var m = $("mirrors");
    m.textContent = "";
    m.hidden = links.length < 2;
    links.slice(1).forEach(function (l) {
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = l.url;
      a.rel = "noopener";
      a.textContent = en ? l.en : l.fa;
      li.appendChild(a);
      m.appendChild(li);
    });
  });

  // ---------------------------------------------------------------- the form
  var form = $("form"), name = $("f-name"), text = $("f-text"), send = $("f-send"), state = $("f-state"), since = Date.now(), busy = false;
  var wrong = { name: "", text: "", state: "" };                    // which message stands where, so that it can change its language
  function show() {
    $("f-name-no").textContent = wrong.name ? say(wrong.name) : "";
    $("f-text-no").textContent = wrong.text ? say(wrong.text) : "";
    state.textContent = wrong.state ? say(wrong.state) : "";
    [[name, wrong.name], [text, wrong.text]].forEach(function (f) {
      if (f[1]) f[0].setAttribute("aria-invalid", "true"); else f[0].removeAttribute("aria-invalid");
      f[0].parentNode.classList.toggle("lit", !!f[0].value.trim());
    });
    $("f-send-t").textContent = say(busy ? "sending" : "send");
    send.disabled = busy;
  }
  fresh.push(function () { form.elements.lang.value = en ? "en" : "fa"; show(); });
  function fine() {
    wrong.name = name.value.trim() ? "" : "needName";
    wrong.text = text.value.trim() ? "" : "needText";
    return !wrong.name && !wrong.text;
  }
  [name, text].forEach(function (f) { f.addEventListener("input", function () { if (wrong.name || wrong.text) fine(); show(); }); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    wrong.state = "";
    if (!fine()) { show(); (wrong.name ? name : text).focus(); return; }
    var d = new URLSearchParams(new FormData(form));
    d.set("seconds", String(Math.round((Date.now() - since) / 1000)));
    busy = true;
    show();
    var stop = new AbortController(), late = setTimeout(function () { stop.abort(); }, 20000);
    fetch(form.getAttribute("action"), { method: "POST", body: d, headers: { Accept: "application/json" }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r.ok) { wrong.state = r.why === "many" ? "tooMany" : "notSent"; return; }
        away();
      }, function () { wrong.state = "notSent"; })
      .then(function () { clearTimeout(late); busy = false; show(); });
  });
  /** The letter burns away, and the thanks stand in its place. */
  function away() {
    function done() {
      form.classList.remove("away");
      form.hidden = true;
      text.value = "";
      $("thanks").hidden = false;
      if (!still()) enter($("thanks"), "burn");
      $("thanks").focus({ preventScroll: true });
      show();
    }
    if (still()) { done(); return; }
    var h = form.offsetHeight, i = 0;
    form.style.setProperty("--h", h + "px");
    form.classList.remove("in", "burn");
    form.classList.add("away");
    (function up() {                                                 // the embers follow the edge of the fire
      var r = form.getBoundingClientRect();
      if (window.WORLD) WORLD.burst(r.left + r.width / 2, r.top + h * i / 9, 26, r.width);
      if (++i < 10) setTimeout(up, 80); else done();
    })();
  }
  $("f-again").addEventListener("click", function () { $("thanks").hidden = true; form.hidden = false; if (!still()) enter(form, "burn"); since = Date.now(); text.focus({ preventScroll: true }); });
  if (location.hash === "#sent") { form.hidden = true; $("thanks").hidden = false; $("feedback").scrollIntoView(); }      // sent without JavaScript's help

  // ---------------------------------------------------------------- things appear when they come into view
  function enter(e, how) {
    if (how === "burn") { e.classList.add("burn"); e.style.setProperty("--h", e.offsetHeight + "px"); }
    e.classList.remove("wait", "in");
    void e.offsetWidth;
    e.classList.add("in");
    if (how === "burn") e.addEventListener("animationend", function f(q) { if (q.target === e && q.animationName === "burn") { e.classList.remove("in", "burn"); e.removeEventListener("animationend", f); } });
  }
  var plan = [];
  function stage(q, how, gap) { all(q).forEach(function (e, i) { plan.push([e, how, (gap || 0) * i]); }); }
  stage(".why h2, .get h2, .tell h2", "words");
  stage(".get-main > .lead, .get-button, .get-state, .tell-side .lead", "show", 90);
  stage(".steps-card, .tile, .fold", "burn", 70);
  stage(".form", "burn");
  stage(".credits > div", "show", 60);
  all(".steps li").forEach(function (li, i) { li.style.setProperty("--n", i); });
  var seen = "IntersectionObserver" in window && new IntersectionObserver(function (list) {
    list.forEach(function (o) {
      if (!o.isIntersecting) return;
      seen.unobserve(o.target);
      enter(o.target, o.target.dataset.how);
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  function arrange() {
    if (!seen || still()) { plan.forEach(function (p) { p[0].classList.remove("wait", "in", "burn"); }); $("steps").classList.remove("wait"); return; }
    plan.concat([[$("steps"), "", 0]]).forEach(function (p) {
      var e = p[0];
      if (e.getBoundingClientRect().top < innerHeight || e.dataset.how !== undefined) return;         // what is already on the screen simply stands there
      e.dataset.how = p[1];
      e.style.setProperty("--d", p[2] % 420 + "ms");
      if (p[1]) e.classList.add(p[1]);
      e.classList.add("wait");
      seen.observe(e);
    });
  }

  // ---------------------------------------------------------------- what follows the page as it moves
  var journey = $("about"), beats = all(".beat"), pips = all("#pips i"), view = journey.querySelector(".journey-view"), last = -1, at = null;
  var tabs = all(".bar-nav a"), mark = $("bar-mark"), here = null;
  function frame() {
    var y = scrollY, vh = innerHeight, r, p, k, i;
    $("bar").classList.toggle("on", y > vh * 0.5);
    $("bar-way").style.transform = "scaleX(" + clamp(y / Math.max(1, html.scrollHeight - vh), 0, 1).toFixed(4) + ")";
    // the three chapters
    if (!still()) {
      r = journey.getBoundingClientRect();
      p = -r.top / (r.height - vh);
      k = r.top > vh * 0.42 ? -1 : clamp(Math.floor(p * beats.length), 0, beats.length - 1);
      if (r.bottom < vh * 0.55) k = beats.length;
      view.style.setProperty("--shade", clamp(1 - r.top / vh, 0, 1) * clamp(r.bottom / vh, 0, 1));
      if (k !== last) {
        beats.forEach(function (b, n) { b.classList.toggle("gone", b.classList.contains("on") && n !== k); b.classList.toggle("on", n === k); });
        last = k;
      }
      pips.forEach(function (b, n) { b.style.setProperty("--f", clamp(p * beats.length - n, 0, 1).toFixed(3)); });
      if (beats[k]) beats[k].style.setProperty("--way", (clamp(p * beats.length - k, 0, 1) - 0.5).toFixed(3));
      // the words of the developer
      all(".lit", $("why-text")).forEach(function (w) { w.style.setProperty("--l", clamp((vh * 0.8 - w.getBoundingClientRect().top) / (vh * 0.26), 0, 1).toFixed(2)); });
    }
    // where one is
    at = null;
    ["about", "why", "download", "feedback"].forEach(function (id) { if ($(id).getBoundingClientRect().top <= vh * 0.45) at = id; });
    if (at !== here) { here = at; point(); }
  }
  function point() {
    var a = here && tabs.filter(function (t) { return t.getAttribute("href") === "#" + here; })[0];
    tabs.forEach(function (t) { t.classList.toggle("here", t === a); if (t === a) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current"); });
    mark.style.opacity = a ? 1 : 0;
    if (a) mark.style.transform = "translateX(" + (a.offsetLeft + 10) + "px) scaleX(" + (a.offsetWidth - 20) / 100 + ")";
  }
  var asked = 0;
  function soon() { if (!asked) asked = requestAnimationFrame(function () { asked = 0; frame(); }); }
  addEventListener("scroll", soon, { passive: true });
  addEventListener("resize", function () { marks.forEach(function (m) { m.fit(); }); point(); soon(); });
  fresh.push(function () { requestAnimationFrame(point); });
  // a link to the first chapter leads to where its text already stands
  all('a[href="#about"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (still()) return;
      e.preventDefault();
      scrollTo({ top: journey.offsetTop + innerHeight * 0.12, behavior: "smooth" });
    });
  });
  all('a[href="#top"]').forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); scrollTo({ top: 0, behavior: still() ? "instant" : "smooth" }); }); });

  // ---------------------------------------------------------------- the light in the hand of the reader
  var cards = all(".card");
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    addEventListener("pointermove", function (e) {
      if (still()) return;
      cards.forEach(function (c) {
        if (c.hidden) return;
        var r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, near = x > -220 && y > -220 && x < r.width + 220 && y < r.height + 220;
        c.style.setProperty("--lit", near ? 1 : 0);
        if (near) { c.style.setProperty("--x", x + "px"); c.style.setProperty("--y", y + "px"); }
      });
    }, { passive: true });
    all(".btn:not(.quiet)").forEach(function (b) {                    // a few embers fly up from a button under the hand
      var timer = 0;
      b.addEventListener("pointerenter", function () { if (!b.disabled) { burst(b, 22); clearInterval(timer); timer = setInterval(function () { burst(b, 5); }, 130); } });
      b.addEventListener("pointerleave", function () { clearInterval(timer); });
    });
  }

  // ---------------------------------------------------------------- the two marks burn in, pixel by pixel (scripts/ui/logo_reveal.gdshader)
  var marks = [], BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16; });
  function Mark(img, d, most, trim) {
    var me = this, c = document.createElement("canvas"), small = document.createElement("canvas"), x = c.getContext("2d"), q = small.getContext("2d", { willReadFrequently: true });
    var src = null, when = null, data = null, k = 0, glint = -1, run = 0, last = 0, drops = [], wait = 5, up = 1;
    small.width = d.w; small.height = d.h;
    function load(u) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = u; }); }
    function read(i) { q.clearRect(0, 0, d.w, d.h); q.drawImage(i, 0, 0); return q.getImageData(0, 0, d.w, d.h).data; }
    me.fit = function () {
      var dpr = devicePixelRatio || 1, s = most(), z = Math.max(0.5, Math.floor(Math.min(s[0] * dpr / trim[2], s[1] * dpr / trim[3]) * 2) / 2);
      up = Math.max(1, Math.ceil(z));
      z = z / dpr;
      img.style.width = trim[2] * z + "px";
      img.style.height = trim[3] * z + "px";
      c.width = d.w * up; c.height = d.h * up;
      c.style.width = d.w * z + "px"; c.style.height = d.h * z + "px";
      c.style.left = -trim[0] * z + "px"; c.style.top = -trim[1] * z + "px";
      c.style.imageRendering = up / dpr === z ? "pixelated" : "auto";
      if (data) paint();
      if (window.WORLD) WORLD.measure();
    };
    function paint() {
      var o = data.data, n = d.w * d.h, i, p, age, b, e, band, v;
      for (i = 0, p = 0; i < n; i++, p += 4) {
        if (!src[p + 3]) { o[p + 3] = 0; continue; }
        b = BAYER[(i % d.w & 3) + 4 * ((i / d.w | 0) & 3)];
        age = k * 1.06 - when[p] / 255;
        if (age < b * 0.02) { o[p + 3] = 0; continue; }
        o[p] = src[p]; o[p + 1] = src[p + 1]; o[p + 2] = src[p + 2]; o[p + 3] = src[p + 3];
        if (k < 1) {
          e = clamp(1 - age / 0.07, 0, 1);
          if (e > 0.2 + b * 0.3) { if (e > 0.55) { o[p] = 255; o[p + 1] = 224; o[p + 2] = 140; } else { o[p] = 217; o[p + 1] = 56; o[p + 2] = 20; } }
        } else if (glint >= 0) {
          band = Math.abs(when[p + 1] / 255 - glint) / 0.035;
          if (band < 1 && 1 - band > b * 0.8 + 0.1) for (v = 0; v < 3; v++) o[p + v] = Math.min(255, o[p + v] * 1.75);
        }
      }
      q.putImageData(data, 0, 0);
      drops.forEach(function (r) { q.fillStyle = "#c2303a"; q.fillRect(r.x, Math.round(r.y), 1, 2); });
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(small, 0, 0, c.width, c.height);
    }
    function tick(ms) {
      run = 0;
      var s = last ? Math.min(0.05, (ms - last) / 1000) : 0.016, busy2 = false;
      last = ms;
      if (still()) { k = 1; glint = -1; drops = []; paint(); return; }
      if (k < 1) { k = Math.min(1, k + s / 1.7); busy2 = true; }
      else {
        wait -= s;
        if (wait < 0 && glint < 0) glint = 0;
        if (glint >= 0) { glint += s / 0.95; busy2 = true; if (glint > 1.05) { glint = -1; wait = 7; } }
        if (d.drops && Math.random() < s * 0.8 && drops.length < 3) { var g = d.drops[Math.floor(Math.random() * d.drops.length)]; drops.push({ x: g[0], y: g[1], v: 0 }); }
        drops.forEach(function (r) { r.v += 90 * s; r.y += r.v * s; busy2 = true; });
        drops = drops.filter(function (r) { if (r.y >= d.h) busy2 = true; return r.y < d.h; });
      }
      if (busy2) paint();
      if (visible) go(); else last = 0;
    }
    var visible = false;
    function go() { if (!run && data) run = requestAnimationFrame(tick); }
    Promise.all([load(d.img), load(d.when)]).then(function (i) {
      src = read(i[0]);
      when = read(i[1]);
      data = q.createImageData(d.w, d.h);
      if (still()) k = 1;
      c.setAttribute("aria-hidden", "true");
      img.parentNode.appendChild(c);
      img.parentNode.classList.add("live");
      me.fit();
      new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; if (visible) go(); }, { threshold: 0.15 }).observe(img);
    }).catch(function () { img.parentNode.classList.remove("live"); });
    me.go = go;
    me.fit();
    marks.push(me);
  }
  if (window.MARKS) {
    MARKS.logo.drops = [[50, 184], [109, 188], [164, 197], [248, 195], [265, 196], [406, 201]];
    new Mark($("logo"), MARKS.logo, function () { return [html.clientWidth * 0.94, innerHeight * (innerWidth < 760 ? 0.44 : 0.545)]; }, [20, 4, 412, 225]);
    new Mark($("studio"), MARKS.studio, function () { return [Math.min(380, html.clientWidth * 0.56), 260]; }, [21, 4, 289, 189]);
  }

  // ---------------------------------------------------------------- one button stops everything that moves by itself
  var hold = $("still");
  function quiet(on) {
    if (on) html.setAttribute("data-still", ""); else html.removeAttribute("data-still");
    hold.setAttribute("aria-pressed", String(on));
    arrange();
    last = -2;
    dispatchEvent(new CustomEvent("trl-still"));
    marks.forEach(function (m) { m.go(); });
    frame();
  }
  hold.addEventListener("click", function () {
    var on = !still(), keep = here && $(here), top = keep && keep.getBoundingClientRect().top;
    try { localStorage.setItem("trl-still", on ? "1" : "0"); } catch (e) {}
    quiet(on);
    if (keep) scrollBy({ top: keep.getBoundingClientRect().top - Math.max(top, 0), behavior: "instant" });
  });
  hold.setAttribute("aria-pressed", String(still()));

  speak(true);
  arrange();
  frame();
  if (!still() && scrollY < 40) all(".hero-fa, .hero-line, .hero-do").forEach(function (e, i) { e.style.setProperty("--d", 700 + i * 130 + "ms"); e.classList.add("show", "in"); });
})();
