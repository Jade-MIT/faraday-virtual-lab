/* 仿真交互层：五类实验场景的二维半立体绘制（与教材参考示意图保持一致的器材布局） */
(function (global) {
  'use strict';
  var FD = global.FD = global.FD || {};
  var U = FD.util, I = FD.instruments, P = FD.physics;
  var TAU = U.TAU;

  var W = 1280, H = 800;

  /* ------------------------------------------------ 背景 */
  function background(ctx) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    /* 极淡网格 */
    ctx.strokeStyle = 'rgba(90,120,160,0.055)';
    ctx.lineWidth = 1;
    for (var x = 40; x < W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (var y = 40; y < H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    /* 台面 */
    var g = ctx.createLinearGradient(0, H - 90, 0, H);
    g.addColorStop(0, 'rgba(210,220,235,0)');
    g.addColorStop(1, 'rgba(190,203,222,0.30)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - 90, W, 90);
    /* 四周柔光 */
    var rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.95);
    rg.addColorStop(0, 'rgba(255,255,255,0)');
    rg.addColorStop(1, 'rgba(150,170,200,0.13)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /* 带小跨桥的导线（跨越另一根导线时避免误读为连接） */
  function wireHop(ctx, pts, hopAt, o) {
    var before = [], after = [];
    pts.forEach(function (p) {
      if (p[0] <= hopAt - 10) before.push(p);
      else if (p[0] >= hopAt + 10) after.push(p);
    });
    var y = null;
    for (var i = 0; i < pts.length - 1; i++) {
      if (pts[i][0] <= hopAt && pts[i + 1][0] >= hopAt) y = pts[i][1];
    }
    if (y == null) { I.wire(ctx, pts, o); return; }
    var b = before.concat([[hopAt - 10, y]]);
    var a = [[hopAt + 10, y]].concat(after);
    I.wire(ctx, b, o);
    I.wire(ctx, a, o);
    ctx.save();
    ctx.beginPath();
    ctx.arc(hopAt, y, 10, Math.PI, 0, true);
    ctx.strokeStyle = (o && o.edge) || 'rgba(12,18,28,0.20)';
    ctx.lineWidth = ((o && o.width) || 4) + 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hopAt, y, 10, Math.PI, 0, true);
    ctx.strokeStyle = (o && o.color) || '#1d2532';
    ctx.lineWidth = (o && o.width) || 4;
    ctx.stroke();
    ctx.restore();
  }

  /* 小数据标签 */
  function infoTag(ctx, label, value, x, y, o) {
    o = o || {};
    var size = o.size || 13;
    var s = label + ' ' + value;
    return U.tag(ctx, s, x, y, {
      size: size, align: o.align || 'left', baseline: o.baseline || 'middle',
      bg: o.bg || 'rgba(255,255,255,0.94)', border: o.border || 'rgba(120,140,170,0.4)',
      color: o.color || '#243244', weight: '600'
    });
  }

  /* 嵌套小线圈：落入大线圈纵向范围的部分半透明绘制，
     底下的外层绕线透出，形成「小线圈在大线圈内部」的透视效果 */
  function drawNestedCoil(ctx, AC, BC, draw) {
    var hgt = AC.bottom - AC.top;
    var overlap = Math.max(0, Math.min(AC.bottom, BC.bottom) - Math.max(AC.top, BC.top));
    var k = hgt > 0 ? U.clamp(overlap / hgt, 0, 1) : 0;
    if (k <= 0.004) { draw(1); return; }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.rect(0, BC.top, W, BC.bottom - BC.top);
    ctx.clip('evenodd');
    draw(1);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, BC.top, W, BC.bottom - BC.top);
    ctx.clip();
    draw(U.lerp(0.85, 0.58, k));
    ctx.restore();
  }

  /* ================================================================ 场景一 */
  function scene1(ctx, m, p, o, anim) {
    var t = m.t;
    var Icoil = m.I || 0;
    var emf = m.emf || 0;
    var flux = m.flux || 0;

    /* 器材坐标 */
    var G = { x: 36, y: 300, w: 205, h: 245 };
    var BC = { cx: 600, top: 210, bottom: 620, halfW: 78 };          /* 副线圈 B：大线圈 */
    var AC = { cx: 600, top: 265, bottom: 525, halfW: 46 };          /* 原线圈 A：小线圈，插在 B 内 */
    var BAT = { x: 740, y: 50, w: 200, h: 96 };
    var AMM = { x: 985, y: 250, w: 235, h: 200 };
    var RHE = { x: 700, y: 640, w: 340, h: 120 };
    var SW = { x: 300, y: 660, w: 200, h: 90 };

    /* ---- 次级回路（电流计 ↔ 副线圈 B） */
    wireHop(ctx, [[247, 452], [430, 452], [430, 250], [BC.cx - BC.halfW, 250]], 300, { color: '#1d2532', width: 4 });
    wireHop(ctx, [[247, 496], [465, 496], [465, 590], [BC.cx - BC.halfW, 590]], 300, { color: '#1d2532', width: 4 });

    /* ---- 副线圈 B 的环绕磁感线 */
    var bs = U.clamp(Math.abs(Icoil) / 2.2, 0, 1);
    if (o.field) {
      ctx.save();
      ctx.globalAlpha = U.lerp(0.08, 0.30, bs);
      for (var q = 0; q < 4; q++) {
        var ry = BC.top + 60 + q * 90;
        ctx.beginPath();
        ctx.ellipse(BC.cx, ry, BC.halfW + 34, (BC.halfW + 34) * 0.42, 0, Math.PI * 0.15, Math.PI * 0.85);
        ctx.strokeStyle = 'rgba(47,111,237,0.75)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    /* ---- 副线圈 B（先画外层大线圈） */
    I.solenoid(ctx, {
      cx: BC.cx, top: BC.top, bottom: BC.bottom, halfW: BC.halfW, turns: 16
    });

    /* ---- 初级回路（电池组—开关—变阻器—安培表—原线圈 A） */
    var p1 = [[554, AC.top], [554, 46], [300, 46], [300, 630], [348, 630], [348, 717]];
    var p2 = [[646, AC.top], [646, 46], [748, 46], [748, 119]];
    var p3 = [[932, 119], [960, 119], [960, 500], [1046, 500], [1046, 444]];
    var p4 = [[1159, 444], [1206, 444], [1206, 676], [1014, 676]];
    var p5 = [[726, 743], [676, 743], [676, 782], [452, 782], [452, 717]];
    I.wire(ctx, p1, { color: '#242c39', width: 4.5 });
    I.wire(ctx, p2, { color: '#242c39', width: 4.5 });
    I.wire(ctx, p3, { color: '#242c39', width: 4.5 });
    I.wire(ctx, p4, { color: '#242c39', width: 4.5 });
    I.wire(ctx, p5, { color: '#242c39', width: 4.5 });

    /* 电流流动指示 */
    if (Math.abs(Icoil) > 0.02) {
      var dir = Icoil >= 0 ? 1 : -1;
      var ph = (t * 0.35) % 1;
      I.flow(ctx, p1, ph, dir, { count: 6, color: 'rgba(47,111,237,0.9)' });
      I.flow(ctx, p2, ph, dir, { count: 2, color: 'rgba(47,111,237,0.9)' });
      I.flow(ctx, p3, ph, dir, { count: 6, color: 'rgba(47,111,237,0.9)' });
      I.flow(ctx, p4, ph, dir, { count: 5, color: 'rgba(47,111,237,0.9)' });
      I.flow(ctx, p5, ph, dir, { count: 8, color: 'rgba(47,111,237,0.9)' });
    }

    /* ---- 原线圈 A（小线圈，嵌套在副线圈 B 内，内部区域透视） */
    drawNestedCoil(ctx, AC, BC, function (am) {
      ctx.save();
      ctx.globalAlpha = am;
      I.solenoid(ctx, {
        cx: AC.cx, top: AC.top, bottom: AC.bottom, halfW: AC.halfW, turns: 9,
        colors: ['#6b2d0d', '#d06a28', '#f6bf7e', '#94451a'],
        noGroundShadow: true, shadow: true
      });
      ctx.restore();
    });

    /* ---- 器材 */
    I.powerSupply(ctx, {
      x: BAT.x, y: BAT.y, w: BAT.w, h: BAT.h,
      reading: 'I = ' + U.fixed(Math.abs(Icoil), 2) + ' A'
    });
    I.ammeter(ctx, {
      x: AMM.x, y: AMM.y, w: AMM.w, h: AMM.h,
      angle: U.clamp(Icoil / 1.6, -1, 1), label: '安培表'
    });
    I.rheostat(ctx, { x: RHE.x, y: RHE.y, w: RHE.w, h: RHE.h, slider: o.slider == null ? 0.45 : o.slider });
    I.knifeSwitch(ctx, { x: SW.x, y: SW.y, w: SW.w, h: SW.h, closed: o.switchClosed !== false });
    I.galvanometer(ctx, {
      x: G.x, y: G.y, w: G.w, h: G.h, posts: 'right',
      angle: U.clamp(emf / (anim.emfPeak || 1e-6), -1, 1),
      label: '电流计', reading: U.eng(emf, 'V', 3)
    });

    /* ---- 名称标注 */
    U.tag(ctx, 'A', AC.cx - AC.halfW - 24, AC.top + 40, {
      size: 19, align: 'center', color: '#7d4a22', bg: 'rgba(255,255,255,0.93)',
      border: 'rgba(120,140,170,0.45)'
    });
    I.label(ctx, 'B', BC.cx + BC.halfW + 24, BC.top + 44, { size: 26 });
    U.text(ctx, '原线圈 A', AC.cx + AC.halfW + 16, 115, { size: 13, color: '#4a5a70', weight: '600' });
    U.text(ctx, '副线圈 B', BC.cx + BC.halfW + 18, BC.top + 74, { size: 13, color: '#4a5a70', weight: '600' });

    /* ---- 数据标注 */
    if (o.labels) {
      infoTag(ctx, 'I =', U.fixed(Icoil, 2) + ' A', 300, 92, {});
      infoTag(ctx, 'Φ =', U.eng(flux, 'Wb', 3), 692, 300, {});
      infoTag(ctx, 'dΦ/dt =', U.eng(m.dflux, 'Wb/s', 3), 692, 336, {});
      infoTag(ctx, 'ε =', U.eng(emf, 'V', 3), 692, 372, {});
    }
  }

  /* ================================================================ 场景二 */
  function scene2(ctx, m, p, o, anim) {
    var t = m.t;
    var B = m.B || 0;
    var B0 = Math.max(0.01, p.B);
    var strength = U.clamp(B / Math.max(0.4, B0 * 1.2), 0, 1);
    var S = Math.PI * P.GEO.s2.rCoil * P.GEO.s2.rCoil;
    var dBdt = (m.dflux || 0) / S;                   /* Φ = B·S ⇒ dB/dt = (dΦ/dt)/S */

    var G = { x: 30, y: 300, w: 205, h: 245 };
    var MC = { cx: 620, top: 300, bottom: 600, halfW: 62 };
    var LC = { cx: 430, top: 250, bottom: 640, halfW: 40 };
    var RC = { cx: 810, top: 250, bottom: 640, halfW: 40 };
    var SRC = { x: 970, y: 130, w: 260, h: 190 };

    /* ---- 激励回路导向线 */
    I.wire(ctx, [[LC.cx, LC.bottom], [LC.cx, 690], [SRC.x + 60, 690], [SRC.x + 60, SRC.y + SRC.h]], { color: '#242c39', width: 4 });
    I.wire(ctx, [[RC.cx, RC.bottom], [RC.cx, 690], [SRC.x + 200, 690], [SRC.x + 200, SRC.y + SRC.h]], { color: '#242c39', width: 4 });

    /* ---- 测量回路 */
    I.wire(ctx, [[MC.cx, MC.top], [MC.cx, 258], [330, 258], [330, 452], [241, 452]], { color: '#1d2532', width: 4 });
    I.wire(ctx, [[MC.cx, MC.bottom], [MC.cx, 648], [285, 648], [285, 496], [241, 496]], { color: '#1d2532', width: 4 });

    /* ---- 磁场区域 */
    if (o.field) {
      ctx.save();
      /* 场区底色 */
      var g = ctx.createLinearGradient(LC.cx + LC.halfW, 0, RC.cx - RC.halfW, 0);
      g.addColorStop(0, 'rgba(59,125,224,0.05)');
      g.addColorStop(0.5, 'rgba(59,125,224,' + (0.05 + 0.10 * strength) + ')');
      g.addColorStop(1, 'rgba(59,125,224,0.05)');
      ctx.fillStyle = g;
      ctx.fillRect(LC.cx + LC.halfW, 270, RC.cx - LC.cx - LC.halfW - RC.halfW, 400);
      /* 磁感线：随 B 增大而加密 */
      var cols = Math.round(U.lerp(3, 9, strength));
      var x0 = LC.cx + LC.halfW + 20, x1 = RC.cx - RC.halfW - 20;
      for (var i = 0; i < cols; i++) {
        var x = x0 + (x1 - x0) * (i + 0.5) / cols;
        ctx.globalAlpha = U.lerp(0.12, 0.55, strength);
        for (var k = 0; k < 6; k++) {
          var y = 300 + k * 62;
          U.arrow(ctx, x, y - 15, x, y + 15, { color: '#3b7de0', width: 1.8, head: 6 });
        }
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    /* ---- 器材 */
    I.solenoid(ctx, { cx: LC.cx, top: LC.top, bottom: LC.bottom, halfW: LC.halfW, turns: 18, colors: ['#4b5a70', '#93a6bd', '#e6eef8', '#7a8ca3'] });
    I.solenoid(ctx, { cx: RC.cx, top: RC.top, bottom: RC.bottom, halfW: RC.halfW, turns: 18, colors: ['#4b5a70', '#93a6bd', '#e6eef8', '#7a8ca3'] });
    I.solenoid(ctx, { cx: MC.cx, top: MC.top, bottom: MC.bottom, halfW: MC.halfW, turns: 11 });

    I.galvanometer(ctx, {
      x: G.x, y: G.y, w: G.w, h: G.h, posts: 'right',
      angle: U.clamp(m.emf / (anim.emfPeak || 1e-6), -1, 1),
      label: '电流计', reading: U.eng(m.emf, 'V', 3)
    });

    /* ---- 励磁电源 */
    ctx.save();
    U.shadow(ctx, 18, 'rgba(20,32,54,0.18)', 0, 8);
    U.roundRect(ctx, SRC.x, SRC.y, SRC.w, SRC.h, 12);
    ctx.fillStyle = U.vGrad(ctx, SRC.x, SRC.y, SRC.w, SRC.h, [[0, '#eef3fa'], [1, '#cdd8e6']]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(80,98,124,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    U.text(ctx, '励磁电源', SRC.x + 16, SRC.y + 22, { size: 14, color: '#2b3a4d', weight: '700' });
    /* 屏显 */
    ctx.save();
    U.roundRect(ctx, SRC.x + 14, SRC.y + 38, SRC.w - 28, 70, 8);
    ctx.fillStyle = '#0d1826';
    ctx.fill();
    ctx.restore();
    U.text(ctx, 'B = ' + U.fixed(B, 3) + ' T', SRC.x + 28, SRC.y + 60, { size: 16, color: '#59e6c0', weight: '700', font: 'Consolas, monospace' });
    U.text(ctx, 'dB/dt = ' + U.eng(dBdt, 'T/s', 2), SRC.x + 28, SRC.y + 88, {
      size: 13, color: '#8fb4e8', weight: '600', font: 'Consolas, monospace'
    });
    /* 微型 B(t) 曲线 */
    var gx = SRC.x + 18, gy = SRC.y + 122, gw = SRC.w - 36, gh = 52;
    ctx.save();
    U.roundRect(ctx, gx, gy, gw, gh, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,140,170,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    for (var i2 = 0; i2 <= 60; i2++) {
      var tt = t - 3 + i2 * 0.05;
      var mm = P.stateAt('s2', Math.max(0, tt), p);
      var yy = gy + gh - 4 - (mm.B / (B0 * 1.5 + 1e-9)) * (gh - 8);
      if (i2 === 0) ctx.moveTo(gx + 4 + i2 / 60 * (gw - 8), yy);
      else ctx.lineTo(gx + 4 + i2 / 60 * (gw - 8), yy);
    }
    ctx.strokeStyle = '#2f6fed';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    I.label(ctx, 'B', LC.cx, LC.top - 26, { size: 24 });
    U.text(ctx, '励磁线圈', LC.cx, LC.bottom + 26, { size: 13, align: 'center', color: '#4a5a70', weight: '600' });
    U.text(ctx, '励磁线圈', RC.cx, RC.bottom + 26, { size: 13, align: 'center', color: '#4a5a70', weight: '600' });
    U.text(ctx, '测量线圈', MC.cx, MC.bottom + 28, { size: 13, align: 'center', color: '#4a5a70', weight: '600' });

    if (o.labels) {
      infoTag(ctx, 'B =', U.fixed(B, 3) + ' T', 640, 220, {});
      infoTag(ctx, 'Φ =', U.eng(m.flux, 'Wb', 3), 640, 256, {});
      infoTag(ctx, 'ε =', U.eng(m.emf, 'V', 3), 640, 292, {});
    }
  }

  /* ================================================================ 场景三 */
  function scene3(ctx, m, p, o, anim) {
    var t = m.t;
    var r = m.pos || 0.1;
    var g = P.GEO.s3;
    var Icoil = m.I || 0;
    var emf = m.emf || 0;
    var frac = U.clamp((r - g.rMin) / (g.rMax - g.rMin), 0, 1);   /* 1 远 · 0 近 */
    var ACy = U.lerp(415, 122, frac);                             /* 近处深居 B 中心，远处穿出 B 顶端 */
    var AC = { cx: 600, top: ACy - 105, bottom: ACy + 105, halfW: 46 };

    /* 器材坐标（与场景一保持一致，去掉滑动变阻器） */
    var G = { x: 36, y: 300, w: 205, h: 245 };
    var BC = { cx: 600, top: 210, bottom: 620, halfW: 78 };
    var BAT = { x: 740, y: 50, w: 200, h: 96 };
    var AMM = { x: 985, y: 250, w: 235, h: 200 };
    var SW = { x: 300, y: 660, w: 200, h: 90 };

    /* ---- 次级回路（电流计 ↔ 副线圈 B） */
    var s1p = [[247, 452], [430, 452], [430, 250], [BC.cx - BC.halfW, 250]];
    var s2p = [[247, 496], [465, 496], [465, 590], [BC.cx - BC.halfW, 590]];
    wireHop(ctx, s1p, 300, { color: '#1d2532', width: 4 });
    wireHop(ctx, s2p, 300, { color: '#1d2532', width: 4 });

    /* 副线圈中的感生电流 */
    if (Math.abs(emf) > (anim.emfPeak || 1e-6) * 0.03) {
      var ph2 = (t * 0.3) % 1;
      var d2 = emf >= 0 ? 1 : -1;
      I.flow(ctx, s1p, ph2, d2, { count: 5, color: 'rgba(201,64,63,0.95)' });
      I.flow(ctx, s2p, ph2, d2, { count: 5, color: 'rgba(201,64,63,0.95)' });
    }

    /* ---- 原线圈 A 的磁场（随 A 移动的环绕磁感线） */
    if (o.field) {
      var bs = U.clamp(Math.abs(Icoil) / 2.2, 0, 1);
      ctx.save();
      ctx.globalAlpha = U.lerp(0.08, 0.30, bs);
      ctx.strokeStyle = 'rgba(47,111,237,0.75)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 8]);
      for (var q = 0; q < 3; q++) {
        var ry = AC.bottom - 36 + q * 30;
        var rx = 92 + q * 16;
        ctx.beginPath();
        ctx.ellipse(AC.cx, ry, rx, rx * 0.34, 0, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    /* ---- 副线圈 B（外层大线圈） */
    I.solenoid(ctx, { cx: BC.cx, top: BC.top, bottom: BC.bottom, halfW: BC.halfW, turns: 16 });

    /* ---- 初级回路（电池组—刀闸开关—安培表—原线圈 A，无滑动变阻器） */
    var pA1 = [[554, AC.top], [554, 46], [300, 46], [300, 630], [348, 630], [348, 717]];
    var pA2 = [[646, AC.top], [646, 46], [748, 46], [748, 119]];
    var pA3 = [[932, 119], [960, 119], [960, 500], [1046, 500], [1046, 444]];
    var pA4 = [[1159, 444], [1206, 444], [1206, 782], [452, 782], [452, 717]];
    I.wire(ctx, pA1, { color: '#242c39', width: 4.5 });
    I.wire(ctx, pA2, { color: '#242c39', width: 4.5 });
    I.wire(ctx, pA3, { color: '#242c39', width: 4.5 });
    I.wire(ctx, pA4, { color: '#242c39', width: 4.5 });

    /* 电流流动指示 */
    if (Math.abs(Icoil) > 0.02) {
      var dir = Icoil >= 0 ? 1 : -1;
      var ph = (t * 0.35) % 1;
      I.flow(ctx, pA1, ph, dir, { count: 8, color: 'rgba(47,111,237,0.9)' });
      I.flow(ctx, pA2, ph, dir, { count: 2, color: 'rgba(47,111,237,0.9)' });
      I.flow(ctx, pA3, ph, dir, { count: 6, color: 'rgba(47,111,237,0.9)' });
      I.flow(ctx, pA4, ph, dir, { count: 9, color: 'rgba(47,111,237,0.9)' });
    }

    /* ---- 原线圈 A（小线圈，可穿入 / 穿出副线圈 B；位于 B 内的部分透视） */
    var fa = U.clamp(Math.abs(Icoil) / 3, 0, 1);
    var fmid = (AC.top + AC.bottom) / 2;
    var fdir = Icoil >= 0 ? -1 : 1;
    drawNestedCoil(ctx, AC, BC, function (am) {
      ctx.save();
      ctx.globalAlpha = am;
      I.solenoid(ctx, {
        cx: AC.cx, top: AC.top, bottom: AC.bottom, halfW: AC.halfW, turns: 9,
        colors: ['#6b2d0d', '#d06a28', '#f6bf7e', '#94451a'],
        noGroundShadow: true, shadow: true
      });
      /* A 内部的稳恒磁场方向 */
      if (o.field && Math.abs(Icoil) > 0.02) {
        ctx.globalAlpha = am * U.lerp(0.30, 0.72, fa);
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1.5;
        [-24, 0, 24].forEach(function (dx) {
          ctx.beginPath();
          ctx.moveTo(AC.cx + dx, AC.top + 16);
          ctx.lineTo(AC.cx + dx, AC.bottom - 16);
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.globalAlpha = am * U.lerp(0.55, 0.95, fa);
        [-24, 0, 24].forEach(function (dx) {
          U.arrow(ctx, AC.cx + dx, fmid - fdir * 20, AC.cx + dx, fmid + fdir * 20, {
            color: 'rgba(255,255,255,0.95)', width: 1.6, head: 5
          });
        });
      }
      ctx.restore();
    });

    /* ---- 器材 */
    I.powerSupply(ctx, {
      x: BAT.x, y: BAT.y, w: BAT.w, h: BAT.h,
      reading: 'I = ' + U.fixed(Math.abs(Icoil), 2) + ' A'
    });
    I.ammeter(ctx, {
      x: AMM.x, y: AMM.y, w: AMM.w, h: AMM.h,
      angle: U.clamp(Icoil / 1.6, -1, 1), label: '安培表'
    });
    I.knifeSwitch(ctx, { x: SW.x, y: SW.y, w: SW.w, h: SW.h, closed: o.switchClosed !== false });
    I.galvanometer(ctx, {
      x: G.x, y: G.y, w: G.w, h: G.h, posts: 'right',
      angle: U.clamp(emf / (anim.emfPeak || 1e-6), -1, 1),
      label: '电流计', reading: U.eng(emf, 'V', 3)
    });

    /* ---- 名称标注 */
    U.tag(ctx, 'A', AC.cx, Math.max(34, AC.top - 18), {
      size: 17, align: 'center', color: '#7d4a22', bg: 'rgba(255,255,255,0.93)',
      border: 'rgba(120,140,170,0.45)'
    });
    I.label(ctx, 'B', BC.cx + BC.halfW + 24, BC.top + 44, { size: 26 });
    U.text(ctx, '原线圈 A（穿入 / 穿出 B）', 430, 150, { size: 13, align: 'right', color: '#4a5a70', weight: '600' });
    U.text(ctx, '副线圈 B', BC.cx + BC.halfW + 18, BC.top + 74, { size: 13, color: '#4a5a70', weight: '600' });

    /* ---- 运动方向 */
    if (o.labels) {
      var up = (m.dv || 0) > 0;
      var vx = AC.cx - AC.halfW - 66;
      var vy0 = ACy + (up ? 34 : -34), vy1 = ACy + (up ? -34 : 34);
      U.arrow(ctx, vx, vy0, vx, vy1, { color: '#c9403f', width: 3, head: 9 });
      U.text(ctx, 'v', vx - 14, vy1, { size: 16, align: 'right', color: '#c9403f', weight: '800' });
      infoTag(ctx, 'r =', U.fixed(r, 3) + ' m', 692, 306, {});
      infoTag(ctx, 'Φ =', U.eng(m.flux, 'Wb', 3), 692, 342, {});
      infoTag(ctx, 'dΦ/dt =', U.eng(m.dflux, 'Wb/s', 3), 692, 378, {});
      infoTag(ctx, 'ε =', U.eng(emf, 'V', 3), 692, 414, {});
    }
  }

  /* ================================================================ 场景四 */
  function scene4(ctx, m, p, o, anim) {
    var z = m.pos || 0;
    var cy = 460 - z * 800;                       /* 磁体中心 y：z = 0 时位于螺线管中心 */
    var cx = 800;
    var MC = { cx: cx, top: 310, bottom: 610, halfW: 76 };
    var G = { x: 30, y: 300, w: 205, h: 245 };
    var MH = 190;                                 /* 磁体长度 */

    /* 磁体磁场 */
    if (o.field) {
      ctx.save();
      var gl = U.clamp(Math.abs(m.B || 0) / 0.05, 0, 1);
      for (var i = 0; i < 6; i++) {
        var k = (i % 3) + 1;
        var rx = k * 44;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, rx * 1.55, 0, 0, TAU);
        ctx.strokeStyle = 'rgba(59,125,224,' + (0.30 / k) * (0.4 + gl) + ')';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 9]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    /* 磁体运动轴线 */
    if (o.field) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, 110);
      ctx.lineTo(cx, 742);
      ctx.setLineDash([4, 10]);
      ctx.strokeStyle = 'rgba(90,110,140,0.28)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    /* 测量回路 */
    I.wire(ctx, [[MC.cx - MC.halfW, 410], [620, 410], [620, 452], [247, 452]], { color: '#1d2532', width: 4 });
    I.wire(ctx, [[MC.cx - MC.halfW, 510], [570, 510], [570, 496], [247, 496]], { color: '#1d2532', width: 4 });

    var magnetOpts = {
      cx: cx, cy: cy, w: 62, h: MH,
      glow: U.clamp(Math.abs(m.emf) / (anim.emfPeak || 1e-6), 0, 1) * 0.7
    };
    /* 穿入程度：磁体与螺线管竖直区间的重叠比例（0 未进入，1 完全进入） */
    var overlap = Math.max(0, Math.min(cy + MH / 2, MC.bottom) - Math.max(cy - MH / 2, MC.top));
    var pen = U.clamp(overlap / MH, 0, 1);

    if (pen > 0.002) {
      /* 线圈外的磁体部分：常态绘制 */
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.rect(MC.cx - MC.halfW, MC.top, MC.halfW * 2, MC.bottom - MC.top);
      ctx.clip('evenodd');
      I.magnet(ctx, magnetOpts);
      ctx.restore();
    }

    /* 螺线管 */
    I.solenoid(ctx, { cx: MC.cx, top: MC.top, bottom: MC.bottom, halfW: MC.halfW, turns: 13 });

    if (pen > 0.002) {
      /* 进入线圈内部的部分透明度增大，形成「穿入线圈」的透视效果 */
      ctx.save();
      ctx.beginPath();
      ctx.rect(MC.cx - MC.halfW, MC.top, MC.halfW * 2, MC.bottom - MC.top);
      ctx.clip();
      ctx.globalAlpha = U.lerp(0.92, 0.36, pen);
      I.magnet(ctx, magnetOpts);
      ctx.restore();
    } else {
      I.magnet(ctx, magnetOpts);
    }

    /* 电流计 */
    I.galvanometer(ctx, {
      x: G.x, y: G.y, w: G.w, h: G.h, posts: 'right',
      angle: U.clamp(m.emf / (anim.emfPeak || 1e-6), -1, 1),
      label: '电流计', reading: U.eng(m.emf, 'V', 3)
    });

    /* 名称标注 */
    U.tag(ctx, '条形永磁体', cx - 46, cy, {
      size: 12, align: 'right', bg: 'rgba(255,255,255,0.92)',
      border: 'rgba(120,140,170,0.4)', color: '#4a5a70'
    });
    U.text(ctx, '螺线管', MC.cx + MC.halfW + 18, MC.top + 30, { size: 13, align: 'left', color: '#4a5a70', weight: '600' });

    /* 运动方向 */
    if (o.labels) {
      var up = (m.dv || 0) > 0;
      var vy0 = cy + (up ? 34 : -34), vy1 = cy + (up ? -80 : 80);
      U.arrow(ctx, cx + 104, vy0, cx + 104, vy1, { color: '#c9403f', width: 3, head: 9 });
      U.text(ctx, 'v', cx + 118, vy1, { size: 16, align: 'left', color: '#c9403f', weight: '800' });
      infoTag(ctx, 'z =', U.fixed(z, 3) + ' m', 940, 404, {});
      infoTag(ctx, 'Φ =', U.eng(m.flux, 'Wb', 3), 940, 440, {});
      infoTag(ctx, 'dΦ/dt =', U.eng(m.dflux, 'Wb/s', 3), 940, 476, {});
      infoTag(ctx, 'ε =', U.eng(m.emf, 'V', 3), 940, 512, {});
    }
  }

  /* ================================================================ 场景五 */
  function scene5(ctx, m, p, o, anim) {
    var t = m.t;
    var g = P.GEO.s5;
    var x = m.pos || g.xMin;
    var railL = 400, railR = 1150, railT = 300, railB = 640;
    var rodX = U.lerp(railL + 60, railR - 40, U.clamp((x - g.xMin) / (g.xMax - g.xMin), 0, 1));
    var G = { x: 30, y: 340, w: 205, h: 245 };
    var th = (p.angle || 90) * Math.PI / 180;

    /* 电流计引线（左侧竖边中段断开接入） */
    I.wire(ctx, [[241, 492], [330, 492], [railL, 448]], { color: '#1d2532', width: 4 });
    I.wire(ctx, [[241, 536], [350, 536], [railL, 522]], { color: '#1d2532', width: 4 });
    /* 左侧竖边接线端子 */
    I.post(ctx, railL, 448, '#2f3542', 6);
    I.post(ctx, railL, 522, '#c9403f', 6);

    /* 回路与磁场 */
    ctx.save();
    /* 场区 */
    var fg = ctx.createLinearGradient(railL, 0, railR, 0);
    fg.addColorStop(0, 'rgba(59,125,224,0.05)');
    fg.addColorStop(1, 'rgba(59,125,224,0.10)');
    ctx.fillStyle = fg;
    ctx.fillRect(railL, railT, railR - railL, railB - railT);
    ctx.restore();

    /* 蓝色 × 阵列（磁场垂直纸面向里） */
    if (o.field) {
      var cols = 11, rows = 6;
      ctx.save();
      ctx.strokeStyle = 'rgba(38,86,196,0.85)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (var i = 0; i < cols; i++) {
        for (var j = 0; j < rows; j++) {
          var fx = railL + (railR - railL) * (i + 0.5) / cols;
          var fy = railT + (railB - railT) * (j + 0.5) / rows;
          var s = 7;
          ctx.beginPath();
          ctx.moveTo(fx - s, fy - s); ctx.lineTo(fx + s, fy + s);
          ctx.moveTo(fx + s, fy - s); ctx.lineTo(fx - s, fy + s);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    /* 导轨 */
    ctx.save();
    ctx.fillStyle = U.vGrad(ctx, 0, railT - 8, 0, 16, [[0, '#e8eef6'], [0.5, '#aab6c6'], [1, '#7b8899']]);
    U.roundRect(ctx, railL, railT - 8, railR - railL + 10, 16, 8);
    ctx.fill();
    U.roundRect(ctx, railL, railB - 8, railR - railL + 10, 16, 8);
    ctx.fill();
    /* 左端固定边（中段断开接电流计） */
    U.roundRect(ctx, railL - 8, railT - 8, 16, 148, 8);
    ctx.fill();
    U.roundRect(ctx, railL - 8, 520, 16, 128, 8);
    ctx.fill();
    ctx.restore();

    /* 导体棒 */
    ctx.save();
    U.shadow(ctx, 14, 'rgba(20,30,50,0.25)', 3, 5);
    U.roundRect(ctx, rodX - 7, railT - 4, 14, railB - railT + 8, 7);
    ctx.fillStyle = U.hGrad(ctx, rodX - 7, railT, 14, railB - railT, [
      [0, '#b8860b'], [0.35, '#ffd93b'], [0.6, '#fff0a8'], [1, '#c99a10']
    ]);
    ctx.fill();
    U.noShadow(ctx);
    ctx.strokeStyle = 'rgba(120,88,10,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    /* 接触滑块 */
    ctx.beginPath();
    ctx.arc(rodX, railT, 9, 0, TAU);
    ctx.fillStyle = '#f2c018';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rodX, railB, 9, 0, TAU);
    ctx.fillStyle = '#f2c018';
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    /* 电流方向指示 */
    if (Math.abs(m.emf) > (anim.emfPeak || 1e-6) * 0.03) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      var dir = m.emf > 0 ? 1 : -1;
      U.arrow(ctx, rodX, 340, rodX, 340 + 60 * dir, { color: '#c9403f', width: 3, head: 9 });
      U.text(ctx, 'I', rodX + 16, 370, { size: 14, color: '#c9403f', weight: '800' });
      ctx.restore();
    }

    I.galvanometer(ctx, {
      x: G.x, y: G.y, w: G.w, h: G.h, posts: 'right',
      angle: U.clamp(m.emf / (anim.emfPeak || 1e-6), -1, 1),
      label: '电流计', reading: U.eng(m.emf, 'V', 3)
    });

    /* 标注：导体长度 l、切割角 θ、速度 v */
    if (o.labels) {
      U.text(ctx, 'l', rodX - 18, (railT + railB) / 2, { size: 15, align: 'center', color: '#8a6a00', weight: '800' });
      U.arrow(ctx, rodX + 30, 700, rodX + 130, 700, { color: '#c9403f', width: 3, head: 9 });
      U.text(ctx, 'v', rodX + 80, 682, { size: 16, align: 'center', color: '#c9403f', weight: '800' });
      U.text(ctx, 'B（垂直纸面向里）', railL + 12, railT - 34, { size: 13, color: '#2656c4', weight: '700' });
      /* θ 角 */
      if (Math.abs(p.angle - 90) > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(rodX, railB - 40, 34, -Math.PI / 2, -Math.PI / 2 + (Math.PI - th), false);
        ctx.strokeStyle = '#c9403f';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        U.text(ctx, 'θ', rodX + 44, railB - 70, { size: 15, color: '#c9403f', weight: '800' });
      }
    }
    U.text(ctx, '导体棒 l = ' + U.fixed(p.length, 2) + ' m', rodX, railB + 34, {
      size: 13, align: 'center', color: '#8a6a00', weight: '700'
    });

    if (o.labels) {
      infoTag(ctx, 'x =', U.fixed(x, 3) + ' m', 660, 190, {});
      infoTag(ctx, 'Φ =', U.eng(m.flux, 'Wb', 3), 660, 222, {});
      infoTag(ctx, 'ε =', U.eng(m.emf, 'V', 3), 660, 254, {});
    }
  }

  var SCENE_DRAW = { s1: scene1, s2: scene2, s3: scene3, s4: scene4, s5: scene5 };

  FD.scenes = {
    W: W, H: H,
    draw: function (ctx, sid, m, p, o, anim) {
      background(ctx);
      (SCENE_DRAW[sid] || scene1)(ctx, m, p, o, anim || {});
    }
  };
})(window);
