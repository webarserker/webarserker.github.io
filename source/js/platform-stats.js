/* 全平台阅读量：数据页 + 首页计数条
 * 数据源：/stats/data.json（每日 21:30 由定时任务更新）
 * 原则：只展示真实抓取到的数字，不做任何虚拟增长。
 */
(function () {
  'use strict';

  var DATA_URL = '/stats/data.json';
  var LS_TOTAL = 'ws_stats_total_prev';
  var prefetched = null;
  var prefetching = null;

  function fetchData() {
    if (prefetched) return Promise.resolve(prefetched);
    if (prefetching) return prefetching;
    prefetching = fetch(DATA_URL + '?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { prefetched = d; return d; })
      .catch(function () { return null; });
    return prefetching;
  }

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function countUp(el, to, dur) {
    if (!el) return;
    var from = 0;
    var start = null;
    dur = dur || 900;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(from + (to - from) * eased));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = fmt(to);
    }
    requestAnimationFrame(step);
  }

  function sumViews(a) {
    var t = 0;
    var v = a.views || {};
    for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) t += v[k] || 0;
    return t;
  }

  /* ---------- 数据页 ---------- */
  function renderPage(d) {
    var root = document.getElementById('stats-root');
    if (!root || !d) return;

    var totalEl = root.querySelector('[data-stat="total"]');
    countUp(totalEl, d.total || 0, 1100);

    var deltaEl = root.querySelector('[data-stat="delta"]');
    var prev = parseInt(localStorage.getItem(LS_TOTAL) || '0', 10);
    if (deltaEl) {
      if (prev && d.total > prev) {
        deltaEl.textContent = '+' + fmt(d.total - prev) + ' 较上次';
        deltaEl.classList.add('is-up');
      } else {
        deltaEl.textContent = '';
      }
    }
    localStorage.setItem(LS_TOTAL, String(d.total || 0));

    var updEl = root.querySelector('[data-stat="updated"]');
    if (updEl) updEl.textContent = '更新于 ' + (d.updated || '—');

    var platEl = root.querySelector('[data-stat="platforms"]');
    if (platEl && d.platforms) {
      platEl.innerHTML = d.platforms.map(function (p) {
        var cls = 'stat-plat' + (p.ok ? '' : ' stat-plat--off') + ' stat-plat--' + p.key;
        var num = p.ok ? fmt(p.views) : '—';
        var tip = p.ok ? '阅读' : (p.note || '暂未接入');
        return '<div class="' + cls + '">' +
          '<span class="stat-plat-name">' + p.name + '</span>' +
          '<span class="stat-plat-num">' + num + '</span>' +
          '<span class="stat-plat-tip">' + tip + '</span>' +
          '</div>';
      }).join('');
    }

    var artEl = root.querySelector('[data-stat="articles"]');
    if (artEl && d.articles) {
      var max = 1;
      d.articles.forEach(function (a) { max = Math.max(max, sumViews(a)); });
      var sorted = d.articles.slice().sort(function (a, b) { return sumViews(b) - sumViews(a); });
      artEl.innerHTML = sorted.map(function (a) {
        var v = sumViews(a);
        var pct = Math.max(2, Math.round(v / max * 100));
        var parts = [];
        if (a.views) {
          for (var k in a.views) {
            if (a.views[k]) parts.push(k.toUpperCase() + ' ' + fmt(a.views[k]));
          }
        }
        return '<a class="stat-row" href="' + a.url + '" target="_blank" rel="noopener">' +
          '<span class="stat-row-main">' +
          '<span class="stat-row-title">' + a.title + '</span>' +
          '<span class="stat-row-meta">' + a.date + (parts.length ? ' · ' + parts.join(' · ') : '') + '</span>' +
          '<span class="stat-bar"><i style="width:' + pct + '%"></i></span>' +
          '</span>' +
          '<span class="stat-row-num">' + fmt(v) + '</span>' +
          '</a>';
      }).join('');
    }

    var xhsEl = root.querySelector('[data-stat="xhs"]');
    if (xhsEl && d.xhs) {
      var xmax = 1;
      d.xhs.forEach(function (x) { xmax = Math.max(xmax, x.views || 0); });
      xhsEl.innerHTML = d.xhs.map(function (x) {
        var pct = Math.max(2, Math.round((x.views || 0) / xmax * 100));
        return '<a class="stat-row" href="https://www.xiaohongshu.com/collection/item/6b181cd70b95000000000001" target="_blank" rel="noopener">' +
          '<span class="stat-row-main">' +
          '<span class="stat-row-title">' + x.title + '</span>' +
          '<span class="stat-row-meta">' + (x.sub || '') + '</span>' +
          '<span class="stat-bar"><i style="width:' + pct + '%"></i></span>' +
          '</span>' +
          '<span class="stat-row-num">' + fmt(x.views || 0) + '</span>' +
          '</a>';
      }).join('');
    }

    var noteEl = root.querySelector('[data-stat="note"]');
    if (noteEl) noteEl.textContent = d.note || '';
  }

  /* ---------- 首页计数条 ---------- */
  function isHome() {
    var p = location.pathname;
    return p === '/' || /^\/page\/\d+\/?$/.test(p) || p === '/index.html';
  }

  function insertHomeBar() {
    if (!isHome()) return;
    if (document.querySelector('.home-stats-bar')) return;

    var anchor = document.querySelector('#recent-posts') ||
      document.querySelector('.recent-posts') ||
      document.querySelector('#content-inner');
    if (!anchor || !anchor.parentNode) return;

    var bar = document.createElement('a');
    bar.className = 'home-stats-bar';
    bar.href = '/stats/';
    bar.innerHTML =
      '<span class="hs-label">全平台累计阅读</span>' +
      '<span class="hs-num" data-hs="num">0</span>' +
      '<span class="hs-delta" data-hs="delta"></span>' +
      '<span class="hs-go">实时数据 →</span>';
    anchor.parentNode.insertBefore(bar, anchor);

    fetchData().then(function (d) {
      if (!d) { bar.style.display = 'none'; return; }
      countUp(bar.querySelector('[data-hs="num"]'), d.total || 0, 1200);
      var prev = parseInt(localStorage.getItem(LS_TOTAL) || '0', 10);
      var delta = bar.querySelector('[data-hs="delta"]');
      if (prev && d.total > prev) {
        delta.textContent = '+' + fmt(d.total - prev);
        delta.classList.add('is-up');
      }
    });
  }

  function init() {
    fetchData().then(function (d) {
      renderPage(d);
      insertHomeBar();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  document.addEventListener('pjax:complete', function () {
    prefetched = null;
    prefetching = null;
    init();
  });
})();
