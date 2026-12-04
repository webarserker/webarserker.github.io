/* 文章地图页头图轮播：珠峰 ⇄ 乞力马扎罗，配两套文案 */
(function () {
  var header = document.getElementById('page-header');
  if (!header) return;

  // 只在文章地图页启用，第二张图由本脚本注入
  var path = window.location.pathname;
  if (path.indexOf('/links') !== 0) return;

  var layer = document.createElement('div');
  layer.className = 'banner-layer';
  layer.style.backgroundImage =
    "linear-gradient(rgba(12, 14, 22, 0.28), rgba(12, 14, 22, 0.28)), url('/img/cover-kilimanjaro.jpg')";
  header.insertBefore(layer, header.firstChild);

  var info = document.getElementById('page-site-info');
  var caps = ['上山打靶，下班写码。', '热爱自然，敬畏每一座雪山。'];
  var cap = document.createElement('p');
  cap.className = 'banner-caption';
  cap.textContent = caps[0];
  if (info) info.appendChild(cap);

  var index = 0;
  var switching = false;

  setInterval(function () {
    if (switching) return;
    switching = true;

    // 先淡出文案，再换图换字
    if (cap) cap.classList.add('fade-out');

    setTimeout(function () {
      index = index === 0 ? 1 : 0;
      header.classList.toggle('banner-alt', index === 1);
      if (cap) {
        cap.textContent = caps[index];
        cap.classList.remove('fade-out');
      }
      switching = false;
    }, 700);
  }, 7000);
})();