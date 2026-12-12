/* 工具函数库：数值、格式化、绘图基元、DOM、导出 */
(function (global) {
  'use strict';
  var FD = global.FD = global.FD || {};

  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function sign(v) { return v < 0 ? -1 : 1; }

  /* 定长小数，避免出现 "-0.000" */
  function fixed(v, d) {
    if (v == null || !isFinite(v)) return '—';
    var s = v.toFixed(d);
    if (/^-0\.?0*$/.test(s)) s = s.slice(1);
    return s;
  }

  /* 工程记数法，返回 {num, prefix}，单位由调用方给出 */
  function engParts(v, digits) {
    digits = digits == null ? 3 : digits;
    if (v === 0 || !isFinite(v)) return { num: '0', prefix: '' };
    var a = Math.abs(v);
    var table = [
      [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''],
      [1e-3, 'm'], [1e-6, 'μ'], [1e-9, 'n'], [1e-12, 'p']
    ];
    for (var i = 0; i < table.length; i++) {
      if (a >= table[i][0]) {
        var n = v / table[i][0];
        return { num: fixed(n, digits), prefix: table[i][1] };
      }
    }
    return { num: v.toExponential(2), prefix: '' };
  }

  /* 带工程前缀的完整字符串 */
  function eng(v, unit, digits) {
    var p = engParts(v, digits);
    return p.num + ' ' + p.prefix + (unit || '');
  }

  function fmtTime(t) {
    return fixed(t, 3);
  }

  /* 高斯随机数（Box-Muller） */
  var gaussCache = null;
  function gauss() {
    if (gaussCache != null) { var g = gaussCache; gaussCache = null; return g; }
    var u = Math.random() || 1e-9, v = Math.random();
    var r = Math.sqrt(-2 * Math.log(u));
    gaussCache = r * Math.sin(TAU * v);
    return r * Math.cos(TAU * v);
  }

  /* 带种子的可复现随机数（用于稳定渲染抖动） */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- 绘图基元：以「设计坐标」绘制，由场景统一缩放 ---------------- */

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function vGrad(ctx, x, y, w, h, stops) {
    var g = ctx.createLinearGradient(x, y, x, y + h);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  function hGrad(ctx, x, y, w, h, stops) {
    var g = ctx.createLinearGradient(x, y, x + w, y);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  /* 柔和投影 */
  function shadow(ctx, blur, color, dx, dy) {
    ctx.shadowColor = color || 'rgba(20,30,50,0.18)';
    ctx.shadowBlur = blur == null ? 14 : blur;
    ctx.shadowOffsetX = dx || 0;
    ctx.shadowOffsetY = dy == null ? 6 : dy;
  }
  function noShadow(ctx) {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  /* 通过若干控制点的平滑折线（圆角） */
  function smoothPath(ctx, pts, round) {
    if (!pts.length) return;
    round = round == null ? 16 : round;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var p0 = pts[i], p1 = pts[i + 1];
      var dx = p1[0] - p0[0], dy = p1[1] - p0[1];
      var len = Math.hypot(dx, dy) || 1;
      var r = Math.min(round, len / 2);
      ctx.arcTo(p0[0], p0[1], p1[0], p1[1], r);
    }
    var last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
  }

  /* 文本 */
  function text(ctx, str, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.font = (o.weight || '500') + ' ' + (o.size || 14) + 'px ' +
      (o.font || '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif');
    ctx.fillStyle = o.color || '#1b2430';
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.baseline || 'middle';
    if (o.spacing) ctx.letterSpacing = o.spacing + 'px';
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function measure(ctx, str, size, weight) {
    ctx.save();
    ctx.font = (weight || '500') + ' ' + (size || 14) + 'px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
    var w = ctx.measureText(str).width;
    ctx.restore();
    return w;
  }

  /* 圆角标签（用于场上的数据标注） */
  function tag(ctx, str, x, y, o) {
    o = o || {};
    var size = o.size || 13;
    var padX = o.padX == null ? 8 : o.padX;
    var padY = o.padY == null ? 5 : o.padY;
    var w = measure(ctx, str, size, o.weight || '600') + padX * 2;
    var h = size + padY * 2;
    var ax = o.align === 'center' ? x - w / 2 : (o.align === 'right' ? x - w : x);
    var ay = o.baseline === 'bottom' ? y - h : (o.baseline === 'top' ? y : y - h / 2);
    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    roundRect(ctx, ax, ay, w, h, 7);
    ctx.fillStyle = o.bg || 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = o.border || 'rgba(120,140,170,0.35)';
    ctx.stroke();
    text(ctx, str, ax + w / 2, ay + h / 2 + 0.5, {
      size: size, weight: o.weight || '600', align: 'center',
      color: o.color || '#243244'
    });
    ctx.restore();
    return { x: ax, y: ay, w: w, h: h };
  }

  /* 箭头 */
  function arrow(ctx, x1, y1, x2, y2, o) {
    o = o || {};
    var head = o.head == null ? 7 : o.head;
    var ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = o.color || '#2f6fed';
    ctx.lineWidth = o.width || 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * head * 0.8, y2 - Math.sin(ang) * head * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.42) * head, y2 - Math.sin(ang - 0.42) * head);
    ctx.lineTo(x2 - Math.cos(ang + 0.42) * head, y2 - Math.sin(ang + 0.42) * head);
    ctx.closePath();
    ctx.fillStyle = o.color || '#2f6fed';
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- DOM ---------------- */

  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function h(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (k === 'class') e.className = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
        else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v != null && v !== false) e.setAttribute(k, v);
      });
    }
    (children || []).forEach(function (c) {
      if (c == null) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }

  /* ---------------- 导出 ---------------- */

  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 400);
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function toCSV(rows) {
    return '\ufeff' + rows.map(function (r) {
      return r.map(csvCell).join(',');
    }).join('\r\n');
  }

  /* Excel 可直接打开的 HTML 表格（.xls） */
  function toXLS(title, rows) {
    var esc = function (s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
    var body = rows.map(function (r, i) {
      var tag = i === 0 ? 'th' : 'td';
      return '<tr>' + r.map(function (c) { return '<' + tag + '>' + esc(c) + '</' + tag + '>'; }).join('') + '</tr>';
    }).join('');
    return '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8">' +
      '<style>th{background:#e8eefc;font-weight:600;border:1px solid #b9c6dd;padding:4px 6px}' +
      'td{border:1px solid #cfd8e6;padding:3px 6px;mso-number-format:"\\@"}table{border-collapse:collapse;' +
      'font-family:"Microsoft YaHei";font-size:12px}</style></head><body><table>' +
      '<caption>' + esc(title) + '</caption>' + body + '</table></body></html>';
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function stamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' +
      pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
  }

  /* 线性回归 y = a + b x，返回 {a, b, r2, n} */
  function linreg(xs, ys) {
    var n = xs.length;
    if (n < 2) return { a: 0, b: 0, r2: 0, n: n };
    var sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (var i = 0; i < n; i++) {
      sx += xs[i]; sy += ys[i];
      sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; syy += ys[i] * ys[i];
    }
    var mx = sx / n, my = sy / n;
    var cov = sxy / n - mx * my;
    var vx = sxx / n - mx * mx;
    var vy = syy / n - my * my;
    var b = vx === 0 ? 0 : cov / vx;
    var a = my - b * mx;
    var r2 = (vx === 0 || vy === 0) ? 0 : (cov * cov) / (vx * vy);
    return { a: a, b: b, r2: r2, n: n };
  }

  FD.util = {
    TAU: TAU, clamp: clamp, lerp: lerp, ease: ease, sign: sign, fixed: fixed,
    eng: eng, engParts: engParts, fmtTime: fmtTime, gauss: gauss, mulberry32: mulberry32,
    roundRect: roundRect, vGrad: vGrad, hGrad: hGrad, shadow: shadow, noShadow: noShadow,
    smoothPath: smoothPath, text: text, measure: measure, tag: tag, arrow: arrow,
    q: q, qa: qa, h: h, download: download, toCSV: toCSV, toXLS: toXLS,
    stamp: stamp, linreg: linreg
  };
})(window);
