/* 页脚备案信息（ICP / 公安备案）
 * 通过后把 GA_ANBEI 里的占位换成真实公安备案号并打开 enable 即可
 */
(function () {
  var ICP = '鄂ICP备2026073943号';
  var ICP_LINK = 'https://beian.miit.gov.cn/';

  // 公安备案：审核通过后填上，格式如 "鄂公网安备42108302000123号"
  var POLICE = '';
  var POLICE_CODE = ''; // 18 位备案编号，用于图标链接

  function build() {
    var box = document.createElement('div');
    box.className = 'beian-info';

    var a = document.createElement('a');
    a.href = ICP_LINK;
    a.target = '_blank';
    a.rel = 'noopener nofollow';
    a.textContent = ICP;
    box.appendChild(a);

    if (POLICE) {
      var p = document.createElement('a');
      p.href = 'https://beian.mps.gov.cn/#/query/webSearch?code=' + POLICE_CODE;
      p.target = '_blank';
      p.rel = 'noopener nofollow';
      p.textContent = POLICE;
      box.appendChild(p);
    }

    return box;
  }

  function mount() {
    if (document.querySelector('.beian-info')) return;

    var target =
      document.querySelector('#footer .footer-copyright') ||
      document.querySelector('#footer .footer-other') ||
      document.querySelector('#footer-wrap .copyright') ||
      document.querySelector('#footer-wrap') ||
      document.querySelector('#footer');

    if (target) {
      target.appendChild(build());
    } else {
      var fixed = document.createElement('div');
      fixed.className = 'beian-fixed';
      fixed.appendChild(build());
      document.body.appendChild(fixed);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  // pjax 切换页面后补挂
  document.addEventListener('pjax:complete', mount);
})();
