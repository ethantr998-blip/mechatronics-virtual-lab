/*
 * English / Vietnamese switch for all pages.
 * Order: ?lang= in the address, then the saved choice, then the browser language.
 * Everything except Vietnamese falls back to English. Works without localStorage.
 */
(function (root) {
  "use strict";
  var KEY = "mvl.lang";
  function read() { try { return root.localStorage.getItem(KEY); } catch (_) { return null; } }
  function save(l) { try { root.localStorage.setItem(KEY, l); } catch (_) {} }

  var asked = new URLSearchParams(root.location.search).get("lang");
  var browser = String(root.navigator.language || "en").slice(0, 2).toLowerCase();
  var LANG = [asked, read(), browser].filter(function (l) { return l === "en" || l === "vi"; })[0] || "en";
  if (asked === LANG) save(LANG);

  root.LANG = LANG;
  root.T = function (vi, en) { return LANG === "vi" ? vi : en; };
  document.documentElement.lang = LANG;

  function apply() {
    // Static HTML is written in English; data-vi holds the Vietnamese version.
    if (LANG === "vi") {
      document.querySelectorAll("[data-vi]").forEach(function (el) { el.innerHTML = el.dataset.vi; });
      document.querySelectorAll("[data-vi-label]").forEach(function (el) { el.setAttribute("aria-label", el.dataset.viLabel); });
    }
    // Links between the pages keep the language, so the choice survives without storage.
    document.querySelectorAll("a[data-keep-lang]").forEach(function (a) {
      var u = new URL(a.getAttribute("href"), root.location.href); u.searchParams.set("lang", LANG); a.href = u.href;
    });
    document.querySelectorAll("[data-lang-switch]").forEach(function (box) {
      ["en", "vi"].forEach(function (l) {
        var b = document.createElement("button");
        b.type = "button"; b.textContent = l.toUpperCase(); b.lang = l;
        b.setAttribute("aria-label", l === "en" ? "English" : "Tiếng Việt");
        b.setAttribute("aria-pressed", String(l === LANG));
        b.addEventListener("click", function () {
          if (l === LANG) return;
          save(l);
          var u = new URL(root.location.href); u.searchParams.set("lang", l); root.location.replace(u.href);
        });
        box.appendChild(b);
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply); else apply();
})(window);
