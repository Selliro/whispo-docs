/* Whispo Docs: dark mode, mobile menu, "On this page" highlighting and search. No dependencies. */
(function () {
  'use strict';

  var root = document.documentElement;
  var siteRoot = root.getAttribute('data-root');
  var base = siteRoot === '' ? '/' : siteRoot + '/';

  /* ---------- Dark mode ---------- */
  var themeToggle = document.querySelector('.theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var dark = root.classList.toggle('dark');
      localStorage.setItem('whispo-docs-theme', dark ? 'dark' : 'light');
    });
  }

  /* ---------- Mobile sidebar ---------- */
  var menuToggle = document.querySelector('.menu-toggle');
  function setSidebar(open) {
    document.body.classList.toggle('sidebar-open', open);
    if (menuToggle) {
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
  }
  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      setSidebar(!document.body.classList.contains('sidebar-open'));
    });
  }
  document.querySelectorAll('[data-sidebar-close]').forEach(function (el) {
    el.addEventListener('click', function () { setSidebar(false); });
  });

  // Keep the current page visible in the sidebar.
  var sidebarEl = document.querySelector('.sidebar');
  var current = sidebarEl && sidebarEl.querySelector('[aria-current="page"]');
  if (current && current.offsetTop > sidebarEl.clientHeight - 80) {
    sidebarEl.scrollTop = current.offsetTop - sidebarEl.clientHeight / 2;
  }

  /* ---------- Nav dropdown: close on outside click or Escape ---------- */
  var dropdowns = document.querySelectorAll('.nav-dropdown');
  document.addEventListener('click', function (e) {
    dropdowns.forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute('open'); });
  });

  /* ---------- On this page: highlight the section in view ---------- */
  var outlineLinks = Array.prototype.slice.call(document.querySelectorAll('.outline a'));
  if (outlineLinks.length) {
    var headings = outlineLinks.map(function (a) {
      return document.getElementById(decodeURIComponent(a.hash.slice(1)));
    });
    var ticking = false;
    var update = function () {
      ticking = false;
      var offset = 120;
      var active = 0;
      for (var i = 0; i < headings.length; i++) {
        if (headings[i] && headings[i].getBoundingClientRect().top - offset <= 0) active = i;
      }
      // At the bottom of the page, the last heading wins.
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) active = headings.length - 1;
      outlineLinks.forEach(function (a, i) { a.classList.toggle('active', i === active); });
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------- Search ---------- */
  var dialog = document.querySelector('.search-dialog');
  var input = dialog && dialog.querySelector('.search-input');
  var list = dialog && dialog.querySelector('.search-results');
  var selected = -1;

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function highlight(text, words) {
    var html = escapeHtml(text);
    if (!words.length) return html;
    var re = new RegExp('(' + words.map(function (w) { return escapeRe(escapeHtml(w)); }).join('|') + ')', 'gi');
    return html.replace(re, '<mark>$1</mark>');
  }
  function snippet(text, words) {
    var lower = text.toLowerCase();
    var at = -1;
    for (var i = 0; i < words.length && at < 0; i++) at = lower.indexOf(words[i]);
    if (at < 0) return text.slice(0, 140);
    var start = Math.max(0, at - 50);
    return (start > 0 ? '…' : '') + text.slice(start, start + 160) + (start + 160 < text.length ? '…' : '');
  }

  function search(query) {
    var words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    var index = window.WHISPO_SEARCH || [];
    var results = [];
    for (var i = 0; i < index.length; i++) {
      var e = index[i];
      var p = e.p.toLowerCase(), h = e.h.toLowerCase(), x = e.x.toLowerCase();
      var score = 0, all = true;
      for (var j = 0; j < words.length; j++) {
        var w = words[j];
        var s = 0;
        if (p.indexOf(w) >= 0) s += p.indexOf(w) === 0 ? 12 : 8;
        if (h.indexOf(w) >= 0) s += h.indexOf(w) === 0 ? 8 : 5;
        if (x.indexOf(w) >= 0) s += 1 + Math.min(3, x.split(w).length - 2);
        if (!s) { all = false; break; }
        score += s;
      }
      if (all) {
        if (!e.h) score += 2; // prefer the article itself over one of its sections
        results.push({ e: e, score: score });
      }
    }
    results.sort(function (a, b) { return b.score - a.score; });
    return results.slice(0, 20).map(function (r) { return r.e; });
  }

  function render() {
    var q = input.value.trim();
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    var results = search(q);
    selected = results.length ? 0 : -1;
    if (!q) { list.innerHTML = '<li class="search-empty">Type to search setup guides, sections and settings.</li>'; return; }
    if (!results.length) { list.innerHTML = '<li class="search-empty">No results for “' + escapeHtml(q) + '”.</li>'; return; }
    list.innerHTML = results.map(function (e, i) {
      return '<li role="option" id="sr-' + i + '" aria-selected="' + (i === 0) + '"><a href="' + base + e.u + '">' +
        '<span class="r-path">' + escapeHtml(e.h ? e.p : 'Article') + '</span>' +
        '<span class="r-title">' + highlight(e.h || e.p, words) + '</span>' +
        '<span class="r-text">' + highlight(snippet(e.x, words), words) + '</span></a></li>';
    }).join('');
    input.setAttribute('aria-activedescendant', 'sr-0');
  }

  function move(delta) {
    var items = list.querySelectorAll('li[role="option"]');
    if (!items.length) return;
    selected = (selected + delta + items.length) % items.length;
    items.forEach(function (li, i) { li.setAttribute('aria-selected', String(i === selected)); });
    items[selected].scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', 'sr-' + selected);
  }

  function openSearch() {
    if (!dialog) return;
    setSidebar(false);
    if (!dialog.open) dialog.showModal();
    input.select();
    render();
  }

  if (dialog) {
    document.querySelectorAll('[data-search-open]').forEach(function (b) { b.addEventListener('click', openSearch); });
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var link = list.querySelector('li[aria-selected="true"] a');
        if (link) { dialog.close(); window.location.href = link.href; }
      }
    });
    list.addEventListener('click', function (e) { if (e.target.closest('a')) dialog.close(); });
    // Close when clicking the backdrop.
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  }

  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape') {
      setSidebar(false);
      dropdowns.forEach(function (d) { d.removeAttribute('open'); });
    }
  });
})();
