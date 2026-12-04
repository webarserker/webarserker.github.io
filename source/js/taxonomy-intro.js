/* 分类页 / 标签页：顶部引导区（数字自动随内容变化） */
(function () {
  var path = window.location.pathname;
  var isCat = path.indexOf('/categories') === 0;
  var isTag = path.indexOf('/tags') === 0;
  if (!isCat && !isTag) return;

  var box = document.querySelector(isCat ? '.category-lists' : '.tag-cloud-list');
  if (!box || document.querySelector('.tax-intro')) return;

  var links = box.querySelectorAll('a');
  var sum = 0;
  var counted = 0;

  // 分类页：只统计顶层分类的计数（子分类的数字已包含在父级里，避免重复）
  var topCounts = box.querySelectorAll('.category-list > li > .category-list-count');
  if (topCounts.length) {
    Array.prototype.forEach.call(topCounts, function (el) {
      var n = parseInt(String(el.textContent).replace(/\D/g, ''), 10);
      if (!isNaN(n)) { sum += n; counted++; }
    });
  } else {
    Array.prototype.forEach.call(links, function (a) {
      var badge = a.querySelector('.category-count, .category-list-count, .tag-count, sup');
      var n = badge ? parseInt(String(badge.textContent).replace(/\D/g, ''), 10) : NaN;
      if (!isNaN(n)) { sum += n; counted++; }
    });
  }

  var wrap = document.createElement('div');
  wrap.className = 'tax-intro';

  var stats = isCat
    ? (counted ? links.length + ' 个分类 · ' + sum + ' 篇文章' : links.length + ' 个分类')
    : (links.length + ' 个标签');

  var title = isCat ? '主题索引' : '标签切面';
  var desc = isCat
    ? '技术是主线，生活是支线。每篇文章按主题归入一处，想看哪一类，点进去就是全部。'
    : '分类决定一篇文章属于哪块版图，标签记录的是这一篇具体在讲什么。字号越大，说明这个话题写得越多。';
  var note = isCat
    ? '现在内容还不多，随着更新，这张地图会自己长起来。'
    : '标签是交叉索引，同一篇文章可以出现在多个标签下。';

  wrap.innerHTML =
    '<div class="tax-top"><span class="tax-title">' + title + '</span>' +
    '<span class="tax-stat">' + stats + '</span></div>' +
    '<p class="tax-desc">' + desc + '</p>' +
    '<p class="tax-note">' + note + '</p>';

  box.parentNode.insertBefore(wrap, box);
})();