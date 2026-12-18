/**
 * 文章目录锚点校准
 * 接管右侧 / 手机抽屉目录的点击：用浏览器原生 scrollIntoView 定位，
 * 配合标题 scroll-margin-top 避开顶部固定导航，落点准确贴顶；
 * 手机端点完自动收起抽屉。
 * 绑在 document 捕获阶段，pjax 切换页面后依然生效。
 */
(function () {
  document.addEventListener(
    'click',
    function (e) {
      const toc = document.getElementById('card-toc');
      if (!toc) return;
      const link = e.target.closest('.toc-link');
      if (!link || !toc.contains(link)) return;

      e.preventDefault();
      e.stopPropagation();

      const href = link.getAttribute('href') || '';
      let id = href.replace(/^#/, '');
      try {
        id = decodeURIComponent(id);
      } catch (_) {
        /* 保持原样 */
      }

      const el = document.getElementById(id);
      if (!el) return;

      el.scrollIntoView({ behavior: 'smooth', block: 'start' });

      // 手机端（≤900px）点击后收起目录抽屉
      if (window.innerWidth <= 900) {
        toc.classList.remove('open');
      }
    },
    true
  );
})();
