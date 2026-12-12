/* AI 数据处理层：多维动态曲线、线性拟合、数据点标注、缩放与坐标自适应 */
(function (global) {
  'use strict';
  var FD = global.FD = global.FD || {};
  var U = FD.util;

  function niceTicks(min, max, count) {
    if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1; }
    if (max - min < 1e-15) {
      var c = (min + max) / 2 || 0;
      if (c === 0) { min = -1; max = 1; }
      else { min = c - Math.abs(c) * 0.5; max = c + Math.abs(c) * 0.5; }
    }
    var span = max - min;
    var step = Math.pow(10, Math.floor(Math.log10(span / count)));
    var err = span / count / step;
    if (err >= 7.5) step *= 10;
    else if (err >= 3.5) step *= 5;
    else if (err >= 1.5) step *= 2;
    var lo = Math.floor(min / step) * step;
    var hi = Math.ceil(max / step) * step;
    var ticks = [];
    for (var v = lo; v <= hi + step * 0.5; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return { lo: lo, hi: hi, step: step, ticks: ticks };
  }

  /* 同一坐标轴采用统一格式：量级过小时统一用科学计数法 */
  function fmtTick(v, step, forceExp) {
    if (v === 0) return '0';
    var a = Math.abs(v);
    if (forceExp || a >= 1e4 || a < 1e-3) {
      var s = v.toExponential(1);
      return s.replace('e+', 'e');
    }
    var d = Math.max(0, Math.min(6, Math.ceil(-Math.log10(step))));
    var out = v.toFixed(d);
    if (d > 0) out = out.replace(/0+$/, '').replace(/\.$/, '');
    return out;
  }
  function needExp(step) { return Math.abs(step) < 4e-3; }

  function draw(canvas, spec) {
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(320, rect.width || canvas.clientWidth || 800);
    var h = Math.max(180, rect.height || canvas.clientHeight || 300);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    /* 背景 */
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    var series = (spec.series || []).filter(function (s) { return s && s.x && s.x.length; });
    if (!series.length) {
      U.text(ctx, spec.emptyText || '暂无实验数据 —— 点击「开始实验」采集微分数据', w / 2, h / 2, {
        size: 14, align: 'center', color: '#8a97a8'
      });
      return;
    }

    /* 计算范围 */
    var xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
    series.forEach(function (s) {
      for (var i = 0; i < s.x.length; i++) {
        var xv = s.x[i], yv = s.y[i];
        if (!isFinite(xv) || !isFinite(yv)) continue;
        if (xv < xmin) xmin = xv;
        if (xv > xmax) xmax = xv;
        if (yv < ymin) ymin = yv;
        if (yv > ymax) ymax = yv;
      }
    });
    if (!isFinite(xmin)) { xmin = 0; xmax = 1; ymin = 0; ymax = 1; }
    if (spec.view && isFinite(spec.view[0]) && isFinite(spec.view[1]) && spec.view[1] > spec.view[0]) {
      xmin = spec.view[0]; xmax = spec.view[1];
      /* 重算 y 范围仅取可视区 */
      ymin = Infinity; ymax = -Infinity;
      series.forEach(function (s) {
        for (var i = 0; i < s.x.length; i++) {
          if (s.x[i] < xmin || s.x[i] > xmax) continue;
          if (s.y[i] < ymin) ymin = s.y[i];
          if (s.y[i] > ymax) ymax = s.y[i];
        }
      });
      if (!isFinite(ymin)) { ymin = 0; ymax = 1; }
    }
    var xpad = (xmax - xmin) * 0.02, ypad = (ymax - ymin) * 0.12;
    if (ypad === 0) ypad = Math.max(1e-9, Math.abs(ymax) * 0.1 || 1);
    var xt = niceTicks(xmin - xpad, xmax + xpad, 8);
    var yt = niceTicks(ymin - ypad, ymax + ypad, 6);

    /* 依据刻度文字宽度自适应左边距，避免与纵轴标题重叠 */
    var yExp = needExp(yt.step), xExp = needExp(xt.step);
    var maxLabelW = 0;
    yt.ticks.forEach(function (v) {
      maxLabelW = Math.max(maxLabelW, U.measure(ctx, fmtTick(v, yt.step, yExp), 11.5, '500'));
    });
    var pad = { l: Math.max(70, 24 + maxLabelW + 10), r: 26, t: 26, b: 48 };
    if (spec.legend !== false) pad.t = 42;
    var pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;

    function X(v) { return pad.l + (v - xt.lo) / (xt.hi - xt.lo) * pw; }
    function Y(v) { return pad.t + ph - (v - yt.lo) / (yt.hi - yt.lo) * ph; }

    /* 网格 */
    ctx.save();
    ctx.strokeStyle = 'rgba(150,166,188,0.20)';
    ctx.lineWidth = 1;
    yt.ticks.forEach(function (v) {
      var y = Y(v);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
    });
    xt.ticks.forEach(function (v) {
      var x = X(v);
      ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
    });
    ctx.restore();

    /* 零点参考线 */
    if (yt.lo < 0 && yt.hi > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(0)); ctx.lineTo(pad.l + pw, Y(0));
      ctx.strokeStyle = 'rgba(60,74,92,0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    /* 坐标轴 */
    ctx.save();
    ctx.strokeStyle = '#aab6c6';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.lineTo(pad.l + pw, pad.t + ph);
    ctx.stroke();
    ctx.restore();

    /* 刻度文字（同轴统一格式） */
    yt.ticks.forEach(function (v) {
      var lbl = fmtTick(v, yt.step, yExp);
      maxLabelW = Math.max(maxLabelW, U.measure(ctx, lbl, 11.5, '500'));
      U.text(ctx, lbl, pad.l - 10, Y(v), {
        size: 11.5, align: 'right', color: '#6b7787', weight: '500'
      });
    });
    xt.ticks.forEach(function (v) {
      U.text(ctx, fmtTick(v, xt.step, xExp), X(v), pad.t + ph + 16, {
        size: 11.5, align: 'center', color: '#6b7787', weight: '500'
      });
    });

    /* 轴标题 */
    U.text(ctx, spec.xLabel || '', pad.l + pw / 2, h - 10, {
      size: 12.5, align: 'center', color: '#46536a', weight: '600'
    });
    ctx.save();
    ctx.translate(13, pad.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    U.text(ctx, spec.yLabel || '', 0, 0, { size: 12.5, align: 'center', color: '#46536a', weight: '600' });
    ctx.restore();

    /* 曲线裁剪区 */
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l - 2, pad.t - 8, pw + 6, ph + 16);
    ctx.clip();

    series.forEach(function (s) {
      if (s.type === 'scatter') {
        ctx.fillStyle = s.color || '#2f6fed';
        for (var i = 0; i < s.x.length; i++) {
          var px = X(s.x[i]), py = Y(s.y[i]);
          if (px < pad.l - 6 || px > pad.l + pw + 6) continue;
          ctx.beginPath();
          ctx.arc(px, py, s.r || 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        return;
      }
      ctx.beginPath();
      var started = false;
      var stepPx = Math.max(1, Math.floor(s.x.length / (pw * 1.6)));
      for (var j = 0; j < s.x.length; j += stepPx) {
        var xx = X(s.x[j]), yy = Y(s.y[j]);
        if (!started) { ctx.moveTo(xx, yy); started = true; }
        else ctx.lineTo(xx, yy);
      }
      ctx.strokeStyle = s.color || '#2f6fed';
      ctx.lineWidth = s.width || 2;
      ctx.lineJoin = 'round';
      ctx.setLineDash(s.dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    /* 拟合直线 */
    if (spec.fit && spec.fit.x && spec.fit.x.length > 1) {
      var fit = U.linreg(spec.fit.x, spec.fit.y);
      var fx0 = xt.lo, fx1 = xt.hi;
      ctx.beginPath();
      ctx.moveTo(X(fx0), Y(fit.a + fit.b * fx0));
      ctx.lineTo(X(fx1), Y(fit.a + fit.b * fx1));
      ctx.strokeStyle = spec.fit.color || '#e04a5f';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      spec.fit.result = fit;
    }

    /* 峰值标注 */
    if (spec.markPeak && series.length) {
      var s0 = series[0], best = 0;
      for (var m = 1; m < s0.y.length; m++) if (Math.abs(s0.y[m]) > Math.abs(s0.y[best])) best = m;
      if (s0.x.length) {
        var mx = X(s0.x[best]), my = Y(s0.y[best]);
        ctx.save();
        ctx.beginPath();
        ctx.arc(mx, my, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = s0.color || '#2f6fed';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        var label = (spec.peakLabel || '峰值') + ' ' + U.eng(s0.y[best], spec.yUnit || '', 3);
        var tw = U.measure(ctx, label, 11.5, '600') + 16;
        var lx = Math.min(pad.l + pw - tw - 4, Math.max(pad.l + 4, mx - tw / 2));
        var ly = my - 26 < pad.t + 2 ? my + 16 : my - 26;
        U.tag(ctx, label, lx + tw / 2, ly, {
          size: 11.5, align: 'center', bg: 'rgba(255,255,255,0.95)',
          border: 'rgba(120,140,170,0.45)', color: '#2b3a4d'
        });
      }
    }
    ctx.restore();

    /* 图例 */
    if (spec.legend !== false) {
      var lx0 = pad.l;
      series.forEach(function (s) {
        if (!s.label) return;
        ctx.save();
        ctx.strokeStyle = s.color || '#2f6fed';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lx0, 18);
        ctx.lineTo(lx0 + 16, 18);
        ctx.stroke();
        ctx.restore();
        U.text(ctx, s.label, lx0 + 22, 18, { size: 11.5, color: '#4a5768', weight: '600' });
        lx0 += 30 + U.measure(ctx, s.label, 11.5, '600');
      });
    }

    /* 拟合结果文本 */
    if (spec.fit && spec.fit.result && spec.showFitText !== false) {
      var r = spec.fit.result;
      var txt = spec.fit.equation || ('拟合：y = ' + U.eng(r.a, '', 3) + ' + ' + U.eng(r.b, '', 3) + '·x');
      var txt2 = 'R² = ' + U.fixed(r.r2, 5) + '    n = ' + r.n;
      U.tag(ctx, txt, pad.l + pw - 6, pad.t + 8, {
        size: 11.5, align: 'right', bg: 'rgba(255,246,248,0.96)',
        border: 'rgba(224,74,95,0.4)', color: '#a3283c'
      });
      U.tag(ctx, txt2, pad.l + pw - 6, pad.t + 34, {
        size: 11, align: 'right', bg: 'rgba(255,255,255,0.92)',
        border: 'rgba(160,176,196,0.4)', color: '#5b6779'
      });
    }
  }

  /* 交互：滚轮缩放 + 拖动平移（含触屏单指平移 / 双指缩放 / 双击还原） */
  function attach(canvas, getView, setView, onChange) {
    var dragging = false, lastX = 0;
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var v = getView();
      if (!v) return;
      var rect = canvas.getBoundingClientRect();
      var t = (e.clientX - rect.left - 74) / Math.max(1, rect.width - 100);
      t = U.clamp(t, 0, 1);
      var span = v[1] - v[0];
      var k = e.deltaY > 0 ? 1.18 : 1 / 1.18;
      var center = v[0] + span * t;
      var n0 = center - (center - v[0]) * k;
      var n1 = center + (v[1] - center) * k;
      if (n1 - n0 < 0.05) return;
      var limits = getView().limits;
      setView([n0, n1]);
      onChange();
    }, { passive: false });

    canvas.addEventListener('mousedown', function (e) {
      dragging = true; lastX = e.clientX; canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('mouseup', function () { dragging = false; canvas.style.cursor = 'grab'; });
    window.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      var v = getView();
      if (!v) return;
      var rect = canvas.getBoundingClientRect();
      var span = v[1] - v[0];
      var dx = (e.clientX - lastX) / Math.max(1, rect.width - 100) * span;
      lastX = e.clientX;
      setView([v[0] - dx, v[1] - dx]);
      onChange();
    });
    canvas.style.cursor = 'grab';

    /* 触屏：单指平移 / 双指缩放 / 双击还原 */
    var touch = null, lastTap = 0, tapMoved = false;
    canvas.addEventListener('touchstart', function (e) {
      var v = getView();
      if (!v) return;
      var rect = canvas.getBoundingClientRect();
      if (e.touches.length === 1) {
        if (Date.now() - lastTap < 300) {
          lastTap = 0;
          canvas.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          e.preventDefault();
          return;
        }
        touch = { mode: 'pan', x: e.touches[0].clientX, startX: e.touches[0].clientX };
        tapMoved = false;
        e.preventDefault();
      } else if (e.touches.length === 2) {
        var dx = Math.abs(e.touches[0].clientX - e.touches[1].clientX) || 1;
        var midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        var t = U.clamp((midX - rect.left - 74) / Math.max(1, rect.width - 100), 0, 1);
        touch = { mode: 'pinch', d0: dx, centerT: t, view0: [v[0], v[1]] };
        e.preventDefault();
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', function (e) {
      if (!touch) return;
      var v = getView();
      if (!v) return;
      var rect = canvas.getBoundingClientRect();
      if (touch.mode === 'pan' && e.touches.length === 1) {
        if (Math.abs(e.touches[0].clientX - touch.startX) > 6) tapMoved = true;
        var span = v[1] - v[0];
        var dx = (e.touches[0].clientX - touch.x) / Math.max(1, rect.width - 100) * span;
        touch.x = e.touches[0].clientX;
        setView([v[0] - dx, v[1] - dx]);
        onChange();
        e.preventDefault();
      } else if (touch.mode === 'pinch' && e.touches.length === 2) {
        var d = Math.abs(e.touches[0].clientX - e.touches[1].clientX) || 1;
        var k = touch.d0 / d;
        var v0 = touch.view0;
        var span0 = v0[1] - v0[0];
        var center = v0[0] + span0 * touch.centerT;
        var n0 = center - (center - v0[0]) * k;
        var n1 = center + (v0[1] - center) * k;
        if (n1 - n0 < 0.05) return;
        setView([n0, n1]);
        onChange();
        e.preventDefault();
      }
    }, { passive: false });

    canvas.addEventListener('touchend', function (e) {
      if (touch && touch.mode === 'pan' && !tapMoved) lastTap = Date.now();
      if (e.touches.length === 0) touch = null;
      else if (e.touches.length === 1) {
        touch = { mode: 'pan', x: e.touches[0].clientX, startX: e.touches[0].clientX };
        tapMoved = true;
      }
    });
  }

  FD.chart = { draw: draw, attach: attach, niceTicks: niceTicks, fmtTick: fmtTick };
})(window);
