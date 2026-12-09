// Drop-in BalaBlu claim card for any website:
//   <div data-balablu-claim="12"></div>
//   <script src="https://balabluapp.vercel.app/embed.js" async></script>
(function () {
  var base = (document.currentScript && new URL(document.currentScript.src).origin) || 'https://balabluapp.vercel.app';
  document.querySelectorAll('[data-balablu-claim]').forEach(function (el) {
    var id = parseInt(el.getAttribute('data-balablu-claim'), 10);
    if (!id) return;
    var f = document.createElement('iframe');
    f.src = base + '/embed/' + id;
    f.title = 'BalaBlu claim #' + id;
    f.loading = 'lazy';
    f.style.cssText = 'width:100%;max-width:540px;height:220px;border:0;';
    el.appendChild(f);
  });
})();
