/* 首页：文章区引导标头
 * 2026-12-10 改：原来的「文章列表」太像目录页，土。
 * 现在改成一条引导：小字 kicker + 主标题 + 一句“往下翻挑一篇”，
 * 箭头缓慢下探；滚动过标头后整块淡出，不占视口。
 */
document.addEventListener('DOMContentLoaded', function () {
  var list = document.getElementById('recent-posts');
  if (!list || document.getElementById('home-sec')) return;

  var items = list.querySelectorAll('.recent-post-item');
  var total = items.length;
  var m = window.location.pathname.match(/^\/page\/(\d+)\//);
  var pageNo = m ? parseInt(m[1], 10) : 1;
  var pageTotal = 0;
  var pager = document.querySelector('.pagination');
  if (pager) {
    Array.prototype.forEach.call(pager.querySelectorAll('a, span'), function (el) {
      var n = parseInt(String(el.textContent).replace(/\D/g, ''), 10);
      if (!isNaN(n) && n > pageTotal) pageTotal = n;
    });
  }

  var wrap = document.createElement('div');
  wrap.className = 'home-sec';
  wrap.id = 'home-sec';
  wrap.innerHTML =
    '<span class="home-sec-kicker">LOGS · 学习日记</span>' +
    '<h2 class="home-sec-title">最近的几篇</h2>' +
    '<p class="home-sec-hint"><i class="fas fa-chevron-down"></i><span class="home-sec-hint-text"></span></p>';

  var bits = [];
  if (total) bits.push('本页 ' + total + ' 篇');
  if (pageNo > 1 && pageTotal) bits.push('第 ' + pageNo + ' / ' + pageTotal + ' 页');
  bits.push('往下翻挑一篇 · 点标题进正文');
  wrap.querySelector('.home-sec-hint-text').textContent = bits.join(' · ');

  // 必须放进 #recent-posts 内部：父容器是 flex，插成同级会被挤成一列
  list.insertBefore(wrap, list.firstChild);

  // 首页头条：第一条放大成主推，跟归档页的平铺列表拉开距离
  var lead = list.querySelector('.recent-post-item');
  if (lead) {
    lead.classList.add('is-lead');
    var cover = lead.querySelector('.post_cover');
    if (cover && !cover.querySelector('.lead-badge')) {
      var badge = document.createElement('span');
      badge.className = 'lead-badge';
      badge.textContent = '最新';
      cover.appendChild(badge);
    }
  }

  // 导轨终点：给“继续往下 / 看全部”一个下落点
  var end = document.createElement('a');
  end.className = 'home-rail-end';
  end.href = '/archives/';
  end.innerHTML =
    '<span class="home-rail-end-dot"></span>' +
    '<span class="home-rail-end-label">看全部文章</span>' +
    '<span class="home-rail-end-arrow"><i class="fas fa-arrow-right"></i></span>';
  list.appendChild(end);

  // 分页：缺锚点的页码 / 前后页链接补 #content-inner，避免回首页刷新后停在页面最顶部
  var pagerBox = document.getElementById('pagination');
  if (pagerBox) {
    Array.prototype.forEach.call(pagerBox.querySelectorAll('a.page-number, a.extend'), function (a) {
      var href = a.getAttribute('href') || '';
      if (href && href.indexOf('#') === -1) a.setAttribute('href', href + '#content-inner');
    });

    // 从分页跳进来（URL 带 #content-inner）：落到文章列表顶部；
    // 懒加载图片撑开高度后再校正几次，避免两页内容高度不同带来的抖动
    if (location.hash === '#content-inner') {
      function settleList() {
        var target = document.getElementById('recent-posts') || document.getElementById('content-inner');
        if (!target) return;
        var top = target.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo(0, top);
      }
      window.addEventListener('load', settleList);
      setTimeout(settleList, 300);
      setTimeout(settleList, 700);
    }
  }


  // 滚过标头就淡出，别一直杵在那儿
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var r = wrap.getBoundingClientRect();
      wrap.classList.toggle('is-past', r.bottom < 0);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
});
