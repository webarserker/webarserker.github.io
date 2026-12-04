/* 文章地图页头图轮播：珠峰 ⇄ 乞力马扎罗，配两套文案 */
(function () {
  var header = document.getElementById('page-header');
  if (!header) return;

  // 只在文章地图页启用
  if (window.location.pathname.indexOf('/links') !== 0) return;

  var images = ['/img/cover-everest-clean.jpg', '/img/cover-kilimanjaro.jpg'];
  var caps = ['上山打靶，下班写码。', '热爱自然，敬畏每一座雪山。'];

  // 关掉主题自带背景图，改用图层自己铺满，避免露出底色
  header.style.backgroundImage = 'none';
  header.style.backgroundColor = '#161821';

  var layers = images.map(function (src, i) {
    var d = document.createElement('div');
    d.className = 'banner-layer' + (i === 0 ? ' on' : '');
    d.style.backgroundImage =
      "linear-gradient(rgba(12, 14, 22, 0.28), rgba(12, 14, 22, 0.28)), url('" + src + "')";
    header.insertBefore(d, header.firstChild);
    return d;
  });

  var info = document.getElementById('page-site-info');
  var cap = document.createElement('p');
  cap.className = 'banner-caption';
  cap.textContent = caps[0];
  if (info) info.appendChild(cap);

  var idx = 0;
  var busy = false;

  setInterval(function () {
    if (busy) return;
    busy = true;

    if (cap) cap.classList.add('fade-out');

    setTimeout(function () {
      idx = 1 - idx;
      layers.forEach(function (l, i) {
        l.classList.toggle('on', i === idx);
      });
      if (cap) {
        cap.textContent = caps[idx];
        cap.classList.remove('fade-out');
      }
      busy = false;
    }, 700);
  }, 7000);
})();