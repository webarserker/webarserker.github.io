/* 文章地图页头图轮播：珠峰 ⇄ 乞力马扎罗，配两套文案 */
(function () {
  var header = document.getElementById('page-header');
  if (!header) return;

  // 只在文章地图页启用
  if (window.location.pathname.indexOf('/links') !== 0) return;

  document.body.classList.add('links-banner');

  var caps = ['上山打靶，下班写码。', '热爱自然，敬畏每一座雪山。'];

  var info = document.getElementById('page-site-info');
  if (!info) return;

  var cap = document.createElement('p');
  cap.className = 'banner-caption';
  cap.textContent = caps[0];
  info.appendChild(cap);

  var idx = 0;
  var busy = false;

  // 与 CSS 中 14s 的背景轮播周期对齐
  setInterval(function () {
    if (busy) return;
    busy = true;

    cap.classList.add('fade-out');

    setTimeout(function () {
      idx = 1 - idx;
      cap.textContent = caps[idx];
      cap.classList.remove('fade-out');
      busy = false;
    }, 700);
  }, 7000);
})();