/* 文章地图：点卡片弹出文章抽屉，长按后滑动确认进入平台主页
 * 2026-12-10 改：
 *  - 点一下 → 底部抽屉列出该平台全部文章，点标题直接跳；
 *  - 长按 0.8 秒 → 提示条变成“上滑进入 · 下滑取消”，再上滑 46px 才跳主页；
 *  - 抽屉任意位置都能拖：下滑＝橡皮筋变短、拖到约四分之一高度关闭；
 *    上滑＝拉长（内容跟着抻一下再弹回）；列表真能滚时优先让列表滚。
 */
(function () {
  var HOLD_MS = 800;
  var SWIPE_COMMIT = 46;   // 解锁后上下滑这么多像素，算确认 / 取消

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
    var openedAt = 0;   // 打开时间：拦住“开抽屉的那一下点击又落到遮罩上”导致秒关

    function offscreen() {
      return Math.max(window.innerHeight, sheet.offsetHeight + 80);
    }

    /* 关闭：把抽屉推到屏幕外再淡出，避免回原位那一帧残影 */
    function closeModal() {
      sheet.classList.remove('is-dragging', 'is-settling');
      sheet.style.setProperty('--drag', offscreen() + 'px');
      mask.style.opacity = '0';
      modal.classList.remove('is-open');
      document.body.classList.remove('stage-modal-open');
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

      // 先归零（此时还不可见），再加 is-open，让它从底部滑上来
      sheet.classList.remove('is-dragging', 'is-settling');
      sheet.style.setProperty('--drag', '0px');
      sheet.style.setProperty('--stretch', '1');
      mask.style.opacity = '';
      openedAt = Date.now();
      modal.classList.add('is-open');
      document.body.classList.add('stage-modal-open');
      sheetList.scrollTop = 0;
    }

    mask.addEventListener('click', function () {
      if (Date.now() - openedAt < 420) return;
      closeModal();
    });
    modal.querySelector('.stage-sheet-close').addEventListener('click', closeModal);

    /* 连点时第二下会落到抽屉里的文章链接上，表现为“双击直接跳博客” —— 开抽屉 480ms 内忽略列表点击 */
    sheetList.addEventListener('click', function (e) {
      if (Date.now() - openedAt < 480) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });

    /* ---------- 抽屉拖拽：下滑变短 / 上滑拉长 ---------- */
    var dragActive = false;
    var dragFrom = 0;
    var dragDy = 0;
    var lastY = 0;
    var lastT = 0;
    var velocity = 0;

    function listScrollable() {
      return sheetList.scrollHeight - sheetList.clientHeight > 4;
    }

    function paint(dy) {
      var h = sheet.offsetHeight || 520;
      if (dy >= 0) {
        // 下滑：整体跟着走，同时压扁一点
        sheet.style.setProperty('--drag', dy + 'px');
        sheet.style.setProperty('--stretch', (1 - Math.min(dy / (h * 4), 0.14)).toFixed(3));
        mask.style.opacity = String(Math.max(0.1, 1 - dy / (h * 1.6)));
      } else {
        // 上滑：拉长，最多抻 16%
        var up = Math.min(-dy, 200);
        // 只做纵向拉伸，底边不动，免得把页面页脚露出来
        sheet.style.setProperty('--drag', '0px');
        sheet.style.setProperty('--stretch', (1 + Math.min(up / 180, 1) * 0.26).toFixed(3));
      }
    }

    function beginDrag(y) {
      dragActive = true;
      dragFrom = y;
      dragDy = 0;
      lastY = y;
      lastT = Date.now();
      velocity = 0;
      sheet.classList.remove('is-settling');
      sheet.classList.add('is-dragging');
    }

    function moveDrag(y) {
      if (!dragActive) return;
      dragDy = y - dragFrom;
      paint(dragDy);
      var now = Date.now();
      if (now - lastT > 8) {
        velocity = (y - lastY) / (now - lastT);
        lastY = y;
        lastT = now;
      }
    }

    function endDrag() {
      if (!dragActive) return;
      dragActive = false;
      sheet.classList.remove('is-dragging');
      sheet.classList.add('is-settling');
      var h = sheet.offsetHeight || 520;
      var shouldClose = dragDy > Math.max(70, h * 0.22) || (dragDy > 34 && velocity > 0.55);
      if (shouldClose) {
        closeModal();
      } else {
        sheet.style.setProperty('--drag', '0px');
        sheet.style.setProperty('--stretch', '1');
        mask.style.opacity = '';
        setTimeout(function () { sheet.classList.remove('is-settling'); }, 340);
      }
    }

    /* 触屏：手指落在抽屉任意位置都能拖 */
    sheet.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { dragActive = false; return; }
      var inList = e.target.closest && e.target.closest('.stage-sheet-list');
      // 列表已经滚下去了，先让列表滚，别抢手势
      if (inList && sheetList.scrollTop > 1) { dragActive = false; return; }
      beginDrag(e.touches[0].clientY);
    }, { passive: true });

    sheet.addEventListener('touchmove', function (e) {
      if (!dragActive || e.touches.length !== 1) return;
      var y = e.touches[0].clientY;
      var dy = y - dragFrom;
      var inList = e.target.closest && e.target.closest('.stage-sheet-list');

      // 下滑：直接从任意位置接管，把抽屉往下推
      if (dy > 0 && !(inList && sheetList.scrollTop > 0)) {
        e.preventDefault();
        moveDrag(y);
        return;
      }
      // 上滑：列表还有内容没滚完，就交给列表
      if (dy < 0) {
        if (inList && listScrollable() && sheetList.scrollTop < sheetList.scrollHeight - sheetList.clientHeight - 2) {
          dragActive = false;
          return;
        }
        e.preventDefault();
        moveDrag(y);
      }
    }, { passive: false });

    sheet.addEventListener('touchend', endDrag);
    sheet.addEventListener('touchcancel', endDrag);

    /* 鼠标 / 触控笔 */
    sheet.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      if (e.button && e.button !== 0) return;
      beginDrag(e.clientY);
      try { sheet.setPointerCapture(e.pointerId); } catch (err) {}
    });

    sheet.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || !dragActive) return;
      moveDrag(e.clientY);
    });

    sheet.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'touch') return;
      endDrag();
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

    function showToast(text, mode, fillMs) {
      toastText.textContent = text;
      toast.classList.add('show');
      toast.classList.toggle('is-full', mode === 'armed');
      toast.classList.remove('is-up', 'is-down');
      toastBar.style.animation = 'none';
      void toastBar.offsetWidth; // 重排一次，动画才从头播
      if (mode === 'fill') {
        toastBar.style.animation = 'stageHoldFill ' + (fillMs || HOLD_MS) + 'ms linear forwards';
      } else {
        toastBar.style.width = '100%';
      }
    }

    var hintCache = '';

    /* 解锁后跟着手指实时换提示，上滑/下滑都有话 */
    function setHint(text) {
      if (text === hintCache) return;
      hintCache = text;
      toastText.textContent = text;
      toast.classList.add('show');
      toast.classList.add('is-full');
      toastBar.style.animation = 'none';
      toastBar.style.width = '100%';
    }

    function hideToast() {
      hintCache = '';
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
      var pendingToastTimer = null;
      var armed = false;
      var confirmed = false;
      var cancelled = false;
      var cancelHintShown = false;
      var startX = 0;
      var startY = 0;

      function clearTimers() {
        if (timer) { clearTimeout(timer); timer = null; }
        if (pendingToastTimer) { clearTimeout(pendingToastTimer); pendingToastTimer = null; }
      }

      function resetCard() {
        clearTimers();
        card.classList.remove('is-holding', 'is-hold-ready');
        hideToast();
      }

      function beginHold(x, y) {
        armed = false;
        confirmed = false;
        cancelled = false;
        cancelHintShown = false;
        startX = x;
        startY = y;
        card.classList.add('is-holding');

        // 提示条晚 220ms 出现：正在滚页面的人不会看到它一闪一闪
        var toastDelay = 260;
        pendingToastTimer = setTimeout(function () {
          if (cancelled || armed) return;
          showToast('按住不放，进入 ' + nameOf(card), 'fill', HOLD_MS - toastDelay);
        }, toastDelay);

        timer = setTimeout(function () {
          armed = true;
          card.classList.add('is-hold-ready');
          vibrate(14);
          showToast('上滑进入 ' + nameOf(card) + ' 主页 · 下滑取消', 'armed');
        }, HOLD_MS);
      }

      /* 返回 wait / move / commit / cancel / abort */
      function trackMove(x, y) {
        if (!armed) {
          if (cancelled) return 'abort';
          if (Math.abs(x - startX) > 14 || Math.abs(y - startY) > 14) {
            cancelled = true;
            resetCard();
            return 'abort';
          }
          return 'wait';
        }
        var up = startY - y;                 // 向上为正
        var name = nameOf(card);
        toast.classList.toggle('is-up', up > 10);
        toast.classList.toggle('is-down', up < -10);

        /* 上滑到位＝待确认，但没松手就还能反悔：退回来就撤销 */
        if (up >= SWIPE_COMMIT) {
          if (!confirmed) {
            confirmed = true;
            vibrate(8);
          }
          card.classList.add('is-hold-ready');
          toastBar.style.width = '100%';
          setHint('松开，进入 ' + name + ' 博客');
          return 'commit';
        }

        /* 下滑到位＝已取消，往回带也能恢复 */
        if (up <= -SWIPE_COMMIT) {
          if (!cancelled) {
            cancelled = true;
            cancelHintShown = true;
            vibrate(8);
          }
          card.classList.remove('is-hold-ready');
          toastBar.style.width = '100%';
          setHint('已取消，松开手指');
          return 'cancel';
        }

        /* 中间地带：两边都退回来（留 22px 回差，防止手抖来回跳） */
        if (confirmed && up < SWIPE_COMMIT - 22) {
          confirmed = false;
          card.classList.remove('is-hold-ready');
        }
        if (cancelled && up > -SWIPE_COMMIT + 22) {
          cancelled = false;
          cancelHintShown = false;
          toastBar.style.width = '100%';
        }

        if (up > 10) {
          setHint('↑ 继续上滑，松开进入 ' + name);
        } else if (up < -10) {
          setHint('↓ 继续下滑，松开取消');
        } else {
          setHint('上滑进入 ' + name + ' 主页 · 下滑取消');
        }
        return 'move';
      }

      function endHold() {
        var wasArmed = armed;
        var wasConfirmed = confirmed;
        var showCancel = cancelHintShown;
        var wasCancelled = cancelled;
        card.classList.remove('is-hold-ready');

        if (wasConfirmed) {
          var url = homeUrlOf(card);
          resetCard();
          if (url) window.open(url, '_blank', 'noopener');
          return;
        }

        clearTimers();
        cancelHintShown = false;
        card.classList.remove('is-holding');

        if (showCancel) {
          // “已取消”多停一会儿，别一闪就没；滚页面导致的作废不弹这个
          setHint('已取消');
          setTimeout(hideToast, 380);
          return;
        }
        if (wasCancelled) {
          hideToast();
          return;
        }
        hideToast();
        // 解锁后原样松手＝取消，不跳主页也不开抽屉
        if (wasArmed) return;
        openModal(card);
      }

      card.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      card.addEventListener('selectstart', function (e) { e.preventDefault(); });

      /* 鼠标 / 触控笔 */
      card.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;
        if (e.button && e.button !== 0) return;
        if (e.target.closest && e.target.closest('a')) return;
        beginHold(e.clientX, e.clientY);
        try { card.setPointerCapture(e.pointerId); } catch (err) {}
      });

      card.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        if (!timer && !armed) return;
        trackMove(e.clientX, e.clientY);
      });

      card.addEventListener('pointerup', function (e) {
        if (e.pointerType === 'touch') return;
        endHold();
      });

      card.addEventListener('pointercancel', function () {
        cancelled = true;
        resetCard();
      });

      /* 触屏：解锁之后自己接管手势，否则浏览器一滚动就把事件收走 */
      card.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        if (e.target.closest && e.target.closest('a')) return;
        beginHold(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });

      card.addEventListener('touchmove', function (e) {
        if (e.touches.length !== 1) return;
        var t = e.touches[0];
        var state = trackMove(t.clientX, t.clientY);
        if (armed && state !== 'abort') {
          e.preventDefault();   // 长按解锁后手势归我们，页面不要滚
        }
      }, { passive: false });

      card.addEventListener('touchend', endHold);
      card.addEventListener('touchcancel', function () {
        cancelled = true;
        resetCard();
      });
    });
  });
})();
