/* 首页：文章列表上方加一条区块标头
 * 问题：从横幅往下滑，文章直接开始，没有任何提示“下面是可点的文章”。
 * 做法：在 #recent-posts 前面插一个标头：标题「文章列表」+ 篇数 + 「点标题看全文」。
 * 只在首页/分页首页生效（archive 用 #archive，文章页无 #recent-posts）。
 */
document.addEventListener('DOMContentLoaded', function () {
  var list = document.getElementById('recent-posts');
  if (!list) return;
  if (document.getElementById('home-sec')) return;

  var items = list.querySelectorAll('.recent-post-item');
  var total = items.length;
  // 分页时也给出“第 N 页”的信息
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

  var head = document.createElement('div');
  head.className = 'home-sec-head';

  var title = document.createElement('h2');
  title.className = 'home-sec-title';
  title.textContent = '文章列表';

  var line = document.createElement('span');
  line.className = 'home-sec-line';

  head.appendChild(title);
  head.appendChild(line);

  var hint = document.createElement('p');
  hint.className = 'home-sec-hint';
  var bits = [];
  if (total) bits.push('本页 ' + total + ' 篇');
  if (pageNo > 1 && pageTotal) bits.push('第 ' + pageNo + ' / ' + pageTotal + ' 页');
  bits.push('点标题看全文');
  hint.innerHTML = '<i class="fas fa-angle-double-down"></i> ' + bits.join(' · ');

  wrap.appendChild(head);
  wrap.appendChild(hint);

  // 必须放进 #recent-posts 里面：它的父容器是 flex 布局，
  // 插成同级会被当成一列，把文章列表挤到右边去。
  list.insertBefore(wrap, list.firstChild);
});
