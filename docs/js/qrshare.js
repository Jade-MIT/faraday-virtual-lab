/* 扫码入口：为当前访问地址生成二维码 */
(function () {
  var btn = document.getElementById('btnQr');
  var modal = document.getElementById('qrModal');
  var box = document.getElementById('qrBox');
  var urlEl = document.getElementById('qrUrl');
  var tipEl = document.getElementById('qrTip');
  var closeBtn = document.getElementById('qrClose');
  if (!btn || !modal) return;

  function isLoopback(host) {
    return host === 'localhost' || host === '127.0.0.1' ||
      host === '0.0.0.0' || host === '[::1]' || host === '::1';
  }

  function render() {
    var url = location.href;
    box.innerHTML = '';
    urlEl.textContent = url;

    if (location.protocol === 'file:') {
      tipEl.textContent = '当前以本地文件方式打开，手机无法访问。请改用「启动局域网服务」脚本或部署后的网址进入本页，再生成二维码。';
      return;
    }
    if (isLoopback(location.hostname)) {
      tipEl.textContent = '当前是本机地址（localhost），手机无法打开。请运行「启动局域网服务」脚本，用弹出的局域网地址打开本页后再扫码。';
      return;
    }

    var qr = qrcode(0, 'M');
    qr.addData(url, 'Byte');
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 6, scalable: true, alt: '访问二维码' });

    if (/\.github\.io$/.test(location.hostname)) {
      tipEl.textContent = '手机相机、微信或浏览器扫码即可打开。若所在网络访问 GitHub Pages 较慢，可改用局域网服务模式扫码。';
    } else {
      tipEl.textContent = '手机相机、微信或浏览器扫码即可打开。局域网模式下请确保手机与电脑连接同一 Wi-Fi，且电脑防火墙允许 Python 通过。';
    }
  }

  function open() {
    render();
    modal.hidden = false;
    document.body.classList.add('qr-open');
  }

  function close() {
    modal.hidden = true;
    document.body.classList.remove('qr-open');
  }

  btn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.hidden) close();
  });

  if (location.hash === '#qr') open();
})();
