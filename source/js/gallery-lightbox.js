/* 累了看风景：站内灯箱 + 入场特效 + 清晰字体 */
(function () {
  'use strict';
  if (!/\/gallery\//.test(location.pathname)) return;

  document.body.classList.add('gallery-page');

  var items = [].slice.call(document.querySelectorAll('.scene-item'));
  items.forEach(function (a, i) { a.style.setProperty('--i', i % 8); });

  /* 入场：滚到才浮现 */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (a) { io.observe(a); });
  } else {
    items.forEach(function (a) { a.classList.add('in'); });
  }

  /* 兜底：万一观察器没触发，别让图一直隐身 */
  setTimeout(function () {
    items.forEach(function (a) { a.classList.add('in'); });
  }, 2600);

  /* 站内灯箱 */
  var box = document.createElement('div');
  box.id = 'scene-lightbox';
  box.innerHTML =
    '<button class="sl-close" aria-label="关闭">×</button>' +
    '<button class="sl-btn sl-prev" aria-label="上一张">‹</button>' +
    '<div class="sl-stage"><img alt=""><p class="sl-cap"></p></div>' +
    '<button class="sl-btn sl-next" aria-label="下一张">›</button>' +
    '<div class="sl-count"></div>';
  document.body.appendChild(box);

  var img = box.querySelector('.sl-stage img');
  var cap = box.querySelector('.sl-cap');
  var cnt = box.querySelector('.sl-count');
  var cur = 0;

  function paint(i) {
    cur = (i + items.length) % items.length;
    var a = items[cur];
    var src = a.getAttribute('href');
    img.classList.remove('anim');
    void img.offsetWidth;
    img.classList.add('anim');
    img.src = src;
    img.alt = (a.querySelector('img') || {}).alt || '';
    cap.textContent = a.getAttribute('data-cap') || '';
    cnt.textContent = (cur + 1) + ' / ' + items.length;
    /* 预取相邻 */
    [1, -1].forEach(function (d) {
      var n = new Image();
      n.src = items[(cur + d + items.length) % items.length].getAttribute('href');
    });
  }

  function open(i) {
    paint(i);
    box.classList.add('open');
    document.documentElement.style.overflow = 'hidden';
  }
  function close() {
    box.classList.remove('open');
    document.documentElement.style.overflow = '';
  }

  items.forEach(function (a, i) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      open(i);
    });
  });

  box.querySelector('.sl-close').addEventListener('click', close);
  box.querySelector('.sl-prev').addEventListener('click', function () { paint(cur - 1); });
  box.querySelector('.sl-next').addEventListener('click', function () { paint(cur + 1); });
  box.addEventListener('click', function (e) {
    if (e.target === box) close();
  });
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') paint(cur - 1);
    if (e.key === 'ArrowRight') paint(cur + 1);
  });

  /* 手机滑动 */
  var sx = 0, sy = 0, moved = false;
  box.addEventListener('touchstart', function (e) {
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false;
  }, { passive: true });
  box.addEventListener('touchmove', function (e) {
    var dx = e.touches[0].clientX - sx;
    var dy = e.touches[0].clientY - sy;
    if (!moved && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) {
      moved = true;
      paint(cur + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  /* 竖向滑动关闭 */
  var oy = 0;
  box.addEventListener('touchstart', function (e) { oy = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (e.changedTouches[0].clientY - oy > 90) close();
  }, { passive: true });
})();