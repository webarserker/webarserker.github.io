/* 全站头图轮播：多张艺术风光双缓冲切换
 * 支持：自动轮播 / 圆点跳转 / 左右拖拽 / 押韵文案打字机 + 出处淡入
 * 文案与图片进度写入 localStorage，切页面接着来，不从头开始
 */
(function () {
  var header = document.getElementById('page-header');
  if (!header) return;

  var holder = document.querySelector('#page-site-info, #site-info, #post-info');
  if (!holder) return;

  var isPost = (holder.id === 'post-info');

  if (document.body.classList.contains('site-banner')) return;
  document.body.classList.add('site-banner');

  /* 轮播图：二十四张中国风光，写实摄影 */
  var IMGS = [
    '/img/china-everest.webp',
    '/img/china-yading.webp',
    '/img/china-zhangjiajie.webp',
    '/img/china-lijiang.webp',
    '/img/china-huangshan.webp',
    '/img/china-chaka.webp',
    '/img/china-greatwall.webp',
    '/img/china-grassland.webp',
    '/img/china-kanas.webp',
    '/img/china-jiuzhaigou.webp',
    '/img/china-yulong.webp',
    '/img/china-dunhuang.webp',
    '/img/china-namtso.webp',
    '/img/china-huangguoshu.webp',
    '/img/china-xiapu.webp',
    '/img/china-fenghuang.webp',
    '/img/china-qinghaihu.webp',
    '/img/china-huashan.webp',
    '/img/china-tianchi.webp',
    '/img/china-alxa.webp',
    '/img/china-zhangye.webp',
    '/img/china-wuyuan.webp',
    '/img/china-sanya.webp',
    '/img/china-yamzho.webp'
  ];
  var N = IMGS.length;

  /* 文案池：[标题, 副句, 出处]  标题跟着一起换，通篇押韵，出处一律不权威 */
  var LINES = [
    ['上山打靶，下班写码', '周末进山当野马，周一提包当牛马', '我妈说的，她说了算'],
    ['键盘一响，黄金万两', '代码千行不如一口，热汤下肚万事休', '楼下沙县老板，炒粉专家'],
    ['白天搬砖，夜里搬山', '搬来搬去都是干，搬完还得接着搬', '某健身教练，年卡还剩三年'],
    ['山高风大，路远脚滑', '背包一卸就是侠，脚一沾床就是渣', '鲁迅：这句我真没写过'],
    ['打靶脱靶，写码出岔', '干饭从不差，一顿能顶三顿夸', '家庭会议第 37 号决议'],
    ['键盘敲碎，bug 不退', '人生还得接着怼，怼完再睡', 'B 站某 UP 主，粉丝比 bug 少'],
    ['早八起床，凌晨才睡', '头发比我先撤退，我先给它敬个礼', '《程序员健康白皮书》（未出版）'],
    ['山上没网，心里发慌', '回头一看是天堂，信号一格也无妨', '徒步群第 8 位群友'],
    ['别人撸铁，我撸漏洞', '撸到最后都是空，空得还挺光荣', '《不权威语录》第三卷'],
    ['雪线以上，信号全无', '终于没人催进度，进度自己会走路', '珠峰大本营驻场客服'],
    ['一杯咖啡，两行报错', '三更半夜四点坐，坐到天亮也不撤', '大厂茶水间墙上贴的'],
    ['学安全难，学做人烦', '学不会就先吃饭，吃饱再战', '我师父（至今没认我）'],
    ['跑得慢点，活得久点', '终点又不会跑掉，急啥', '马拉松补给站志愿者'],
    ['前端的命，后端的病', '全栈的命是硬撑，撑到上线就封神', '掘金热评区，第 1 楼'],
    ['漏洞好挖，人心难猜', '靶场里面最自在，打不中还再来', '白帽守则手抄本'],
    ['山不嫌我，我不嫌山', '互相将就到明年，明年再说', '户外领队老张（在山里）'],
    ['存款百万，房租三千', '快乐全靠会算钱，算完还能笑半天', '记账 App 年度总结'],
    ['妈问我忙，我说在忙', '其实在跟分号打仗，打了一下午', '通话记录 2026 年 12 月'],
    ['三十岁人，八年代码', '一身本事一身疤，疤还挺好看', '体检报告附言'],
    ['别人旅行，我出远门', '方向全靠感觉撑，撑到哪算哪', '高德地图年度账单'],
    ['山顶唱歌，山下开会', '嗓子哑了心不累，会开完了山还在', '蓝牙音箱（电量 3%）'],
    ['教练说我，天赋异禀', '就是不太听命令，听了也不照做', '健身房私教，续课顾问'],
    ['写码要静，爬山要命', '两样都要就认命，认了还挺开心', '鲁迅：我没说过，别问了'],
    ['体重秤上，数字会跳', '跳完还得自己笑，笑完再上秤', '体重秤的忠告'],
    ['早睡早起，我天天说', '说了八年还在说，说明还有效', '我的备忘录（未执行）'],
    ['山看多了，人就淡了', '老板的话也就轻了，轻得像风', '山顶一块无名石头'],
    ['打靶要准，做人要稳', '吃饭要快，睡觉要沉', '食堂阿姨的人生哲学'],
    ['世界很大，预算很紧', '家后山也是风景，还是免费的', '某穷游博主（真穷）'],
    ['咖啡续命，代码续命', '续到发薪日就行，发完再续', '咖啡机使用说明书'],
    ['上山看雪，下山看人', '雪比人耐看三分，人多看两眼就烦', '缆车售票员的观察'],
    ['说走就走，说回就回', '钱包说不行，我说行', '某次说走就走的旅行'],
    ['山顶一站，烦恼减半', '剩下一半留给房贷，公平', '山风有限责任公司'],
    ['背包一背，身价翻倍', '翻的是重量，不是存款', '快递站那台电子秤'],
    ['我在山里，信号在外', '谁找我谁着急，我着啥急', '未接来电 17 个'],
    ['一顿三碗，一天三万步', '热量进来热量走，谁也不欠谁', '手机计步器，天天夸我'],
    ['星空很大，简历很薄', '星星不管我学历，我也不管它', '天文 App 推送'],
    ['上山修行，下山打工', '修行两天，打工一年', '老板的排班表'],
    ['学漏洞，也学做人', '漏洞能补，人得慢慢来', 'DVWA 靶场说明书'],
    ['把山爬完，把人看穿', '看穿了还得吃饭，饭得自己做', '厨房油烟机'],
    ['爬山爬山，累在半山', '风景总在喘不上气的地方', '一位不愿透露姓名的队友']
  ];

  var AUTOPLAY = 7000;
  var KEY_LINE = 'banner_line_v1';
  var KEY_SLIDE = 'banner_slide_v1';
  var KEY_PROG = 'banner_prog_v1';

  function readInt(key, max) {
    try {
      var v = parseInt(localStorage.getItem(key), 10);
      if (!isNaN(v) && v >= 0 && v < max) return v;
    } catch (e) {}
    return 0;
  }

  function write(key, val) {
    try { localStorage.setItem(key, String(val)); } catch (e) {}
  }

  var lineIdx = readInt(KEY_LINE, LINES.length);
  var visible = readInt(KEY_SLIDE, N);
  var frontIsA = true;
  var timer = null;
  var typeTimer = null;

  /* 首帧：当前可视层用上次的图，另一层预置下一张 */
  document.body.style.setProperty('--img-a', 'url("' + IMGS[visible] + '")');
  document.body.style.setProperty('--img-b', 'url("' + IMGS[(visible + 1) % N] + '")');

  /* 预加载 */
  var loaded = {};
  function preload(i) {
    var src = IMGS[((i % N) + N) % N];
    if (loaded[src]) return;
    loaded[src] = true;
    var im = new Image();
    im.src = src;
  }
  preload(visible);
  preload(visible + 1);
  preload(visible + 2);

  /* ---------- 文案 ---------- */
  /* 大标题也跟着文案换（文章页保留原标题，免得看文章不知道在看哪篇） */
  var titleEl = document.querySelector('#page-header #site-title, #page-header #page-site-info h1, #page-header h1');
  if (titleEl && (titleEl.classList.contains('post-title') || titleEl.closest('#post-info'))) {
    titleEl = null;
  }

  function setTitle(text, animate) {
    if (!titleEl || titleEl.textContent.trim() === text) return;
    titleEl.classList.remove('title-swap');
    titleEl.textContent = text;
    if (animate === false) return;
    void titleEl.offsetWidth;
    titleEl.classList.add('title-swap');
  }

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
  /* 文章页已有真标题和元信息，不再塞轮播副句，免得叠字 */
  if (!isPost) holder.appendChild(cap);

  /* ---------- 首页头图：常驻社交图标行（宽屏首屏也能看到，不依赖侧边栏布局） ---------- */
  if (!isPost) {
    var SOCIAL = [
      { cls: 'gh', icon: 'fab fa-github', href: 'https://github.com/webarserker', name: 'GitHub' },
      { cls: 'csdn', icon: 'fas fa-code', href: 'https://blog.csdn.net/webimmortal', name: 'CSDN' },
      { cls: 'juejin', icon: 'fas fa-compass', href: 'https://juejin.cn/user/3937768156177163', name: '掘金' },
      { cls: 'cnblogs', icon: 'fas fa-blog', href: 'https://www.cnblogs.com/webarserker', name: '博客园' }
    ];
    var socBar = document.createElement('div');
    socBar.className = 'banner-social';
    socBar.innerHTML = SOCIAL.map(function (s) {
      return '<a class="bs-chip ' + s.cls + '" href="' + s.href + '" target="_blank" rel="noopener" title="' + s.name + '">' +
        '<span class="bs-icon"><i class="' + s.icon + '"></i></span>' +
        '<span class="bs-name">' + s.name + '</span></a>';
    }).join('');
    holder.appendChild(socBar);
  }

  var typedChars = 0;

  /* 导航栏站名：直接取当前大标题的前半句，天然同步 */
  var nameEl = document.querySelector('#nav .site-name, #blog-info .site-name');

  function setName(i, animate) {
    if (!nameEl) return;
    var t = isPost ? '上山打靶' : (LINES[i % LINES.length][0].split(/[，,]/)[0] || '上山打靶');
    if (nameEl.textContent.trim() === t) return;
    nameEl.classList.remove('name-swap');
    nameEl.textContent = t;
    if (animate === false) return;
    void nameEl.offsetWidth;
    nameEl.classList.add('name-swap');
  }

  /* 记录打字进度，切页面后接着打，而不是从头再来 */
  function saveProg(p) {
    try {
      localStorage.setItem(KEY_PROG, JSON.stringify({ p: p, i: lineIdx, t: Date.now() }));
    } catch (e) {}
  }

  function readProg() {
    try {
      var raw = localStorage.getItem(KEY_PROG);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (o && typeof o.p === 'number' && o.i === lineIdx) return o;
    } catch (e) {}
    return null;
  }

  function type(line, resume) {
    if (isPost || !cap.parentNode) return;
    clearInterval(typeTimer);
    src.classList.remove('show');
    src.textContent = '';

    var text = line[1];
    ghost.textContent = text;
    live.textContent = '';

    var speed = Math.max(40, Math.min(90, 1500 / Math.max(1, text.length)));
    var i = 0;

    if (resume) {
      var st = readProg();
      if (st && st.p > 0) {
        var elapsed = Math.max(0, Date.now() - st.t);
        i = Math.min(text.length, Math.round(st.p + elapsed / speed));
      }
    }

    /* 上次已经打完了：直接给出完整句子和出处，不再重放动画 */
    if (i >= text.length) {
      live.textContent = text;
      typedChars = text.length;
      src.textContent = '—— ' + line[2];
      src.classList.add('show');
      return;
    }

    live.textContent = text.slice(0, i);
    typedChars = i;

    typeTimer = setInterval(function () {
      i++;
      live.textContent = text.slice(0, i);
      typedChars = i;
      if (i % 5 === 0) saveProg(i);
      if (i >= text.length) {
        clearInterval(typeTimer);
        src.textContent = '—— ' + line[2];
        src.classList.add('show');
        saveProg(text.length);
      }
    }, speed);
  }

  window.addEventListener('pagehide', function () {
    saveProg(typedChars);
  });

  /* ---------- 环形进度（套在头像外圈） ---------- */
  var RING_R = 20;
  var RING_CIRC = 2 * Math.PI * RING_R;
  var ringWrap = null;
  var ringArc = null;
  var slideStart = Date.now();
  var ringRaf = null;

  function resetRing() {
    slideStart = Date.now();
  }

  if (!isPost) {
    var avatar = document.querySelector('#blog-info img.site-icon, .nav-site-title img');

    ringWrap = document.createElement('span');
    ringWrap.className = 'avatar-ring';
    ringWrap.innerHTML =
      '<svg viewBox="0 0 48 48" aria-hidden="true">' +
      '<defs><linearGradient id="avatarRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#8fd8f0"></stop>' +
      '<stop offset="55%" stop-color="#c3b8f5"></stop>' +
      '<stop offset="100%" stop-color="#f6b8d6"></stop>' +
      '</linearGradient></defs>' +
      '<circle class="bp-track" cx="24" cy="24" r="' + RING_R + '"></circle>' +
      '<circle class="bp-arc" cx="24" cy="24" r="' + RING_R + '"></circle>' +
      '</svg>';

    if (avatar) {
      var holder = document.createElement('span');
      holder.className = 'avatar-ring-wrap';
      avatar.parentNode.insertBefore(holder, avatar);
      holder.appendChild(avatar);
      holder.appendChild(ringWrap);
    } else {
      header.appendChild(ringWrap);
    }
    ringArc = ringWrap.querySelector('.bp-arc');
    ringArc.style.strokeDasharray = RING_CIRC;
    ringArc.style.strokeDashoffset = RING_CIRC;

    (function tick() {
      var p = (Date.now() - slideStart) / AUTOPLAY;
      if (p > 1) p = 1;
      if (ringArc) ringArc.style.strokeDashoffset = RING_CIRC * (1 - p);
      ringRaf = requestAnimationFrame(tick);
    })();
  }

  /* ---------- 首页底部下滑呼吸指引（仅首页，文章页不出） ---------- */
  if (!isPost) {
    var hint = document.createElement('div');
    hint.className = 'scroll-hint';
    hint.setAttribute('role', 'button');
    hint.setAttribute('aria-label', '向下滚动');
    hint.innerHTML =
      '<svg viewBox="0 0 48 96">' +
      '<line class="sh-line sh-stem" x1="24" y1="4" x2="24" y2="52"></line>' +
      '<path class="sh-line sh-head" d="M15 50 L24 62 L33 50"></path>' +
      '<circle class="sh-dot" cx="24" cy="80" r="4"></circle>' +
      '</svg>';
    document.body.appendChild(hint);

    var reTimer = null;
    function onScroll() {
      if (window.scrollY > 80) {
        hint.classList.add('hide');
        if (reTimer) { clearTimeout(reTimer); reTimer = null; }
      } else {
        if (reTimer) clearTimeout(reTimer);
        /* 翻回顶部后，停留 10 秒再重新浮现指引 */
        reTimer = setTimeout(function () {
          hint.classList.remove('hide');
          reTimer = null;
        }, 10000);
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* 点一下指引：平滑往下走一段，并收起提示 */
    hint.addEventListener('click', function () {
      window.scrollBy({ top: window.innerHeight * 0.6, behavior: 'smooth' });
      hint.classList.add('hide');
    });
  }

  /* ---------- 切换 ---------- */
  function showImage(n) {
    n = ((n % N) + N) % N;
    var slot = frontIsA ? 'b' : 'a';
    document.body.style.setProperty('--img-' + slot, 'url("' + IMGS[n] + '")');
    visible = n;
    frontIsA = !frontIsA;
    document.body.classList.toggle('slide-b', !frontIsA);
    preload(n + 1);
    preload(n + 2);
    write(KEY_SLIDE, n);
    resetRing();
  }

  function nextLine() {
    lineIdx = (lineIdx + 1) % LINES.length;
    write(KEY_LINE, lineIdx);
    saveProg(0);
    setTitle(LINES[lineIdx][0], true);
    setName(lineIdx, true);
    type(LINES[lineIdx], false);
  }

  function changeTo(n) {
    n = ((n % N) + N) % N;
    if (n === visible) n = (n + 1) % N;
    showImage(n);
    nextLine();
    restart();
  }

  function restart() {
    clearInterval(timer);
    timer = setInterval(function () {
      showImage(visible + 1);
      nextLine();
    }, AUTOPLAY);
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
    if (e.target.closest('a, button, #toggle-menu, .menus, #nav, input, textarea, select')) return;
    dragging = true;
    locked = false;
    startX = e.clientX;
    startY = e.clientY;
    header.classList.add('dragging');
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
      /* 只有确认在横拖时才接管指针，免得把菜单、按钮的点击吃掉 */
      if (header.setPointerCapture) {
        try { header.setPointerCapture(e.pointerId); } catch (err) {}
      }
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
      changeTo(dx < 0 ? visible + 1 : visible - 1);
    }
  }

  header.addEventListener('pointerup', endDrag);
  header.addEventListener('pointercancel', endDrag);
  header.addEventListener('pointerleave', function (e) {
    if (dragging) endDrag(e);
  });

  setTitle(LINES[lineIdx][0], false);
  setName(lineIdx, false);
  type(LINES[lineIdx], true);
  restart();
})();