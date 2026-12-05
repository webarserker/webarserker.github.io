/* 累了看风景：站内灯箱 + 入场特效 + 放大/全屏/下载 */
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
    '<div class="sl-tools">' +
    '  <button class="sl-tool" data-act="zoom-out" aria-label="缩小">－</button>' +
    '  <button class="sl-tool" data-act="zoom-in" aria-label="放大">＋</button>' +
    '  <button class="sl-tool" data-act="fullscreen" aria-label="全屏">⛶</button>' +
    '  <button class="sl-tool" data-act="download" aria-label="下载图片">⬇</button>' +
    '</div>' +
    '<div class="sl-count"></div>';
  document.body.appendChild(box);

  var img = box.querySelector('.sl-stage img');
  var cap = box.querySelector('.sl-cap');
  var cnt = box.querySelector('.sl-count');
  var cur = 0;

  /* 入场动画结束后摘掉 anim 类，避免 fill 帧一直霸占 transform，影响后续缩放 */
  img.addEventListener('animationend', function () {
    img.classList.remove('anim');
  });

  /* 缩放 / 平移状态 */
  var scale = 1, tx = 0, ty = 0;

  function applyTransform() {
    img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
  }
  function resetZoom() {
    scale = 1; tx = 0; ty = 0;
    applyTransform();
    img.classList.remove('sl-drag');
  }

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
    resetZoom();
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
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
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

  /* ---------- 放大 / 缩小 ---------- */
  function clampScale(s) { return Math.max(1, Math.min(3, s)); }
  function zoomTo(s) {
    scale = clampScale(s);
    if (scale === 1) { tx = 0; ty = 0; }
    applyTransform();
  }

  box.querySelectorAll('.sl-tool').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var act = btn.getAttribute('data-act');
      if (act === 'zoom-in') zoomTo(scale + 0.6);
      else if (act === 'zoom-out') zoomTo(scale - 0.6);
      else if (act === 'fullscreen') toggleFullscreen();
      else if (act === 'download') downloadCurrent();
    });
  });

  /* 点击图片：1 倍 ↔ 2 倍切换 */
  img.addEventListener('click', function (e) {
    e.stopPropagation();
    if (suppressClick) { suppressClick = false; return; }
    zoomTo(scale > 1 ? 1 : 2);
  });

  /* 滚轮缩放（以画面中心为基准） */
  box.addEventListener('wheel', function (e) {
    if (!box.classList.contains('open')) return;
    e.preventDefault();
    zoomTo(scale + (e.deltaY < 0 ? 0.25 : -0.25));
  }, { passive: false });

  /* 放大后拖拽平移 */
  var panning = false, px = 0, py = 0;
  img.addEventListener('pointerdown', function (e) {
    if (scale <= 1) return;
    panning = true;
    px = e.clientX - tx; py = e.clientY - ty;
    img.classList.add('sl-drag');
    if (img.setPointerCapture) { try { img.setPointerCapture(e.pointerId); } catch (err) {} }
  });
  img.addEventListener('pointermove', function (e) {
    if (!panning) return;
    tx = e.clientX - px; ty = e.clientY - py;
    applyTransform();
  });
  function endPan() { panning = false; img.classList.remove('sl-drag'); }
  img.addEventListener('pointerup', endPan);
  img.addEventListener('pointercancel', endPan);

  /* ---------- 桌面鼠标左右拖拽切图（未放大时） ---------- */
  var drag = { on: false, moved: false, startX: 0, startY: 0, dx: 0 };
  var suppressClick = false;

  function isControlTarget(t) {
    return t.closest && t.closest('.sl-tool, .sl-btn, .sl-close, .sl-tools');
  }

  box.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse') return;      /* 触屏走下面的 touch 逻辑 */
    if (scale > 1 || isControlTarget(e.target)) return;
    drag.on = true; drag.moved = false; drag.dx = 0;
    drag.startX = e.clientX; drag.startY = e.clientY;
  });

  box.addEventListener('pointermove', function (e) {
    if (!drag.on || scale > 1) return;
    var dx = e.clientX - drag.startX;
    var dy = e.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) drag.moved = true;
    if (drag.moved) {
      drag.dx = dx;
      img.style.transform = 'translate(' + dx + 'px, 0) scale(1)';
    }
  });

  function endDrag(e) {
    if (!drag.on) return;
    drag.on = false;
    if (drag.moved) {
      suppressClick = true;   /* 拖拽过后吞掉随之触发的图片单击，避免误放大 */
      if (drag.dx < -50) paint(cur + 1);
      else if (drag.dx > 50) paint(cur - 1);
      else resetZoom();
    }
    drag.moved = false; drag.dx = 0;
  }
  box.addEventListener('pointerup', endDrag);
  box.addEventListener('pointercancel', endDrag);
  box.addEventListener('pointerleave', endDrag);

  /* ---------- 全屏 ---------- */
  function lockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(function () {});
      }
    } catch (err) {}
  }
  function unlockOrientation() {
    try {
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    } catch (err) {}
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      var req = box.requestFullscreen || box.webkitRequestFullscreen;
      if (req) {
        req.call(box);
        lockLandscape();
      }
    } else {
      document.exitFullscreen().catch(function () {});
      unlockOrientation();
    }
  }

  /* 进入/退出全屏时复位缩放，避免平移残留 */
  function onFsChange() {
    resetZoom();
    if (!document.fullscreenElement) unlockOrientation();
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  /* ---------- 下载 ---------- */
  function downloadCurrent() {
    var src = img.src;
    var name = src.split('/').pop() || 'scenery.webp';
    var doSave = function (href) {
      var a = document.createElement('a');
      a.href = href;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };
    fetch(src).then(function (r) { return r.blob(); }).then(function (blob) {
      doSave(URL.createObjectURL(blob));
    }).catch(function () {
      /* 取回流失败就直接在新标签打开，长按仍可保存 */
      doSave(src);
    });
  }

  /* ---------- 键盘 ---------- */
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

  /* 竖向滑动关闭：仅当垂直位移主导且超过阈值才关闭，避免横滑切图后误关 */
  var oy = 0, ox = 0;
  box.addEventListener('touchstart', function (e) {
    oy = e.touches[0].clientY; ox = e.touches[0].clientX;
  }, { passive: true });
  box.addEventListener('touchend', function (e) {
    var dy = e.changedTouches[0].clientY - oy;
    var dx = e.changedTouches[0].clientX - ox;
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
  }, { passive: true });
})();
