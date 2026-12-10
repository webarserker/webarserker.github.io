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
        var tip = p.ok ? (p.key === 'site' ? '阅读 · 含首页归档' : '阅读') : (p.note || '暂未接入');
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
      var xlist = d.xhs.slice().sort(function (a, b) {
        function day(t) { var m = /Day\s*(\d+)/i.exec(t || ''); return m ? +m[1] : 999; }
        return day(b.title) - day(a.title);
      });
      xhsEl.innerHTML = xlist.map(function (x) {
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

    var nowEl = root.querySelector('[data-stat="now"]');
    if (nowEl) nowEl.textContent = '页面刷新于 ' + nowHMS();
  }

  /* ---------- 时钟 / 标签页 ---------- */
  var clockTimer = null;
  var titleTimer = null;
  var lastTotal = 0;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function nowHM() { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function nowHMS() {
    var d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function updateTitle() {
    if (!lastTotal) return;
    var base = document.title.replace(/^\d{2}:\d{2} · [\d,]+ 阅读 · /, '');
    document.title = nowHM() + ' · ' + fmt(lastTotal) + ' 阅读 · ' + base;
  }

  /* 翻页时钟：每个数字一格，变数字时翻一下 */
  function buildFlip(el) {
    if (el._cells) return;
    el.innerHTML = '';
    el._cells = [];
    var tpl = ['d', 'd', ':', 'd', 'd', ':', 'd', 'd'];
    tpl.forEach(function (kind) {
      if (kind === ':') {
        var sep = document.createElement('span');
        sep.className = 'fc-sep';
        sep.textContent = ':';
        el.appendChild(sep);
        el._cells.push(null);
      } else {
        var cell = document.createElement('span');
        cell.className = 'fc';
        cell.innerHTML = '<span class="fc-in">0</span>';
        el.appendChild(cell);
        el._cells.push(cell);
      }
    });
  }

  function tickFlip(el, str) {
    if (!el || !el.isConnected) return;
    buildFlip(el);
    for (var i = 0; i < str.length; i++) {
      var cell = el._cells[i];
      if (!cell) continue;
      var ch = str.charAt(i);
      if (cell.getAttribute('data-v') === ch) continue;
      cell.setAttribute('data-v', ch);
      var inner = cell.firstChild;
      cell.classList.add('is-flip');
      (function (cell, inner, ch) {
        setTimeout(function () {
          if (!inner) return;
          inner.textContent = ch;
          cell.classList.remove('is-flip');
        }, 150);
      })(cell, inner, ch);
    }
  }

  function startClock(els) {
    var list = Array.isArray(els) ? els : [els];
    if (clockTimer) clearInterval(clockTimer);
    function run() {
      var t = nowHMS();
      list.forEach(function (el) {
        if (!el || !el.isConnected) return;
        if (el.getAttribute('data-bl') === 'clock') tickFlip(el, t);
        else el.textContent = t;
      });
    }
    run();
    clockTimer = setInterval(run, 1000);
  }

  /* ---------- 文章地图：每个平台条目后标注该平台阅读量 ---------- */
  function normTitle(t) {
    return (t || '').replace(/[《》\s]/g, '');
  }

  function stagePlatform(name) {
    if (/本站/.test(name)) return 'site';
    if (/CSDN/i.test(name)) return 'csdn';
    if (/掘金/.test(name)) return 'juejin';
    if (/博客园/.test(name)) return 'cnblogs';
    if (/小红书/.test(name)) return 'xhs';
    return '';
  }

  function injectStageViews() {
    var grid = document.querySelector('.stage-grid');
    if (!grid) return;

    fetchData().then(function (d) {
      if (!d) return;

      var byTitle = {};
      var keys = [];
      (d.articles || []).forEach(function (a) {
        var k = normTitle(a.title);
        byTitle[k] = a.views || {};
        keys.push(k);
      });

      function overlap(a, b) {
        if (!a || !b) return 0;
        var set = {}, hit = 0, i;
        for (i = 0; i < b.length; i++) set[b.charAt(i)] = 1;
        for (i = 0; i < a.length; i++) if (set[a.charAt(i)]) hit++;
        return hit / Math.max(a.length, b.length);
      }

      function findViews(t) {
        if (byTitle[t]) return byTitle[t];
        var best = null, bestScore = 0;
        keys.forEach(function (k) {
          var sc = overlap(t, k);
          if (sc > bestScore) { bestScore = sc; best = k; }
        });
        return bestScore >= 0.72 ? byTitle[best] : null;
      }
      var xhsByTitle = {};
      (d.xhs || []).forEach(function (x) {
        xhsByTitle[normTitle(x.title)] = x.views || 0;
      });

      [].forEach.call(grid.querySelectorAll('.stage-card'), function (card) {
        var nameEl = card.querySelector('.stage-name');
        var key = stagePlatform(nameEl ? nameEl.textContent : '');
        if (!key) return;

        var sum = 0;
        [].forEach.call(card.querySelectorAll('.stage-list li a'), function (a) {
          if (a.querySelector('.stage-views')) return;
          var tEl = a.querySelector('.stage-title');
          if (!tEl) return;
          var t = normTitle(tEl.textContent);
          var n;
          if (key === 'xhs') n = xhsByTitle[t];
          else {
            var rec = findViews(t);
            n = rec ? rec[key] : undefined;
          }

          if (typeof n === 'number' && n > 0) sum += n;

          var sp = document.createElement('span');
          sp.className = 'stage-views';
          sp.textContent = (n !== undefined && n !== null && n > 0) ? fmt(n) : '—';
          sp.title = '该平台阅读量';
          a.appendChild(sp);
        });

        // 卡片头条：篇数 + 该平台合计阅读
        var metaEl = card.querySelector('.stage-meta');
        if (metaEl && !metaEl.querySelector('.stage-total')) {
          var tt = document.createElement('span');
          tt.className = 'stage-total';
          tt.textContent = ' · ' + (sum > 0 ? fmt(sum) + ' 阅读' : '— 阅读');
          metaEl.appendChild(tt);
        }
      });
    });
  }

  /* ---------- 首页容器（插到文章列内部，避免被 content-inner 的 flex 行挤成竖条） ---------- */
  function homeWrap() {
    if (!isHome()) return null;
    var col = document.querySelector('#recent-posts') || document.querySelector('.recent-posts');
    if (!col) return null;
    var w = col.querySelector('.home-live-wrap');
    if (!w) {
      w = document.createElement('div');
      w.className = 'home-live-wrap';
      col.insertBefore(w, col.firstChild);
    }
    return w;
  }

  /* ---------- 顶部轮播图上的实况胶囊（时钟 + 全平台阅读） ---------- */
  function makePill(extraClass) {
    var box = document.createElement('a');
    box.className = 'banner-live' + (extraClass ? ' ' + extraClass : '');
    box.href = '/stats/';
    box.innerHTML =
      '<span class="bl-clock" data-bl="clock"></span>' +
      '<span class="bl-sep"></span>' +
      '<span class="bl-read"><i class="bl-dot"></i>全平台 <b data-bl="read">—</b> 阅读</span>';
    return box;
  }

  function injectBannerLive() {
    if (!isHome()) return;
    var ph = document.getElementById('page-header');
    if (!ph) return;

    var boxes = [];

    // 桌面：右下角
    if (!ph.querySelector('.banner-live--corner')) {
      var corner = makePill('banner-live--corner');
      ph.appendChild(corner);
      boxes.push(corner);
    }
    // 手机：站点信息（logo / 标题）下方居中
    var info = ph.querySelector('#site-info') || ph.querySelector('.site-info');
    if (info && !info.querySelector('.banner-live--center')) {
      var center = makePill('banner-live--center');
      info.insertBefore(center, info.firstChild);
      boxes.push(center);
    }
    if (!boxes.length) return;

    fetchData().then(function (d) {
      if (!d) return;
      boxes.forEach(function (box) {
        var b = box.querySelector('[data-bl="read"]');
        if (b) b.textContent = fmt(d.total || 0);
      });
    });
  }

  /* ---------- 文章卡片上的阅读量 ---------- */
  function normPath(u) {
    try {
      var p = new URL(u, location.origin).pathname;
      return p.replace(/\/index\.html$/, '/').replace(/\/+$/, '');
    } catch (e) { return ''; }
  }

  function injectPostViews() {
    var items = document.querySelectorAll('.recent-post-item');
    var isPost = !!document.querySelector('#post');
    if (!items.length && !isPost) return;
    fetchData().then(function (d) {
      if (!d || !d.articles) return;
      var map = {};
      d.articles.forEach(function (a) { map[normPath(a.url)] = sumViews(a); });
      [].forEach.call(items, function (item) {
        if (item.querySelector('.post-views')) return;
        var a = item.querySelector('.article-title a') || item.querySelector('.post_cover a');
        if (!a) return;
        var n = map[normPath(a.getAttribute('href'))];
        if (n === undefined) return;
        var meta = item.querySelector('.article-meta-wrap') || item.querySelector('.recent-post-info');
        if (!meta) return;
        var span = document.createElement('span');
        span.className = 'post-views';
        span.title = '全平台合计（CSDN / 博客园 / 本站）';
        span.innerHTML = '<i class="fas fa-eye"></i> ' + fmt(n) + ' 阅读';
        if (!n) span.classList.add('is-zero');
        meta.appendChild(span);
      });

      // 文章详情页
      if (isPost) {
        var pm = document.querySelector('#post-meta .meta-firstline') || document.querySelector('#post-meta');
        if (pm && !document.querySelector('.post-views--detail')) {
          var n2 = map[normPath(location.pathname)];
          if (n2 && n2 > 0) {
            var sp = document.createElement('span');
            sp.className = 'post-views post-views--detail';
            sp.title = '全平台合计（CSDN / 博客园 / 本站）';
            sp.innerHTML = '<i class="fas fa-eye"></i> 全平台 ' + fmt(n2) + ' 阅读';
            pm.appendChild(sp);
          }
        }
      }
    });
  }

  /* ---------- 首页计数条 ---------- */
  function isHome() {
    var p = location.pathname;
    return p === '/' || /^\/page\/\d+\/?$/.test(p) || p === '/index.html';
  }

  function insertHomeBar() {
    if (!isHome()) return;
    if (document.querySelector('.home-stats-bar')) return;

    var wrap = homeWrap();
    if (!wrap) return;

    var bar = document.createElement('a');
    bar.className = 'home-stats-bar';
    bar.href = '/stats/';
    bar.innerHTML =
      '<span class="hs-label">全平台累计阅读</span>' +
      '<span class="hs-num" data-hs="num">0</span>' +
      '<span class="hs-delta" data-hs="delta"></span>' +
      '<span class="hs-go">实时数据 →</span>';
    wrap.appendChild(bar);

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

  /* ---------- 文章底部：订阅 / 留言 ---------- */
  function cleanScrollDown() {
    var sd = document.getElementById('scroll-down');
    if (!sd) return;
    [].slice.call(sd.querySelectorAll('i, .scroll-down-effects')).forEach(function (n) {
      if (n.parentNode) n.parentNode.removeChild(n);
    });
  }

  function injectSubscribeCard() {
    if (!document.querySelector('#post #article-container')) return;
    if (document.querySelector('.post-subscribe')) return;

    var post = document.querySelector('#post');
    if (!post) return;

    var box = document.createElement('div');
    box.className = 'post-subscribe';
    box.innerHTML =
      '<div class="ps-title"><i class="fas fa-envelope-open-text"></i> 写到这儿了，后面还有</div>' +
      '<div class="ps-desc">留个邮箱，新文第一时间发你；不想留就随便骂两句也行。不会公开，也不会给任何人。</div>' +
      '<a class="ps-btn" href="https://my.feishu.cn/share/base/shrcnJiNhaSbDWvhsdXm6HY9WXd" target="_blank" rel="noopener">去留言 / 订阅 →</a>';
    var anchorEl = post.querySelector('#pagination') || post.querySelector('.post-pagination') ||
                   post.querySelector('#related-posts') || post.querySelector('.relatedPosts');
    if (anchorEl && anchorEl.parentNode) anchorEl.parentNode.insertBefore(box, anchorEl);
    else post.appendChild(box);
  }

  /* ---------- 首页：订阅入口 ---------- */
  function injectHomeSubscribe() {
    if (!isHome()) return;
    if (document.querySelector('.home-subscribe')) return;
    var info = document.getElementById('site-info');
    if (!info) return;
    var a = document.createElement('a');
    a.className = 'home-subscribe';
    a.href = 'https://my.feishu.cn/share/base/shrcnJiNhaSbDWvhsdXm6HY9WXd';
    a.target = '_blank';
    a.rel = 'noopener';
    a.innerHTML = '<i class="fas fa-envelope"></i> 想追后续？留个邮箱 <span class="hs-arrow">→</span>';
    info.appendChild(a);
  }

  /* ---------- 侧边栏：订阅卡片（sticky） ---------- */
  function injectAsideSubscribe() {
    var aside = document.getElementById('aside-content');
    if (!aside) return;
    if (aside.querySelector('.card-subscribe')) return;
    var c = document.createElement('div');
    c.className = 'card-widget card-subscribe';
    c.innerHTML =
      '<div class="cs-head"><i class="fas fa-envelope-open-text"></i> 想要新文提醒？</div>' +
      '<div class="cs-body">留个邮箱，更新第一时间发到你那儿；不想留邮箱，直接骂我两句也行。</div>' +
      '<a class="cs-btn" href="https://my.feishu.cn/share/base/shrcnJiNhaSbDWvhsdXm6HY9WXd" target="_blank" rel="noopener">去留言 / 订阅 →</a>';
    aside.insertBefore(c, aside.firstChild);
  }

  /* ---------- 分类页合并标签云 ---------- */
  function mergeTagCloud() {
    if (location.pathname.indexOf('/categories') !== 0) return;
    if (document.querySelector('.merged-tag-cloud')) return;
    var host = document.querySelector('.category-lists');
    if (!host) return;
    fetch('/tags/', { credentials: 'same-origin' })
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var cloud = doc.querySelector('.tag-cloud-list');
        if (!cloud) return;
        var wrap = document.createElement('div');
        wrap.className = 'merged-tag-cloud';
        wrap.innerHTML = '<h2 class="mtg-title"><i class="fas fa-tags"></i> 全部标签</h2>';
        wrap.appendChild(cloud);
        host.parentNode.insertBefore(wrap, host.nextSibling);
      })
      .catch(function () {});
  }

  function init() {
    cleanScrollDown();
    injectSubscribeCard();
    injectHomeSubscribe();
    injectAsideSubscribe();
    mergeTagCloud();
    fetchData().then(function (d) {
      renderPage(d);
      injectBannerLive();
      insertHomeBar();
      injectPostViews();
      injectStageViews();
      startClock([].slice.call(document.querySelectorAll('[data-bl="clock"],[data-stat="now"]')));
      if (d && d.total) {
        lastTotal = d.total;
        updateTitle();
        if (titleTimer) clearInterval(titleTimer);
        titleTimer = setInterval(updateTitle, 20000);
      }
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
