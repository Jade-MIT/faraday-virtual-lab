/* 实验器材绘制库：电流计、安培表、电池组、滑动变阻器、刀闸开关、螺线管、永磁体、导线 */
(function (global) {
  'use strict';
  var FD = global.FD = global.FD || {};
  var U = FD.util;
  var TAU = U.TAU;

  var I = {};

  /* ---------------------------------------------------------------- 接线柱 */
  I.post = function (ctx, x, y, color, r) {
    r = r || 7;
    ctx.save();
    U.shadow(ctx, 6, 'rgba(20,30,50,0.25)', 0, 2);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, color || '#c9d2df');
    g.addColorStop(1, '#6a7484');
    ctx.fillStyle = g;
    ctx.fill();
    U.noShadow(ctx);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(30,40,55,0.45)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, TAU);
    ctx.fillStyle = 'rgba(30,40,55,0.55)';
    ctx.fill();
    ctx.restore();
  };

  /* ---------------------------------------------------------------- 导线 */
  I.wire = function (ctx, pts, o) {
    o = o || {};
    var w = o.width || 4;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    /* 外描边（让导线在白底上更有质感） */
    U.smoothPath(ctx, pts, o.round == null ? 22 : o.round);
    ctx.strokeStyle = o.edge || 'rgba(12,18,28,0.20)';
    ctx.lineWidth = w + 3;
    ctx.stroke();
    U.smoothPath(ctx, pts, o.round == null ? 22 : o.round);
    ctx.strokeStyle = o.color || '#1d2532';
    ctx.lineWidth = w;
    ctx.stroke();
    /* 高光 */
    ctx.save();
    ctx.translate(-0.6, -0.8);
    U.smoothPath(ctx, pts, o.round == null ? 22 : o.round);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, w * 0.32);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  };

  /* 导线上流动的小点，表示电流方向（dir=1/-1） */
  I.flow = function (ctx, pts, phase, dir, o) {
    o = o || {};
    var len = 0, segs = [];
    for (var i = 1; i < pts.length; i++) {
      var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      segs.push(d);
      len += d;
    }
    if (len < 1) return;
    var count = o.count || 12;
    ctx.save();
    for (var k = 0; k < count; k++) {
      var s = ((k / count) + phase * (dir >= 0 ? 1 : -1) + 1) % 1;
      var target = s * len, acc = 0, p = null;
      for (var j = 0; j < segs.length; j++) {
        if (acc + segs[j] >= target) {
          var t = (target - acc) / (segs[j] || 1);
          p = [U.lerp(pts[j][0], pts[j + 1][0], t), U.lerp(pts[j][1], pts[j + 1][1], t)];
          break;
        }
        acc += segs[j];
      }
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p[0], p[1], o.r || 2.4, 0, TAU);
      ctx.fillStyle = o.color || 'rgba(47,111,237,0.95)';
      ctx.fill();
    }
    ctx.restore();
  };

  /* ---------------------------------------------------------------- 表壳：木质/塑料 */
  function caseWood(ctx, x, y, w, h, r) {
    ctx.save();
    U.shadow(ctx, 22, 'rgba(20,32,54,0.22)', 0, 10);
    U.roundRect(ctx, x, y, w, h, r == null ? 12 : r);
    ctx.fillStyle = U.vGrad(ctx, x, y, w, h, [
      [0, '#a97442'], [0.12, '#8a5730'], [0.55, '#734523'], [1, '#5a3418']
    ]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(48,28,12,0.55)';
    ctx.stroke();
    /* 木纹 */
    ctx.save();
    U.roundRect(ctx, x, y, w, h, r == null ? 12 : r);
    ctx.clip();
    ctx.globalAlpha = 0.10;
    for (var i = 0; i < 9; i++) {
      ctx.beginPath();
      var yy = y + (i + 0.5) * h / 9 + Math.sin(i * 2.1) * 3;
      ctx.moveTo(x, yy);
      ctx.bezierCurveTo(x + w * 0.3, yy - 4, x + w * 0.6, yy + 4, x + w, yy - 1);
      ctx.strokeStyle = '#2a1608';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  function glassOverlay(ctx, x, y, w, h, r) {
    ctx.save();
    U.roundRect(ctx, x, y, w, h, r);
    ctx.clip();
    var g = ctx.createLinearGradient(x, y, x + w * 0.9, y + h);
    g.addColorStop(0, 'rgba(255,255,255,0.42)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.00)');
    g.addColorStop(1, 'rgba(255,255,255,0.20)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  /* 弧形表盘刻度 */
  function arcScale(ctx, cx, cy, R, o) {
    var a0 = Math.PI * 1.17, a1 = Math.PI * 1.83;
    ctx.save();
    ctx.lineCap = 'round';
    /* 主弧线 */
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0, a1);
    ctx.strokeStyle = o.line || '#3b4453';
    ctx.lineWidth = o.lineW || 2;
    ctx.stroke();
    var n = o.ticks == null ? 10 : o.ticks;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var a = U.lerp(a0, a1, t);
      var major = i % (o.majorStep || 5) === 0;
      var r1 = R, r2 = R - (major ? 11 : 6);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.strokeStyle = o.tickColor || '#4a5364';
      ctx.lineWidth = major ? 1.8 : 1;
      ctx.stroke();
      if (o.labels && major) {
        var lr = R - 24;
        U.text(ctx, o.labels[i], cx + Math.cos(a) * lr, cy + Math.sin(a) * lr + 1, {
          size: o.labelSize || 10, align: 'center', color: o.tickColor || '#4a5364', weight: '600'
        });
      }
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------- 电流计（检流计） */
  I.galvanometer = function (ctx, o) {
    var x = o.x, y = o.y, w = o.w || 210, h = o.h || 250;
    var angle = o.angle || 0;          /* -1 .. 1 */
    var label = o.label == null ? '电流计' : o.label;
    var scaleText = o.scaleText || ['-10', '-5', '0', '5', '10'];

    caseWood(ctx, x, y, w, h, 12);

    /* 表盘玻璃 */
    var dx = x + 14, dy = y + 14, dw = w - 28, dh = h - 74;
    ctx.save();
    U.shadow(ctx, 8, 'rgba(0,0,0,0.35)', 0, 2);
    U.roundRect(ctx, dx, dy, dw, dh, 8);
    ctx.fillStyle = U.vGrad(ctx, dx, dy, dw, dh, [
      [0, '#fffdf4'], [0.45, '#f6efd9'], [1, '#e9dfc2']
    ]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(70,52,26,0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    var cx = dx + dw / 2, cy = dy + dh - 16;
    var R = Math.min(dw * 0.47, dh * 0.86);

    /* 刻度 */
    arcScale(ctx, cx, cy, R, {
      ticks: 20, majorStep: 5, labels: scaleText, lineW: 1.8,
      tickColor: '#3f4756', labelSize: Math.max(9, Math.round(dw / 19))
    });
    /* 中心 0 标记 */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - R + 2);
    ctx.lineTo(cx, cy - R + 13);
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    /* 指针 */
    var a = -Math.PI / 2 + U.clamp(angle, -1, 1) * (Math.PI * 0.33);
    var tipX = cx + Math.cos(a) * (R - 4), tipY = cy + Math.sin(a) * (R - 4);
    ctx.save();
    U.shadow(ctx, 5, 'rgba(0,0,0,0.35)', 1, 2);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = '#111820';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.stroke();
    U.noShadow(ctx);
    /* 指针尾 */
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - Math.cos(a) * 16, cy - Math.sin(a) * 16);
    ctx.strokeStyle = '#5b6472';
    ctx.lineWidth = 4;
    ctx.stroke();
    /* 红色指针尖 */
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(cx + Math.cos(a) * (R * 0.62), cy + Math.sin(a) * (R * 0.62));
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    /* 轴心 */
    ctx.beginPath();
    ctx.arc(cx, cy, 5.2, 0, TAU);
    ctx.fillStyle = '#2b3542';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 1.2, cy - 1.4, 1.6, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
    ctx.restore();

    glassOverlay(ctx, dx, dy, dw, dh, 8);

    /* 铭牌 */
    var plateW = Math.min(w - 60, 96);
    ctx.save();
    U.roundRect(ctx, x + (w - plateW) / 2, y + h - 52, plateW, 26, 5);
    ctx.fillStyle = U.vGrad(ctx, x, y + h - 52, plateW, 26, [[0, '#e8c98a'], [1, '#c9a259']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,24,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    U.text(ctx, label, x + w / 2, y + h - 38.5, {
      size: 13, align: 'center', color: '#3a2a12', weight: '700'
    });

    /* 接线柱：右侧（与导线相连）或底部 */
    var posts;
    if (o.posts === 'right') {
      posts = [[x + w + 6, y + h * 0.62], [x + w + 6, y + h * 0.80]];
    } else {
      posts = [[x + w * 0.30, y + h + 8], [x + w * 0.70, y + h + 8]];
    }
    I.post(ctx, posts[0][0], posts[0][1], '#c9403f');
    I.post(ctx, posts[1][0], posts[1][1], '#2f3542');
    if (o.reading != null) {
      var rx = o.posts === 'right' ? x + w / 2 : x + w / 2;
      var ry = o.posts === 'right' ? y + h + 6 : y + h + 26;
      U.tag(ctx, o.reading, rx, ry, {
        size: 12, align: 'center', bg: 'rgba(13,22,38,0.88)', color: '#c8f4e4',
        border: 'rgba(13,22,38,0.3)', padX: 7, padY: 3, baseline: 'top'
      });
    }
  };

  /* ---------------------------------------------------------------- 安培表 / 电压表 */
  I.ammeter = function (ctx, o) {
    var x = o.x, y = o.y, w = o.w || 220, h = o.h || 200;
    var angle = o.angle || 0;
    var label = o.label == null ? '安培表' : o.label;

    ctx.save();
    U.shadow(ctx, 20, 'rgba(20,32,54,0.20)', 0, 9);
    U.roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = U.vGrad(ctx, x, y, w, h, [
      [0, '#8fa3bb'], [0.16, '#6d829c'], [0.7, '#51647c'], [1, '#3d4c60']
    ]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(30,44,62,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    var dx = x + 13, dy = y + 13, dw = w - 26, dh = h - 58;
    ctx.save();
    U.roundRect(ctx, dx, dy, dw, dh, 8);
    ctx.fillStyle = U.vGrad(ctx, dx, dy, dw, dh, [[0, '#ffffff'], [1, '#e7edf5']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,76,96,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    var cx = dx + dw / 2, cy = dy + dh - 16;
    var R = Math.min(dw * 0.45, dh * 0.86);
    arcScale(ctx, cx, cy, R, {
      ticks: 15, majorStep: 5, labels: ['0', null, '1', null, '2', null, '3'],
      lineW: 1.6, tickColor: '#3f4756', labelSize: 9.5
    });

    var a = -Math.PI / 2 + U.clamp(angle, -1, 1) * (Math.PI * 0.34);
    var tipX = cx + Math.cos(a) * (R - 4), tipY = cy + Math.sin(a) * (R - 4);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = '#141a24';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, TAU);
    ctx.fillStyle = '#2b3542';
    ctx.fill();
    ctx.restore();

    glassOverlay(ctx, dx, dy, dw, dh, 8);

    /* 量程标记 */
    ctx.save();
    U.roundRect(ctx, dx + 8, dy + dh - 22, 34, 16, 4);
    ctx.fillStyle = 'rgba(47,111,237,0.10)';
    ctx.fill();
    ctx.restore();
    U.text(ctx, 'A', dx + 25, dy + dh - 14, { size: 10, align: 'center', color: '#2f6fed', weight: '700' });
    U.text(ctx, label, x + w / 2 + 18, dy + dh - 14, { size: 12, align: 'center', color: '#41506a', weight: '700' });

    /* 接线柱 */
    I.post(ctx, x + w * 0.26, y + h - 6, '#2f3542');
    I.post(ctx, x + w * 0.5, y + h - 6, '#c9403f');
    I.post(ctx, x + w * 0.74, y + h - 6, '#c9403f');
    U.text(ctx, '−', x + w * 0.26, y + h + 12, { size: 11, align: 'center', color: '#5b6472', weight: '700' });
    U.text(ctx, '0.6', x + w * 0.5, y + h + 12, { size: 11, align: 'center', color: '#5b6472', weight: '700' });
    U.text(ctx, '3', x + w * 0.74, y + h + 12, { size: 11, align: 'center', color: '#5b6472', weight: '700' });
  };

  /* ---------------------------------------------------------------- 电池组 */
  I.battery = function (ctx, o) {
    var x = o.x, y = o.y, w = o.w || 200, h = o.h || 96;
    /* 底座 */
    ctx.save();
    U.shadow(ctx, 18, 'rgba(20,32,54,0.20)', 0, 8);
    U.roundRect(ctx, x, y + h * 0.42, w, h * 0.58, 10);
    ctx.fillStyle = U.vGrad(ctx, x, y + h * 0.42, w, h * 0.58, [[0, '#f3f5f8'], [1, '#c9d1dc']]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(70,86,108,0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    /* 两节干电池 */
    var cw = w * 0.26, ch = h * 0.76;
    [0.26, 0.66].forEach(function (fx, idx) {
      var cx = x + w * fx;
      ctx.save();
      U.roundRect(ctx, cx - cw / 2, y + 8, cw, ch, 5);
      ctx.fillStyle = U.hGrad(ctx, cx - cw / 2, y, cw, ch, [
        [0, '#1e2a3a'], [0.25, '#3d5570'], [0.55, '#2b3c52'], [1, '#16202d']
      ]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,16,24,0.6)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      /* 铜帽 */
      U.roundRect(ctx, cx - cw * 0.22, y + 2, cw * 0.44, 10, 3);
      ctx.fillStyle = U.hGrad(ctx, cx - cw * 0.22, y, cw * 0.44, 10, [[0, '#f6d68a'], [1, '#c99b3c']]);
      ctx.fill();
      /* 标签 */
      U.roundRect(ctx, cx - cw / 2 + 3, y + ch * 0.36, cw - 6, ch * 0.34, 3);
      ctx.fillStyle = idx === 0 ? 'rgba(47,111,237,0.85)' : 'rgba(230,180,60,0.9)';
      ctx.fill();
      ctx.restore();
      U.text(ctx, idx === 0 ? '+' : '−', cx, y + ch * 0.53, {
        size: 14, align: 'center', color: '#fff', weight: '800'
      });
    });

    U.text(ctx, '电池组', x + w / 2, y + h + 4, {
      size: 12, align: 'center', color: '#41506a', weight: '700'
    });
    I.post(ctx, x + 8, y + h * 0.72, '#2f3542', 6);
    I.post(ctx, x + w - 8, y + h * 0.72, '#c9403f', 6);
  };

  /* ---------------------------------------------------------------- 直流工作电源 */
  I.powerSupply = function (ctx, o) {
    var x = o.x, y = o.y, w = o.w || 200, h = o.h || 96;
    var bx = x, by = y - 14, bw = w, bh = h + 30;

    /* 机箱 */
    ctx.save();
    U.shadow(ctx, 18, 'rgba(20,32,54,0.20)', 0, 8);
    U.roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fillStyle = U.vGrad(ctx, bx, by, bw, bh, [[0, '#f2f5f9'], [0.55, '#dde5ee'], [1, '#bfcad9']]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(70,86,108,0.5)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    /* 面板 */
    ctx.save();
    U.roundRect(ctx, bx + 7, by + 7, bw - 14, bh - 14, 7);
    ctx.fillStyle = U.vGrad(ctx, bx, by, bw, bh, [[0, '#dfe6ef'], [1, '#c4cedb']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,104,124,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    /* 标题与电源指示灯 */
    U.text(ctx, '直流工作电源', bx + 14, by + 15, { size: 12, color: '#2b3a4d', weight: '700' });
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx + bw - 20, by + 15, 5, 0, TAU);
    ctx.fillStyle = '#35c26a';
    ctx.shadowColor = 'rgba(53,194,106,0.9)';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();

    /* 数显屏 */
    var sx = bx + 26, sy = by + 26, sw = bw - 52, sh = 42;
    ctx.save();
    U.roundRect(ctx, sx, sy, sw, sh, 6);
    ctx.fillStyle = U.vGrad(ctx, sx, sy, sw, sh, [[0, '#0b1522'], [1, '#122033']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,60,84,0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    U.text(ctx, 'U = 12.0 V', sx + 10, sy + 14, {
      size: 13.5, color: '#59e6c0', weight: '700', font: 'Consolas, monospace'
    });
    if (o.reading) {
      U.text(ctx, o.reading, sx + 10, sy + 30, {
        size: 11, color: '#8fb4e8', weight: '600', font: 'Consolas, monospace'
      });
    }

    /* 调节旋钮 */
    var kx = bx + 36, ky = by + bh - 22;
    ctx.save();
    U.shadow(ctx, 6, 'rgba(20,30,50,0.35)', 0, 2);
    ctx.beginPath();
    ctx.arc(kx, ky, 12, 0, TAU);
    ctx.fillStyle = U.vGrad(ctx, kx - 12, ky - 12, 24, 24, [[0, '#5a6b80'], [0.5, '#39485c'], [1, '#222e3e']]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(15,22,32,0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.lineTo(kx + 7, ky - 7);
    ctx.strokeStyle = '#e8eef6';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,54,72,0.55)';
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI * 0.85 + i * Math.PI * 0.35;
      ctx.beginPath();
      ctx.arc(kx + Math.cos(a) * 17, ky + Math.sin(a) * 17, 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    U.text(ctx, '电压调节', kx + 22, ky + 1, { size: 10, color: '#41506a', weight: '600' });
    /* 散热栅 */
    ctx.save();
    ctx.strokeStyle = 'rgba(70,86,108,0.35)';
    ctx.lineWidth = 2;
    for (var v = 0; v < 3; v++) {
      ctx.beginPath();
      ctx.moveTo(bx + bw - 48, by + bh - 30 + v * 7);
      ctx.lineTo(bx + bw - 16, by + bh - 30 + v * 7);
      ctx.stroke();
    }
    ctx.restore();

    /* 输出接线柱（与导线端点对齐） */
    I.post(ctx, x + 8, y + h * 0.72, '#2f3542', 6);
    I.post(ctx, x + w - 8, y + h * 0.72, '#c9403f', 6);
    U.text(ctx, '−', x + 8, y + h * 0.72 + 15, { size: 11, align: 'center', color: '#41506a', weight: '700' });
    U.text(ctx, '+', x + w - 8, y + h * 0.72 + 15, { size: 11, align: 'center', color: '#c9403f', weight: '800' });

    U.text(ctx, '工作电源', x + w / 2, by + bh + 13, {
      size: 12, align: 'center', color: '#41506a', weight: '700'
    });
  };

  /* ---------------------------------------------------------------- 滑动变阻器 */
  I.rheostat = function (ctx, o) {
    var x = o.x, y = o.y, w = o.w || 340, h = o.h || 120;
    var s = U.clamp(o.slider == null ? 0.5 : o.slider, 0, 1);

    /* 底座 */
    ctx.save();
    U.shadow(ctx, 18, 'rgba(20,32,54,0.22)', 0, 9);
    U.roundRect(ctx, x, y + h * 0.62, w, h * 0.40, 8);
    ctx.fillStyle = U.vGrad(ctx, x, y, w, h, [[0, '#3c4657'], [1, '#232b38']]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(12,18,26,0.7)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    /* 瓷管 */
    var tx = x + 34, tw = w - 68, ty = y + h * 0.40, th = h * 0.24;
    ctx.save();
    U.roundRect(ctx, tx, ty, tw, th, th / 2);
    ctx.fillStyle = U.vGrad(ctx, tx, ty, tw, th, [
      [0, '#e5a06a'], [0.3, '#c9763c'], [0.62, '#a4562a'], [1, '#7d3d1c']
    ]);
    ctx.fill();
    /* 电阻丝绕线 */
    ctx.save();
    U.roundRect(ctx, tx, ty, tw, th, th / 2);
    ctx.clip();
    for (var i = 0; i < tw; i += 6) {
      ctx.beginPath();
      ctx.moveTo(tx + i, ty);
      ctx.lineTo(tx + i - th * 0.35, ty + th);
      ctx.strokeStyle = 'rgba(255,214,168,0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(80,38,14,0.55)';
    ctx.lineWidth = 1.2;
    U.roundRect(ctx, tx, ty, tw, th, th / 2);
    ctx.stroke();
    ctx.restore();

    /* 金属滑杆 */
    var ry = y + h * 0.20;
    ctx.save();
    U.roundRect(ctx, tx, ry, tw, 6, 3);
    ctx.fillStyle = U.vGrad(ctx, tx, ry, tw, 6, [[0, '#f4f7fa'], [0.4, '#c3ccd8'], [1, '#8b98a8']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,104,122,0.7)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();

    /* 滑片 */
    var px = tx + 10 + s * (tw - 20);
    ctx.save();
    U.roundRect(ctx, px - 11, ry - 12, 22, 22, 5);
    ctx.fillStyle = U.vGrad(ctx, px - 11, ry - 12, 22, 22, [[0, '#eef2f7'], [1, '#9aa7b7']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,74,92,0.8)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    /* 连接滑片与瓷管 */
    ctx.beginPath();
    ctx.moveTo(px, ry + 10);
    ctx.lineTo(px, ty + 2);
    ctx.strokeStyle = '#8d9aab';
    ctx.lineWidth = 3;
    ctx.stroke();
    /* 绝缘手柄 */
    U.roundRect(ctx, px - 6, ry - 26, 12, 16, 4);
    ctx.fillStyle = U.vGrad(ctx, px - 6, ry - 26, 12, 16, [[0, '#ff8f6b'], [1, '#c9403f']]);
    ctx.fill();
    ctx.restore();
    U.text(ctx, 'P', px, ry - 34, { size: 12, align: 'center', color: '#c9403f', weight: '800' });

    /* 接线柱：两端 */
    I.post(ctx, tx - 8, y + h * 0.30, '#2f3542', 6);
    I.post(ctx, tx + tw + 8, y + h * 0.30, '#2f3542', 6);
    I.post(ctx, tx - 8, y + h * 0.86, '#c9403f', 6);
    I.post(ctx, tx + tw + 8, y + h * 0.86, '#c9403f', 6);
    U.text(ctx, '滑动变阻器', x + w / 2, y + h - 2, {
      size: 12, align: 'center', color: '#dbe4ef', weight: '700'
    });
  };

  /* ---------------------------------------------------------------- 刀闸开关 */
  I.knifeSwitch = function (ctx, o) {
    var x = o.x, y = o.y, w = o.w || 200, h = o.h || 90;
    var closed = o.closed == null ? true : o.closed;

    ctx.save();
    U.shadow(ctx, 16, 'rgba(20,32,54,0.22)', 0, 8);
    U.roundRect(ctx, x, y + h * 0.35, w, h * 0.65, 8);
    ctx.fillStyle = U.vGrad(ctx, x, y, w, h, [[0, '#9d6a3c'], [1, '#6a4220']]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(48,28,12,0.6)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    var lx = x + w * 0.24, rx = x + w * 0.76, py = y + h * 0.46;
    /* 底座触点 */
    [lx, rx].forEach(function (px) {
      ctx.save();
      U.roundRect(ctx, px - 13, py - 4, 26, 14, 3);
      ctx.fillStyle = U.vGrad(ctx, px - 13, py - 4, 26, 14, [[0, '#f3d79a'], [1, '#b98b3c']]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,64,24,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });

    /* 刀片 */
    var ang = closed ? 0 : -0.62;
    ctx.save();
    ctx.translate(lx, py - 2);
    ctx.rotate(ang);
    U.shadow(ctx, 5, 'rgba(0,0,0,0.25)', 0, 3);
    U.roundRect(ctx, 0, -4.5, rx - lx, 9, 4);
    ctx.fillStyle = U.vGrad(ctx, 0, -4.5, rx - lx, 9, [[0, '#fdf3d6'], [0.5, '#d8b263'], [1, '#9c7328']]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(80,56,16,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    /* 绝缘手柄 */
    U.roundRect(ctx, rx - lx - 6, -7, 22, 14, 5);
    ctx.fillStyle = U.vGrad(ctx, 0, -7, 22, 14, [[0, '#5b6472'], [1, '#2b3240']]);
    ctx.fill();
    ctx.restore();

    I.post(ctx, lx, py + 16, '#2f3542', 6);
    I.post(ctx, rx, py + 16, '#c9403f', 6);
    U.text(ctx, '刀闸开关', x + w / 2, y + h - 4, { size: 12, align: 'center', color: '#e8d6b6', weight: '700' });
  };

  /* ---------------------------------------------------------------- 螺线管（竖直） */
  I.solenoid = function (ctx, o) {
    var cx = o.cx, top = o.top, bottom = o.bottom, hw = o.halfW;
    var turns = o.turns || 14;
    var c1 = o.colors || ['#8a5227', '#d9a463', '#f6dfb2', '#b07b3d'];

    ctx.save();
    /* 落地阴影（嵌套在其它线圈内部时可用 noGroundShadow 关闭） */
    if (!o.noGroundShadow) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, bottom + 14, hw * 1.18, hw * 0.30, 0, 0, TAU);
      ctx.fillStyle = 'rgba(24,34,52,0.13)';
      ctx.fill();
      ctx.restore();
    }

    /* 圆柱体 */
    var g = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
    g.addColorStop(0, c1[0]);
    g.addColorStop(0.18, c1[3]);
    g.addColorStop(0.42, c1[2]);
    g.addColorStop(0.62, c1[1]);
    g.addColorStop(1, c1[0]);
    ctx.beginPath();
    ctx.rect(cx - hw, top, hw * 2, bottom - top);
    if (o.shadow) U.shadow(ctx, o.shadowBlur || 18, 'rgba(28,14,4,0.5)', 7, 7);
    ctx.fillStyle = g;
    ctx.fill();
    if (o.shadow) U.noShadow(ctx);

    /* 绕线 */
    var step = (bottom - top) / turns;
    for (var i = 0; i < turns; i++) {
      var yy = top + (i + 0.5) * step;
      ctx.beginPath();
      ctx.ellipse(cx, yy, hw, hw * 0.30, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(78,44,16,0.55)';
      ctx.lineWidth = Math.max(1.6, step * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, yy, hw, hw * 0.30, 0, Math.PI, TAU);
      ctx.strokeStyle = 'rgba(255,226,178,0.50)';
      ctx.lineWidth = Math.max(1, step * 0.22);
      ctx.stroke();
    }
    /* 端环 */
    [[top, -1], [bottom, 1]].forEach(function (e) {
      ctx.beginPath();
      ctx.ellipse(cx, e[0], hw + 5, (hw + 5) * 0.30, 0, 0, TAU);
      ctx.strokeStyle = '#3f6f9c';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, e[0] - 1.2, hw + 5, (hw + 5) * 0.30, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.strokeStyle = 'rgba(180,214,244,0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });
    /* 高光 */
    ctx.beginPath();
    ctx.rect(cx - hw * 0.52, top + 4, hw * 0.16, bottom - top - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.restore();
  };

  /* ---------------------------------------------------------------- 永磁体（条形） */
  I.magnet = function (ctx, o) {
    var cx = o.cx, cy = o.cy, w = o.w || 54, h = o.h || 190;
    var glow = o.glow || 0;
    ctx.save();
    if (glow > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, glow);
      ctx.shadowColor = 'rgba(90,170,255,0.9)';
      ctx.shadowBlur = 26;
      U.roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 8);
      ctx.fillStyle = 'rgba(120,190,255,0.25)';
      ctx.fill();
      ctx.restore();
    }
    U.shadow(ctx, 16, 'rgba(20,30,50,0.28)', 4, 8);
    /* 上半 N 红 */
    U.roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 8);
    ctx.fillStyle = '#c8333c';
    ctx.fill();
    U.noShadow(ctx);
    ctx.save();
    U.roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 8);
    ctx.clip();
    /* 下半 S 蓝 */
    ctx.beginPath();
    ctx.rect(cx - w / 2, cy, w, h / 2 + 4);
    ctx.fillStyle = '#2a5fc4';
    ctx.fill();
    /* 立体明暗 */
    var g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.82, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    /* 分界线 */
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy);
    ctx.lineTo(cx + w / 2, cy);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    /* 端面 */
    ctx.beginPath();
    ctx.ellipse(cx, cy - h / 2 + 2, w / 2, w * 0.13, 0, 0, TAU);
    ctx.fillStyle = '#e0596a';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + h / 2 - 2, w / 2, w * 0.13, 0, 0, TAU);
    ctx.fillStyle = '#3f74d6';
    ctx.fill();
    U.text(ctx, 'N', cx, cy - h * 0.26, { size: 22, align: 'center', color: '#fff', weight: '800' });
    U.text(ctx, 'S', cx, cy + h * 0.24, { size: 22, align: 'center', color: '#fff', weight: '800' });
    ctx.restore();
  };

  /* ---------------------------------------------------------------- 通用器材标注 */
  I.label = function (ctx, str, x, y, o) {
    o = o || {};
    U.text(ctx, str, x, y, {
      size: o.size || 15, color: o.color || '#2b3a4d', weight: o.weight || '700',
      align: o.align || 'center', font: '"Times New Roman", serif'
    });
  };

  FD.instruments = I;
})(window);
