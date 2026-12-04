/* 文章地图：平台卡片 + 悬停/点击展开的文章下拉列表 */
document.addEventListener('DOMContentLoaded', function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll('.stage-card'));

  cards.forEach(function (card) {
    var head = card.querySelector('.stage-head');
    if (!head) return;
    head.addEventListener('click', function (e) {
      e.stopPropagation();
      var isOpen = card.classList.contains('open');
      cards.forEach(function (c) { c.classList.remove('open'); });
      if (!isOpen) card.classList.add('open');
    });
  });

  document.addEventListener('click', function () {
    cards.forEach(function (c) { c.classList.remove('open'); });
  });
});