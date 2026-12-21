/* SEET — calm edition: language toggle + gentle reveal. Arabic lives in the HTML. */
(function () {
  var EN = {
    "nav.work": "Partners", "nav.about": "About", "nav.services": "Services", "nav.contact": "Contact",
    "hero.title": "We build brands a presence that is said, and seen.",
    "hero.sub": "SEET — a creative marketing agency from Al-Khobar.",
    "work.title": "Selected work", "work.all": "All work",
    "w.wekad.t": "WEKAD", "w.wekad.p": "Coffee-catering booking site and order management system",
    "w.masra.t": "Masra Anniversary", "w.masra.p": "A digital invitation shaped as a train ticket",
    "w.lundi.t": "LUNDI", "w.lundi.p": "Café opening invitation",
    "w.proud.t": "PROUD", "w.proud.p": "A luxury digital invitation for the PROUD sweet bar opening",
    "w.all": "See<br>all work",
    "about.label": "About",
    "about.text": "In Arabic, ṣeet means reputation: built quietly, passed on by people, and finally seen by everyone.",
    "about.p1": "SEET is a full-service marketing agency from Al-Khobar. We start at your brand's roots — its name, its look, its voice — and carry it to the last printed piece and the last ad served.",
    "about.p2": "We don't sell isolated posts or one-off designs. We build one connected system with one goal: your name rises, and your sales rise with it.",
    "svc.label": "Services",
    "svc.1.t": "Identity & Print", "svc.1.p": "Logo and guidelines, cards, packaging and signage — from first sketch to the last printed piece.",
    "svc.2.t": "Content Marketing", "svc.2.p": "Content strategy, production and social management in your brand's voice.",
    "svc.3.t": "Creators & Bloggers", "svc.3.p": "Influencers, creators and freelancers, carefully matched to the right audience.",
    "svc.4.t": "Paid Media", "svc.4.p": "Campaigns on Snapchat, TikTok, Instagram and Google, managed and optimised daily.",
    "svc.5.t": "Sales Growth", "svc.5.p": "Analytics, offers and conversion — impact in the numbers, not in likes.",
    "svc.6.t": "Tech Solutions", "svc.6.p": "Sales websites, online stores and management systems built around your business.",
    "clients.label": "Our partners",
    "contact.big": "Have a project?<br>Let's talk.",
    "contact.new": "New business", "contact.wa": "WhatsApp",
    "contact.visit": "Office", "contact.addr": "Al-Mukhaizeem Tower, Turki Al-Awwal St.<br>4th Floor, Office 11 — Al-Khobar",
    "contact.dir": "Map", "contact.follow": "Follow",
    "contact.join": "Careers", "contact.joinl": "Join the team",
    "ft.rights": "© 2026 SEET. All rights reserved."
  };
  var TITLE = {
    ar: "صيت — وكالة تسويق إبداعية | ما يُقال… يُرى",
    en: "SEET | Marketing Agency in Al-Khobar & the Eastern Province — Said. Seen."
  };

  var root = document.documentElement;
  var nodes = [].slice.call(document.querySelectorAll("[data-i18n]"));
  var AR = {};
  nodes.forEach(function (el) { AR[el.dataset.i18n] = el.innerHTML; });

  function setLang(l) {
    var dict = l === "en" ? EN : AR;
    nodes.forEach(function (el) {
      var v = dict[el.dataset.i18n];
      if (v != null) el.innerHTML = v;
    });
    root.lang = l;
    root.dir = l === "ar" ? "rtl" : "ltr";
    document.title = TITLE[l];
    var b = document.getElementById("langBtn");
    b.textContent = l === "ar" ? "English" : "عربي";
    b.setAttribute("aria-label", l === "ar" ? "Switch to English" : "التحويل للعربية");
    try { localStorage.setItem("seet-lang", l); } catch (e) {}
  }
  if (root.lang === "en") setLang("en");
  document.getElementById("langBtn").addEventListener("click", function () {
    setLang(root.lang === "ar" ? "en" : "ar");
  });

  // header hairline once the page moves
  var hd = document.getElementById("hd");
  function onScroll() { hd.classList.toggle("is-stuck", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // gentle reveal
  var rv = [].slice.call(document.querySelectorAll(".rv"));
  if (!("IntersectionObserver" in window)) {
    rv.forEach(function (el) { el.classList.add("in"); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  rv.forEach(function (el) { io.observe(el); });
})();
