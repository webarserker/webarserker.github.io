/* 文章地图：平台卡片 + 点击展开的文章下拉列表
 * 2026-12-09 改：
 * 1) 列表限高 + 内部滚动，文章再多也不会把页面撑长；
 * 2) 展开后点页面空白处只负责“关掉列表”，不会误点到下面的卡片/链接跳走。
 */
document.addEventListener('DOMContentLoaded', function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll('.stage-card'));

  // 透明遮罩：展开时铺满视口，专门接住“点到别处”的那一下
  var backdrop = document.createElement('div');
  backdrop.className = 'stage-backdrop';
  document.body.appendChild(backdrop);

  function closeAll() {
    cards.forEach(function (c) { c.classList.remove('open'); });
    document.body.classList.remove('stage-open');
  }

  function openCard(card) {
    closeAll();
    card.classList.add('open');
    document.body.classList.add('stage-open');
  }

  cards.forEach(function (card) {
    var head = card.querySelector('.stage-head');
    if (!head) return;
    head.addEventListener('click', function (e) {
      e.stopPropagation();
      if (card.classList.contains('open')) {
        closeAll();
      } else {
        openCard(card);
      }
    });
    // 列表内部点击（真的想跳文章）不关闭，交给链接自己走
    var list = card.querySelector('.stage-list');
    if (list) list.addEventListener('click', function (e) { e.stopPropagation(); });
  });

  // 点遮罩 = 只关闭，绝不穿透到下面的链接
  backdrop.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    closeAll();
  });

  // Esc 关闭
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAll();
  });

  // 视口变化时收起，避免残留半开状态
  window.addEventListener('resize', closeAll);
});
