/* 文章地图：点卡片弹出文章弹层，长按直接进该平台的主页/专栏
 * 2026-12-10 重写：
 *  - 原来是 hover/点击在卡片下方展开一个绝对定位列表，会盖住下面的卡片；
 *  - 现在改成：点一下 → 底部弹层列出全部文章，点标题直接跳；
 *    长按 0.55 秒 → 弹出提示条，松开进入该平台主页（优先取「进入主页」链接）。
 */
(function () {
  var HOLD_MS = 550;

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

    var sheetTitle = modal.querySelector('.stage-sheet-title');
    var sheetList = modal.querySelector('.stage-sheet-list');
    var sheetFoot = modal.querySelector('.stage-sheet-foot');

    function closeModal() {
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

      modal.classList.add('is-open');
      document.body.classList.add('stage-modal-open');
      sheetList.scrollTop = 0;
    }

    modal.querySelector('.stage-modal-mask').addEventListener('click', closeModal);
    modal.querySelector('.stage-sheet-close').addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });

    /* ---------- 长按提示条 ---------- */
    var toast = document.createElement('div');
    toast.className = 'stage-hold-toast';
    toast.innerHTML = '<span class="stage-hold-bar"><span></span></span><span class="stage-hold-text"></span>';
    document.body.appendChild(toast);
    var toastText = toast.querySelector('.stage-hold-text');
    var toastBar = toast.querySelector('.stage-hold-bar > span');

    function showToast(text, full) {
      toastText.textContent = text;
      toast.classList.add('show');
      toast.classList.toggle('is-full', !!full);
      toastBar.style.animation = 'none';
      void toastBar.offsetWidth; // 重排一次，动画才从头播
      toastBar.style.animation = full ? 'none' : 'stageHoldFill ' + HOLD_MS + 'ms linear forwards';
      toastBar.style.width = full ? '100%' : '0';
    }

    function hideToast() {
      toast.classList.remove('show', 'is-full');
      toastBar.style.animation = 'none';
      toastBar.style.width = '0';
    }

    /* ---------- 每张卡片：点 = 弹层，长按 = 进主页 ---------- */
    function homeUrlOf(card) {
      var links = card.querySelectorAll('.stage-foot a');
      for (var i = 0; i < links.length; i++) {
        if (/主页/.test(links[i].textContent)) return links[i].getAttribute('href');
      }
      return links.length ? links[0].getAttribute('href') : '';
    }

    cards.forEach(function (card) {
      var timer = null;
      var held = false;
      var startX = 0;
      var startY = 0;
      var cancelled = false;

      function reset() {
        if (timer) { clearTimeout(timer); timer = null; }
        card.classList.remove('is-holding');
        hideToast();
      }

      card.addEventListener('contextmenu', function (e) { e.preventDefault(); });

      card.addEventListener('pointerdown', function (e) {
        if (e.button && e.button !== 0) return;
        // 卡片里的链接自己处理，不拦
        if (e.target.closest && e.target.closest('a')) return;

        held = false;
        cancelled = false;
        startX = e.clientX;
        startY = e.clientY;

        card.classList.add('is-holding');
        var nameEl = card.querySelector('.stage-name');
        var name = nameEl ? nameEl.textContent.trim() : '主页';
        showToast('继续按住，进入 ' + name, false);

        timer = setTimeout(function () {
          held = true;
          card.classList.add('is-hold-ready');
          if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) {} }
          showToast('松开，进入 ' + name + ' 主页', true);
        }, HOLD_MS);
      });

      card.addEventListener('pointermove', function (e) {
        if (!timer && !held) return;
        if (Math.abs(e.clientX - startX) > 12 || Math.abs(e.clientY - startY) > 12) {
          cancelled = true;
          card.classList.remove('is-hold-ready');
          reset();
        }
      });

      card.addEventListener('pointerup', function () {
        var wasHeld = held;
        card.classList.remove('is-hold-ready');
        reset();
        if (cancelled) return;
        if (wasHeld) {
          var url = homeUrlOf(card);
          if (url) window.open(url, '_blank', 'noopener');
          return;
        }
        openModal(card);
      });

      card.addEventListener('pointercancel', function () {
        cancelled = true;
        card.classList.remove('is-hold-ready');
        reset();
      });
    });
  });
})();
