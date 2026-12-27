(function () {
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var LAND = "cubic-bezier(0.2, 0.8, 0.3, 1)";
  var DROP = "cubic-bezier(0.5, 0, 0.8, 0.6)";

  function replay(el, name) {
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
    el.addEventListener("animationend", function () { el.classList.remove(name); }, { once: true });
  }

  /* The pile of cards on the home page: a tab pulls its card up and drops it in front. */

  function order(pile) {
    return Array.from(pile.children).sort(function (a, b) {
      return a.style.getPropertyValue("--at") - b.style.getPropertyValue("--at");
    });
  }

  function bringForward(card) {
    var cards = order(card.parentNode).filter(function (c) { return c !== card; });
    [card].concat(cards).forEach(function (c, at) {
      c.style.setProperty("--at", at);
      c.querySelector(".ms-tab").setAttribute("aria-pressed", String(at === 0));
    });
  }

  function refile(card) {
    var at = Number(card.style.getPropertyValue("--at"));
    if (at === 0 || card.parentNode.hasAttribute("data-busy")) return;
    if (reduced.matches) return bringForward(card);
    var pile = card.parentNode;
    var filed = "translateY(" + at * -9 + "px)";
    var pulled = "translateY(" + (at * -9 - 30) + "px)";
    pile.setAttribute("data-busy", "");
    var pull = card.animate([{ transform: filed }, { transform: pulled }], { duration: 120, easing: LAND, fill: "forwards" });
    pull.onfinish = function () {
      bringForward(card);
      pull.cancel();
      card.animate([{ transform: pulled }, { transform: "none" }], { duration: 140, easing: DROP });
      pile.removeAttribute("data-busy");
    };
  }

  /* Previous and next: the front card slides away, or comes back, over a copy of the old page. */

  var turning = null;

  function page() {
    return document.querySelector(".md-content__inner.md-typeset");
  }

  function below() {
    var header = document.querySelector(".md-header");
    return header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
  }

  function takeCopy(direction) {
    var card = page();
    if (!card || reduced.matches) return;
    var box = card.getBoundingClientRect();
    var top = below();
    var copy = card.cloneNode(true);
    copy.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
    copy.style.top = box.top - top + "px";
    var frame = document.createElement("div");
    frame.className = "ms-turn";
    frame.inert = true;
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "top:" + top + "px;bottom:0;left:" + box.left + "px;width:" + box.width + "px";
    frame.appendChild(copy);
    turning = { frame: frame, copy: copy, direction: direction, at: Date.now() };
  }

  function turn() {
    var t = turning;
    turning = null;
    var card = page();
    if (!t || !card || Date.now() - t.at > 3000) return;
    var away = [{ transform: "none" }, { transform: "translateX(-102%)" }];
    var options = { duration: 240, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "forwards" };
    var sheet = t.copy;
    if (t.direction === "prev") {
      var box = card.getBoundingClientRect();
      sheet = card.cloneNode(true);
      sheet.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
      sheet.style.top = box.top - below() + "px";
      t.frame.appendChild(sheet);
      options.direction = "reverse";
    }
    document.body.appendChild(t.frame);
    sheet.animate(away, options).onfinish = function () { t.frame.remove(); };
  }

  /* One listener for the document: instant navigation replaces everything under it. */

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;

    var tab = target.closest(".ms-pile__card .ms-tab");
    if (tab) return refile(tab.parentNode);

    var copy = target.closest(".md-code__button[data-md-type='copy'], .ms-cmd__copy");
    var block = copy && copy.closest(".highlight, .ms-cmd");
    if (block) return replay(block, "ms-copied");

    var link = target.closest(".ms-prevnext__link");
    if (link && !event.defaultPrevented && event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      return takeCopy(link.rel);
    }

    var toggle = target.closest("label[for^='__palette']");
    if (toggle && document.startViewTransition && !reduced.matches) {
      event.preventDefault();
      document.startViewTransition(function () { document.getElementById(toggle.htmlFor).click(); });
    }
  }, true);

  document$.subscribe(turn);
})();
