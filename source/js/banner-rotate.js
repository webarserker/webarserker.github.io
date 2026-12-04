/* 文章地图页头图轮播：珠峰 ⇄ 乞力马扎罗，配两套文案 */
(function () {
  var header = document.getElementById('page-header');
  if (!header) return;

  // 只在文章地图页启用
  if (window.location.pathname.indexOf('/links') !== 0) return;

  var images = ['/img/cover-everest-clean.webp', '/img/cover-kilimanjaro.webp'];
  var caps = ['上山打靶，下班写码。', '热爱自然，敬畏每一座雪山。'];

  // 关掉主题自带背景图，改用渐变兜底 + 图层铺满
  header.style.backgroundImage = 'linear-gradient(160deg, #1b2433, #2b2b3a 60%, #3a2b33)';

  var layers = images.map(function (src, i) {
    var img = document.createElement('img');
    img.className = 'banner-layer' + (i === 0 ? ' on' : '');
    img.src = src;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    header.insertBefore(img, header.firstChild);
    return img;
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