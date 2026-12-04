/* 文章地图页头图轮播：珠峰 ⇄ 乞力马扎罗
 * 支持：自动轮播 / 圆点点击跳转 / 左右拖拽切换 / 每次切换文案打字机效果
 */
(function () {
  if (window.location.pathname.indexOf('/links') !== 0) return;

  var header = document.getElementById('page-header');
  var info = document.getElementById('page-site-info');
  if (!header || !info) return;

  document.body.classList.add('links-banner');

  var slides = [
    { text: '上山打靶，下班写码。' },
    { text: '热爱自然，敬畏每一座雪山。' }
  ];

  var AUTOPLAY = 7000;
  var cur = 0;
  var timer = null;
  var typeTimer = null;

  /* ---------- 文案：打字机 ---------- */
  var cap = document.createElement('p');
  cap.className = 'banner-caption';
  var ghost = document.createElement('span');
  ghost.className = 'cap-ghost';
  var live = document.createElement('span');
  live.className = 'cap-live';
  cap.appendChild(ghost);
  cap.appendChild(live);
  info.appendChild(cap);

  function type(text) {
    clearInterval(typeTimer);
    ghost.textContent = text;   // 隐形占位，保证居中不跳动
    live.textContent = '';
    var i = 0;
    typeTimer = setInterval(function () {
      i++;
      live.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(typeTimer);
    }, 105);
  }

  /* ---------- 圆点 ---------- */
  var dots = document.createElement('div');
  dots.className = 'banner-dots';
  var dotEls = slides.map(function (s, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'banner-dot' + (i === 0 ? ' on' : '');
    b.setAttribute('aria-label', '切换到第 ' + (i + 1) + ' 张');
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      go(i);
    });
    dots.appendChild(b);
    return b;
  });
  info.appendChild(dots);

  /* ---------- 切图 ---------- */
  function apply() {
    document.body.classList.toggle('slide-b', cur === 1);
    dotEls.forEach(function (d, i) { d.classList.toggle('on', i === cur); });
    type(slides[cur].text);
  }

  function restart() {
    clearInterval(timer);
    timer = setInterval(function () { go(cur + 1); }, AUTOPLAY);
  }

  function go(n) {
    cur = (n + slides.length) % slides.length;
    apply();
    restart();
  }

  /* ---------- 拖拽 ---------- */
  var startX = 0, startY = 0, dragging = false, locked = false;

  function resetDrag() {
    document.body.style.setProperty('--drag', '0px');
    header.classList.remove('dragging');
  }

  header.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a, button')) return;
    dragging = true;
    locked = false;
    startX = e.clientX;
    startY = e.clientY;
    header.classList.add('dragging');
    if (header.setPointerCapture) {
      try { header.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });

  header.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (!locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      // 竖向滚动优先，交给页面
      if (Math.abs(dy) > Math.abs(dx)) {
        dragging = false;
        resetDrag();
        return;
      }
      locked = true;
    }
    var shift = Math.max(-80, Math.min(80, dx * 0.4));
    document.body.style.setProperty('--drag', shift + 'px');
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    var dx = (e.clientX || startX) - startX;
    resetDrag();
    if (Math.abs(dx) > 55) {
      if (dx < 0) go(cur + 1);
      else go(cur - 1);
    }
  }

  header.addEventListener('pointerup', endDrag);
  header.addEventListener('pointercancel', endDrag);
  header.addEventListener('pointerleave', function (e) {
    if (dragging) endDrag(e);
  });

  apply();
  restart();
})();