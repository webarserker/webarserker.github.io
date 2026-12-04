/* 全站头图轮播：珠峰 ⇄ 乞力马扎罗
 * 支持：自动轮播 / 圆点点击跳转 / 左右拖拽切换 / 押韵文案打字机 + 出处淡入
 */
(function () {
  var header = document.getElementById('page-header');
  if (!header) return;

  var holder = document.querySelector('#page-site-info, #site-info, #post-info');
  if (!holder) return;

  document.body.classList.add('site-banner');

  /* 文案池：押韵 + 出处（出处一律不权威，图个乐） */
  var LINES = [
    ['上山打靶，下班写码，周末进山当野马。', '我妈说的，她说了算'],
    ['代码千行，不如一口，热汤下肚万事休。', '楼下沙县老板，炒粉专家'],
    ['白天搬砖，夜里搬山，搬来搬去都是干。', '某健身教练（已失联）'],
    ['山高风大，路远脚滑，背包一卸就是侠。', '鲁迅：这句我真没写过'],
    ['打靶脱靶，写码出岔，唯有干饭从不差。', '家庭会议第 37 号决议'],
    ['键盘敲碎，bug 不退，人生还得接着怼。', 'B 站某 UP 主（已停更）'],
    ['早八起床，凌晨才睡，头发比我先撤退。', '《程序员健康白皮书》（未出版）'],
    ['山上没网，心里发慌，回头一看是天堂。', '徒步群第 8 位群友'],
    ['别人撸铁，我撸漏洞，撸到最后都是空。', '《不权威语录》第三卷'],
    ['雪线以上，信号全无，终于没人催进度。', '珠峰大本营驻场客服'],
    ['一杯咖啡，两行报错，三更半夜四点坐。', '大厂茶水间墙上贴的'],
    ['学安全难，学做人烦，学不会就先吃饭。', '我师父（至今没认我）'],
    ['跑得慢点，活得久点，终点又不会跑掉。', '马拉松补给站志愿者'],
    ['前端的命，后端的病，全栈的命是硬撑。', '掘金热评第一（已删）'],
    ['漏洞好挖，人心难猜，靶场里面最自在。', '白帽守则手抄本'],
    ['山不嫌我，我不嫌山，互相将就到明年。', '户外领队老张（在山里）'],
    ['存款百万，房租三千，快乐全靠会算钱。', '记账 App 年度总结'],
    ['妈问我忙，我说在忙，其实在跟分号打仗。', '通话记录 2026 年 12 月'],
    ['三十岁人，八年代码，一身本事一身疤。', '体检报告附言'],
    ['别人旅行，我出远门，方向全靠感觉撑。', '高德地图年度账单'],
    ['山顶唱歌，山下开会，嗓子哑了心不累。', '蓝牙音箱（电量 3%）'],
    ['教练说我，天赋异禀，就是不太听命令。', '健身房私教（已离职）'],
    ['写码要静，爬山要命，两样都要就认命。', '鲁迅：我没说过，别问了'],
    ['体重秤上，数字会跳，跳完还得自己笑。', '体重秤的忠告'],
    ['早睡早起，我天天说，说了八年还在说。', '我的备忘录（未执行）'],
    ['山看多了，人就淡了，老板的话也就轻了。', '山顶一块无名石头'],
    ['打靶要准，做人要稳，吃饭要快，睡觉要沉。', '食堂阿姨的人生哲学'],
    ['世界很大，预算很紧，家后山也是风景。', '某穷游博主（真穷）'],
    ['咖啡续命，代码续命，续到发薪日就行。', '咖啡机使用说明书'],
    ['上山看雪，下山看人，雪比人耐看三分。', '缆车售票员的观察']
  ];

  var AUTOPLAY = 7000;
  var cur = 0;
  var lineIdx = 0;
  var timer = null;
  var typeTimer = null;

  /* ---------- 文案结构 ---------- */
  var cap = document.createElement('p');
  cap.className = 'banner-caption';

  var main = document.createElement('span');
  main.className = 'cap-main';
  var ghost = document.createElement('span');
  ghost.className = 'cap-ghost';
  var live = document.createElement('span');
  live.className = 'cap-live';
  main.appendChild(ghost);
  main.appendChild(live);

  var src = document.createElement('span');
  src.className = 'cap-src';

  cap.appendChild(main);
  cap.appendChild(src);
  holder.appendChild(cap);

  function type(line) {
    clearInterval(typeTimer);
    src.classList.remove('show');
    src.textContent = '';

    var text = line[0];
    ghost.textContent = text;
    live.textContent = '';

    var speed = Math.max(42, Math.min(95, 1600 / Math.max(1, text.length)));
    var i = 0;

    typeTimer = setInterval(function () {
      i++;
      live.textContent = text.slice(0, i);
      if (i >= text.length) {
        clearInterval(typeTimer);
        src.textContent = '—— ' + line[1];
        src.classList.add('show');
      }
    }, speed);
  }

  /* ---------- 圆点 ---------- */
  var dots = document.createElement('div');
  dots.className = 'banner-dots';
  var dotEls = [0, 1].map(function (i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'banner-dot' + (i === 0 ? ' on' : '');
    b.setAttribute('aria-label', '切换到第 ' + (i + 1) + ' 张');
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      go(i);
    });
    dots.appendChild(b);
    return b;
  });
  holder.appendChild(dots);

  /* ---------- 切图 ---------- */
  function apply(advanceLine) {
    document.body.classList.toggle('slide-b', cur === 1);
    dotEls.forEach(function (d, i) { d.classList.toggle('on', i === cur); });

    if (advanceLine) {
      lineIdx = (lineIdx + 1) % LINES.length;
    }
    type(LINES[lineIdx]);
  }

  function restart() {
    clearInterval(timer);
    timer = setInterval(function () { go(cur + 1); }, AUTOPLAY);
  }

  function go(n) {
    cur = (n + 2) % 2;
    apply(true);
    restart();
  }

  /* ---------- 拖拽 ---------- */
  var startX = 0;
  var startY = 0;
  var dragging = false;
  var locked = false;

  function resetDrag() {
    document.body.style.setProperty('--drag', '0px');
    header.classList.remove('dragging');
  }

  header.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a, button')) return;
    dragging = true;
    locked = false;
    startX = e.clientX;
    startY = e.clientY;
    header.classList.add('dragging');
    if (header.setPointerCapture) {
      try { header.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });

  header.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (!locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragging = false;
        resetDrag();
        return;
      }
      locked = true;
    }
    var shift = Math.max(-80, Math.min(80, dx * 0.4));
    document.body.style.setProperty('--drag', shift + 'px');
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    var dx = (e.clientX || startX) - startX;
    resetDrag();
    if (Math.abs(dx) > 55) {
      if (dx < 0) go(cur + 1);
      else go(cur - 1);
    }
  }

  header.addEventListener('pointerup', endDrag);
  header.addEventListener('pointercancel', endDrag);
  header.addEventListener('pointerleave', function (e) {
    if (dragging) endDrag(e);
  });

  apply(false);
  restart();
})();