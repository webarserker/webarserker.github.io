/* 文章地图：点卡片弹出文章抽屉，长按后滑动确认进入平台主页
 * 2026-12-10 改：
 *  - 点一下 → 底部抽屉列出该平台全部文章，点标题直接跳；
 *  - 长按 0.8 秒 → 提示条变成“上滑进入 · 下滑取消”，再上滑 46px 才跳主页，
 *    下滑或直接松手都是取消，避免误触把页面跳走；
 *  - 抽屉支持下滑关闭：往下拖超过 88px 或甩一下即关，不够就弹回原位。
 */
(function () {
  var HOLD_MS = 800;
  var SWIPE_COMMIT = 46;   // 解锁后上下滑这么多像素，算确认 / 取消
  var DRAG_CLOSE = 88;     // 抽屉下拉多少像素就关

  function vibrate(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (err) {} }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.stage-card'));
    if (!cards.length) return;

    /* ---------- 弹层 ---------- */
    var modal = document.createElement('div');
    modal.className = 'stage-modal';
    modal.innerHTML =
      '<div class="stage-modal-mask"></div>' +
      '<div class="stage-sheet" role="dialog" aria-modal="true">' +
        '<div class="stage-sheet-grip"></div>' +
        '<div class="stage-sheet-head">' +
          '<span class="stage-sheet-title"></span>' +
          '<button class="stage-sheet-close" type="button" aria-label="关闭"><i class="fas fa-times"></i></button>' +
        '</div>' +
        '<ul class="stage-sheet-list"></ul>' +
        '<div class="stage-sheet-foot"></div>' +
      '</div>';
    document.body.appendChild(modal);

    var sheet = modal.querySelector('.stage-sheet');
    var mask = modal.querySelector('.stage-modal-mask');
    var sheetTitle = modal.querySelector('.stage-sheet-title');
    var sheetList = modal.querySelector('.stage-sheet-list');
    var sheetFoot = modal.querySelector('.stage-sheet-foot');

    function closeModal() {
      modal.classList.remove('is-open');
      document.body.classList.remove('stage-modal-open');
      sheet.classList.remove('is-dragging');
      sheet.style.setProperty('--drag', '0px');
      mask.style.opacity = '';
    }

    function openModal(card) {
      var name = card.querySelector('.stage-name');
      var list = card.querySelector('.stage-list');
      var foot = card.querySelector('.stage-foot');

      sheetTitle.textContent = name ? name.textContent.trim() : '';
      sheetList.innerHTML = '';
      if (list) {
        Array.prototype.forEach.call(list.children, function (li) {
          sheetList.appendChild(li.cloneNode(true));
        });
      }
      sheetFoot.innerHTML = '';
      if (foot) sheetFoot.appendChild(foot.cloneNode(true));

      sheet.style.setProperty('--drag', '0px');
      mask.style.opacity = '';
      modal.classList.add('is-open');
      document.body.classList.add('stage-modal-open');
      sheetList.scrollTop = 0;
    }

    mask.addEventListener('click', closeModal);
    modal.querySelector('.stage-sheet-close').addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });

    /* ---------- 抽屉下滑关闭 ---------- */
    var dragActive = false;
    var dragFrom = 0;
    var dragDy = 0;
    var lastY = 0;
    var lastT = 0;
    var velocity = 0;

    sheet.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      // 列表已经滚下去了，就先让它滚回顶部
      if (e.target.closest && e.target.closest('.stage-sheet-list') && sheetList.scrollTop > 1) return;
      dragActive = true;
      dragFrom = e.clientY;
      dragDy = 0;
      lastY = e.clientY;
      lastT = Date.now();
      velocity = 0;
      sheet.classList.add('is-dragging');
      try { sheet.setPointerCapture(e.pointerId); } catch (err) {}
    });

    sheet.addEventListener('pointermove', function (e) {
      if (!dragActive) return;
      var dy = e.clientY - dragFrom;
      if (dy < 0) dy *= 0.2;           // 往上拖给点阻力，别拖飞
      dragDy = Math.max(dy, -36);
      sheet.style.setProperty('--drag', dragDy + 'px');
      if (dragDy > 0) {
        mask.style.opacity = String(Math.max(0.15, 1 - dragDy / 320));
      } else {
        mask.style.opacity = '';
      }

      var now = Date.now();
      if (now - lastT > 8) {
        velocity = (e.clientY - lastY) / (now - lastT);
        lastY = e.clientY;
        lastT = now;
      }
    });

    function endDrag() {
      if (!dragActive) return;
      dragActive = false;
      sheet.classList.remove('is-dragging');
      var shouldClose = dragDy > DRAG_CLOSE || (dragDy > 26 && velocity > 0.55);
      if (shouldClose) {
        sheet.style.setProperty('--drag', Math.max(window.innerHeight, dragDy) + 'px');
        mask.style.opacity = '0';
        setTimeout(closeModal, 220);
      } else {
        sheet.style.setProperty('--drag', '0px');
        mask.style.opacity = '';
      }
    }

    sheet.addEventListener('pointerup', endDrag);
    sheet.addEventListener('pointercancel', endDrag);
    sheet.addEventListener('pointerleave', function (e) {
      if (dragActive && e.buttons === 0) endDrag();
    });

    /* ---------- 长按提示条 ---------- */
    var toast = document.createElement('div');
    toast.className = 'stage-hold-toast';
    toast.innerHTML =
      '<span class="stage-hold-bar"><span></span></span>' +
      '<span class="stage-hold-text"></span>';
    document.body.appendChild(toast);
    var toastText = toast.querySelector('.stage-hold-text');
    var toastBar = toast.querySelector('.stage-hold-bar > span');

    function showToast(text, mode) {
      toastText.textContent = text;
      toast.classList.add('show');
      toast.classList.toggle('is-full', mode === 'armed');
      toast.classList.remove('is-up', 'is-down');
      toastBar.style.animation = 'none';
      void toastBar.offsetWidth; // 重排一次，动画才从头播
      if (mode === 'fill') {
        toastBar.style.animation = 'stageHoldFill ' + HOLD_MS + 'ms linear forwards';
      } else {
        toastBar.style.width = '100%';
      }
    }

    function hideToast() {
      toast.classList.remove('show', 'is-full', 'is-up', 'is-down');
      toastBar.style.animation = 'none';
      toastBar.style.width = '0';
    }

    /* ---------- 每张卡片：点 = 抽屉，长按 + 上滑 = 进主页 ---------- */
    function homeUrlOf(card) {
      var links = card.querySelectorAll('.stage-foot a');
      for (var i = 0; i < links.length; i++) {
        if (/主页/.test(links[i].textContent)) return links[i].getAttribute('href');
      }
      return links.length ? links[0].getAttribute('href') : '';
    }

    function nameOf(card) {
      var el = card.querySelector('.stage-name');
      return el ? el.textContent.trim() : '主页';
    }

    cards.forEach(function (card) {
      var timer = null;
      var armed = false;
      var confirmed = false;
      var cancelled = false;
      var cancelledShown = false;
      var startX = 0;
      var startY = 0;

      function resetCard() {
        if (timer) { clearTimeout(timer); timer = null; }
        card.classList.remove('is-holding', 'is-hold-ready');
        hideToast();
      }

      card.addEventListener('contextmenu', function (e) { e.preventDefault(); });

      card.addEventListener('pointerdown', function (e) {
        if (e.button && e.button !== 0) return;
        // 卡片里的链接自己处理，不拦
        if (e.target.closest && e.target.closest('a')) return;

        armed = false;
        confirmed = false;
        cancelled = false;
        cancelledShown = false;
        startX = e.clientX;
        startY = e.clientY;

        card.classList.add('is-holding');
        showToast('按住不放，进入 ' + nameOf(card), 'fill');

        timer = setTimeout(function () {
          armed = true;
          card.classList.add('is-hold-ready');
          vibrate(14);
          showToast('上滑进入 ' + nameOf(card) + ' 主页 · 下滑取消', 'armed');
        }, HOLD_MS);

        try { card.setPointerCapture(e.pointerId); } catch (err) {}
      });

      card.addEventListener('pointermove', function (e) {
        if (!armed) {
          if (!timer) return;
          // 还没解锁就滑走，算放弃
          if (Math.abs(e.clientX - startX) > 14 || Math.abs(e.clientY - startY) > 14) {
            cancelled = true;
            resetCard();
          }
          return;
        }
        if (confirmed || cancelled) return;

        var up = startY - e.clientY;         // 向上为正
        toast.classList.toggle('is-up', up > 14);
        toast.classList.toggle('is-down', up < -14);

        if (up >= SWIPE_COMMIT) {
          confirmed = true;
          card.classList.remove('is-hold-ready');
          var url = homeUrlOf(card);
          if (url) window.open(url, '_blank', 'noopener');
          vibrate(10);
          hideToast();
          return;
        }
        if (up <= -SWIPE_COMMIT) {
          cancelled = true;
          cancelledShown = true;
          card.classList.remove('is-hold-ready');
          showToast('已取消', 'fill');
          toastBar.style.width = '0';
          setTimeout(hideToast, 420);
        }
      });

      card.addEventListener('pointerup', function () {
        var wasArmed = armed;
        var keepCancelHint = cancelledShown;
        card.classList.remove('is-hold-ready');
        var settled = confirmed || cancelled;
        if (keepCancelHint) {
          // “已取消”多停一会儿，别一闪就没了
          cancelledShown = false;
          card.classList.remove('is-holding');
          if (timer) { clearTimeout(timer); timer = null; }
          setTimeout(hideToast, 420);
          return;
        }
        resetCard();
        if (settled) return;
        // 解锁后只是松手＝取消：不跳主页，也不开抽屉
        if (wasArmed) return;
        openModal(card);
      });

      card.addEventListener('pointercancel', function () {
        cancelled = true;
        resetCard();
      });
    });
  });
})();
