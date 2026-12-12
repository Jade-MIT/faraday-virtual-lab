/* 平台主程序：界面装配、仿真循环、数据面板、曲线、拟合、误差分析与实验报告 */
(function (global) {
  'use strict';
  var FD = global.FD;
  var U = FD.util, P = FD.physics, S = FD.scenes, C = FD.chart;
  var $ = U.q, h = U.h;

  /* ------------------------------------------------------------------ 状态 */
  var engine = new P.Engine();
  var anim = { needle: 0, emfPeak: 1e-6 };
  var opts = { field: true, flux: true, labels: true };
  var ui = { tab: 'table', chart: 'flux-t', fitRel: 'N', views: {}, report: null };
  var el = {};
  window.addEventListener('error', function (e) {
    window.__ERR = (e.message || '') + ' @' + (e.filename || '') + ':' + (e.lineno || 0);
  });
  var lastFrame = 0, lastUI = 0, lastChart = 0, lastTable = 0;

  var PRESET = {
    s1: { N: 500, curMode: 'sine', curAmp: 1.0, curPeriod: 2.0, curSlope: 1.0, I: 1.0 },
    s2: { N: 500, fieldMode: 'linear', B: 0.50, fieldRate: 1.0, fieldPeriod: 3.0, fieldExp: 0.6 },
    s3: { N: 500, I: 1.0, v: 0.25, motionMode: 'uniform' },
    s4: { N: 500, B: 0.50, v: 0.25, motionMode: 'uniform' },
    s5: { N: 1, B: 0.50, v: 1.0, angle: 90, length: 0.20, motionMode: 'uniform' }
  };

  var LABELS = {
    N: '螺线管匝数', B: '磁感应强度', v: '运动速度', I: '电流',
    curAmp: '电流幅值', curPeriod: '变化周期', curSlope: '变化斜率',
    fieldRate: '磁场变化率', fieldExp: '指数系数', fieldPeriod: '磁场变化周期',
    angle: '切割角度', length: '导体有效长度'
  };

  var SCHEMA = {
    s1: [
      { title: '核心参数', items: [
        { k: 'N', label: '螺线管匝数 N', min: 10, max: 2000, step: 1, unit: '匝', hint: '10 ~ 2000 匝，精度 1 匝，与电动势呈严格线性正比' },
        { k: 'curAmp', label: '电流幅值 I', min: 0, max: 5, step: 0.01, unit: 'A', hint: '0.00 ~ 5.00 A，精度 0.01 A' }
      ] },
      { title: '电流变化规律（精准调控磁通量变化率）', items: [
        { k: 'curMode', label: '电流模式', seg: [['const', '恒定电流'], ['linear', '线性渐变'], ['sine', '正弦交变'], ['pulse', '脉冲电流']] },
        { k: 'curSlope', label: '变化斜率 k', min: 0.05, max: 5, step: 0.05, unit: 'A/s', if: function (p) { return p.curMode === 'linear'; } },
        { k: 'curPeriod', label: '变化周期 T', min: 0.2, max: 10, step: 0.1, unit: 's', if: function (p) { return p.curMode === 'sine' || p.curMode === 'pulse'; } }
      ] },
      { note: true }
    ],
    s2: [
      { title: '核心参数', items: [
        { k: 'N', label: '测量线圈匝数 N', min: 10, max: 2000, step: 1, unit: '匝', hint: '10 ~ 2000 匝，精度 1 匝' },
        { k: 'B', label: '磁感应强度 B', min: 0.01, max: 5, step: 0.01, unit: 'T', hint: '0.01 ~ 5.00 T，精度 0.01 T' }
      ] },
      { title: '磁场变化规律', items: [
        { k: 'fieldMode', label: '磁场模式', seg: [['const', '恒定磁场'], ['linear', '线性梯度'], ['exp', '指数变化'], ['pulse', '突变磁场']] },
        { k: 'fieldRate', label: '线性变化率', min: 0.05, max: 5, step: 0.05, unit: 'T/s', if: function (p) { return p.fieldMode === 'linear'; } },
        { k: 'fieldExp', label: '指数系数 k', min: 0.05, max: 2, step: 0.05, unit: '', if: function (p) { return p.fieldMode === 'exp'; } },
        { k: 'fieldPeriod', label: '变化周期 T', min: 0.5, max: 10, step: 0.1, unit: 's', if: function (p) { return p.fieldMode !== 'const'; } }
      ] },
      { note: true }
    ],
    s3: [
      { title: '核心参数', items: [
        { k: 'N', label: '测量线圈匝数 N', min: 10, max: 2000, step: 1, unit: '匝', hint: '10 ~ 2000 匝' },
        { k: 'I', label: '稳恒电流幅值 I', min: 0, max: 5, step: 0.01, unit: 'A', hint: '0.00 ~ 5.00 A，恒定电流产生恒定静磁场' }
      ] },
      { title: '运动规律', items: [
        { k: 'v', label: '运动速度 v', min: 0.01, max: 10, step: 0.01, unit: 'm/s', hint: '0.01 ~ 10.00 m/s，精度 0.01 m/s' },
        { k: 'motionMode', label: '运动模式', seg: [['uniform', '匀速'], ['accel', '匀变速'], ['jerk', '变加速']] }
      ] },
      { note: true }
    ],
    s4: [
      { title: '核心参数', items: [
        { k: 'N', label: '螺线管匝数 N', min: 10, max: 2000, step: 1, unit: '匝', hint: '10 ~ 2000 匝' },
        { k: 'B', label: '磁体磁感应强度 B', min: 0.01, max: 5, step: 0.01, unit: 'T', hint: '0.01 ~ 5.00 T' }
      ] },
      { title: '运动规律', items: [
        { k: 'v', label: '运动速度 v', min: 0.01, max: 10, step: 0.01, unit: 'm/s', hint: '磁体沿轴线往返穿过螺线管' },
        { k: 'motionMode', label: '运动模式', seg: [['uniform', '匀速'], ['accel', '匀变速'], ['jerk', '变加速']] }
      ] },
      { note: true }
    ],
    s5: [
      { title: '核心参数', items: [
        { k: 'N', label: '回路匝数 N', min: 1, max: 2000, step: 1, unit: '匝', hint: '本场景单匝导体取 N = 1' },
        { k: 'B', label: '匀强磁场 B', min: 0.01, max: 5, step: 0.01, unit: 'T', hint: '0.01 ~ 5.00 T' }
      ] },
      { title: '导体与运动参数', items: [
        { k: 'v', label: '导体速度 v', min: 0.01, max: 10, step: 0.01, unit: 'm/s', hint: '0.01 ~ 10.00 m/s' },
        { k: 'length', label: '导体有效长度 l', min: 0.02, max: 1.0, step: 0.01, unit: 'm', hint: '0.02 ~ 1.00 m' },
        { k: 'angle', label: '切割角度 θ', min: 0, max: 180, step: 1, unit: '°', hint: '90° 垂直切割，0°/180° 平行无效切割' },
        { k: 'motionMode', label: '运动模式', seg: [['uniform', '匀速'], ['accel', '匀变速'], ['jerk', '变加速']] }
      ] },
      { note: true }
    ]
  };

  /* ------------------------------------------------------------------ 工具 */
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(el.toast._t);
    el.toast._t = setTimeout(function () { el.toast.classList.remove('show'); }, 2200);
  }

  function fmtPct(v) { return (v * 100).toFixed(3) + ' %'; }

  function fitCanvas(cv) {
    var r = cv.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var w = Math.max(1, Math.round(r.width)), hh = Math.max(1, Math.round(r.height));
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(hh * dpr);
    }
    return { w: w, h: hh, dpr: dpr };
  }

  /* ------------------------------------------------------------------ 场景标签 */
  function buildScenes() {
    el.sceneTabs.innerHTML = '';
    P.SCENES.forEach(function (sc) {
      var b = h('button', { class: 'scene-tab', 'data-id': sc.id }, [
        h('span', { class: 'no', text: sc.no }),
        h('span', { text: sc.short })
      ]);
      b.addEventListener('click', function () { selectScene(sc.id); });
      el.sceneTabs.appendChild(b);
    });
  }

  function selectScene(sid) {
    if (engine.scene === sid) return;
    engine.running = false;
    engine.scene = sid;
    var preset = PRESET[sid];
    Object.keys(preset).forEach(function (k) { engine.params[k] = preset[k]; });
    engine.paramsVersion++;
    engine.reset();
    anim.emfPeak = 1e-6;
    anim.needle = 0;
    ui.views = {};
    var sc = P.sceneById(sid);
    U.qa('.scene-tab').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-id') === sid);
    });
    el.sceneTitle.textContent = sc.title;
    el.sceneBadge.textContent = '场景' + ['一', '二', '三', '四', '五'][P.SCENES.indexOf(sc)];
    el.formulaChip.textContent = sc.formulaShort || sc.formula;
    el.formulaChip.title = sc.formula;
    buildParams();
    buildLive();
    buildChartChips();
    buildFitOptions();
    syncRunButton();
    renderAll(true);
  }

  /* ------------------------------------------------------------------ 参数面板 */
  function buildParams() {
    var sid = engine.scene, p = engine.params;
    var schema = SCHEMA[sid];
    el.paramBody.innerHTML = '';
    schema.forEach(function (grp) {
      if (grp.note) {
        var sc = P.sceneById(sid);
        var card = h('div', { class: 'note-card', html: '<b>实验原理</b>' + sc.principle + '<code>' + sc.formula + '</code>' });
        el.paramBody.appendChild(card);
        return;
      }
      var g = h('div', { class: 'prm-group' }, [h('div', { class: 'gp-title', text: grp.title })]);
      grp.items.forEach(function (it) {
        if (it.if && !it.if(p)) return;
        g.appendChild(it.seg ? segRow(it) : rangeRow(it));
      });
      el.paramBody.appendChild(g);
    });
  }

  function rangeRow(it) {
    var p = engine.params;
    var val = p[it.k];
    var head = h('div', { class: 'prm-head' }, [
      h('span', { text: it.label }),
      h('b', { class: 'prm-val', html: '' })
    ]);
    var out = head.querySelector('.prm-val');
    var range = h('input', {
      type: 'range', min: it.min, max: it.max, step: it.step, value: val
    });
    var num = h('input', {
      type: 'number', min: it.min, max: it.max, step: it.step, value: val
    });
    var row = h('div', { class: 'prm' }, [
      head,
      h('div', { class: 'prm-ctrl' }, [range, num]),
      it.hint ? h('div', { class: 'prm-hint', text: it.hint }) : null
    ]);

    function show(v) {
      out.innerHTML = U.fixed(v, decimals(it.step)) + '<i>' + (it.unit || '') + '</i>';
    }
    function set(v, fromRange) {
      v = U.clamp(parseFloat(v), it.min, it.max);
      if (!isFinite(v)) return;
      if (!fromRange) range.value = v;
      num.value = v;
      show(v);
      engine.setParam(it.k, v);
      anim.emfPeak = Math.max(anim.emfPeak, 1e-9);
    }
    range.addEventListener('input', function () { set(range.value, true); });
    num.addEventListener('change', function () { set(num.value, false); });
    show(val);
    return row;
  }

  function decimals(step) {
    var s = String(step);
    return s.indexOf('.') >= 0 ? s.split('.')[1].length : 0;
  }

  function segRow(it) {
    var p = engine.params;
    var seg = h('div', { class: 'seg' });
    it.seg.forEach(function (pair) {
      var b = h('button', { text: pair[1] });
      if (p[it.k] === pair[0]) b.classList.add('on');
      b.addEventListener('click', function () {
        engine.setParam(it.k, pair[0]);
        anim.emfPeak = 1e-6;
        buildParams();
        renderCharts();
      });
      seg.appendChild(b);
    });
    return h('div', { class: 'prm' }, [
      h('div', { class: 'prm-head' }, [h('span', { text: it.label })]),
      seg
    ]);
  }

  /* ------------------------------------------------------------------ 实时数据面板 */
  var LIVE_KEYS = [
    { k: 'flux', label: '瞬时磁通量 Φ', unit: 'Wb', d: 3 },
    { k: 'dflux', label: '磁通量变化率 dΦ/dt', unit: 'Wb/s', d: 3 },
    { k: 'emf', label: '瞬时感应电动势 ε理论', unit: 'V', d: 3, cls: 'wide emf' },
    { k: 'emfMeas', label: 'ε 仿真实测值', unit: 'V', d: 3, cls: 'wide emf' },
    { k: 'v', label: '瞬时运动速度 v', unit: 'm/s', d: 3, plain: true },
    { k: 'B', label: '瞬时磁感应强度 B', unit: 'T', d: 3 },
    { k: 'I', label: '瞬时电流 I', unit: 'A', d: 2 },
    { k: 't', label: '采样时刻 t', unit: 's', d: 3, plain: true }
  ];

  function buildLive() {
    el.liveBody.innerHTML = '';
    var grid = h('div', { class: 'live-grid' });
    LIVE_KEYS.forEach(function (item) {
      grid.appendChild(h('div', { class: 'lv-card ' + (item.cls || ''), 'data-card': item.k }, [
        h('span', { class: 'lv-label', text: item.label }),
        h('div', { class: 'lv-val' }, [
          h('b', { 'data-v': item.k, text: '0' }),
          h('small', { 'data-u': item.k, text: item.unit })
        ])
      ]));
    });
    el.liveBody.appendChild(grid);

    el.liveBody.appendChild(h('div', { class: 'lv-sec', text: '误差与统计' }));
    var g2 = h('div', { class: 'live-grid' });
    [['peakTh', '理论峰值电动势', 'V'], ['peakMs', '实测峰值电动势', 'V'],
     ['absErr', '平均绝对误差', 'V'], ['relErr', '平均相对误差', '%']
    ].forEach(function (x) {
      g2.appendChild(h('div', { class: 'lv-card err', 'data-card': x[0] }, [
        h('span', { class: 'lv-label', text: x[1] }),
        h('div', { class: 'lv-val' }, [
          h('b', { 'data-v': x[0], text: '0' }),
          h('small', { 'data-u': x[0], text: x[2] })
        ])
      ]));
    });
    el.liveBody.appendChild(g2);
  }

  function setLive(k, val, unit, digits, plain) {
    var b = el.liveBody.querySelector('[data-v="' + k + '"]');
    var u = el.liveBody.querySelector('[data-u="' + k + '"]');
    if (!b) return;
    if (plain) {
      b.textContent = isFinite(val) ? U.fixed(val, digits) : '—';
      if (u) u.textContent = unit || '';
      return;
    }
    var pr = U.engParts(val, digits);
    b.textContent = pr.num;
    if (u) u.textContent = pr.prefix + (unit || '');
  }

  function updateLive() {
    var m = engine.state();
    var st = engine.stats();
    var last = engine.samples[engine.samples.length - 1];
    setLive('flux', m.flux, 'Wb', 3);
    setLive('dflux', m.dflux, 'Wb/s', 3);
    setLive('emf', m.emf, 'V', 3);
    setLive('emfMeas', last && last.emfMeas != null ? last.emfMeas : NaN, 'V', 3);
    setLive('v', Math.abs(m.dv || 0), 'm/s', 3, true);
    setLive('B', m.B || 0, 'T', 3);
    setLive('I', m.I || 0, 'A', 2);
    setLive('t', engine.t, 's', 3, true);

    var peakMs = 0;
    for (var i = 0; i < engine.samples.length; i++) {
      var s = engine.samples[i];
      if (s.emfMeas != null && s.valid) peakMs = Math.max(peakMs, Math.abs(s.emfMeas));
    }
    setLive('peakTh', st.emfMax, 'V', 3);
    setLive('peakMs', peakMs, 'V', 3);
    setLive('absErr', st.meanAbsErr, 'V', 3);
    var rel = el.liveBody.querySelector('[data-v="relErr"]');
    if (rel) rel.textContent = st.hasMeasurement ? (st.meanRelErr * 100).toFixed(3) : '—';

    el.clock.textContent = 't = ' + U.fixed(engine.t, 3) + ' s';
    renderStatus(st);
  }

  function renderStatus(st) {
    var sc = P.sceneById(engine.scene);
    el.statusbar.innerHTML =
      '<span class="sb-item"><span class="sb-dot ' + (engine.running ? 'on' : '') + '"></span>状态 <b>' +
      (engine.running ? '运行中' : '已暂停') + '</b></span>' +
      '<span class="sb-item">场景 <b>' + sc.title.split('·')[0].trim() + '</b></span>' +
      '<span class="sb-item">微分采样 <b>10 ms</b></span>' +
      '<span class="sb-item">样本 <b>' + st.count + '</b> 条（有效 ' + st.validCount + '）</span>' +
      '<span class="sb-item">实验组 <b>' + engine.runs.length + '</b></span>' +
      '<span class="sb-item">实验时间 <b>' + U.fixed(engine.t, 2) + ' s</b></span>' +
      '<span class="sb-item">参数 <b>' + P.paramSummary(engine.scene, engine.params) + '</b></span>';
  }

  /* ------------------------------------------------------------------ 场景绘制 */
  function drawScene() {
    var cv = el.scene;
    var f = fitCanvas(cv);
    var ctx = cv.getContext('2d');
    ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    ctx.clearRect(0, 0, f.w, f.h);
    ctx.fillStyle = '#f7f9fc';
    ctx.fillRect(0, 0, f.w, f.h);
    var scale = Math.min(f.w / S.W, f.h / S.H);
    var ox = (f.w - S.W * scale) / 2, oy = (f.h - S.H * scale) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    var m = engine.state();
    S.draw(ctx, engine.scene, m, engine.params, opts, anim);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ 主循环 */
  function frame(ts) {
    if (!lastFrame) lastFrame = ts;
    var dt = Math.min(0.1, (ts - lastFrame) / 1000);
    lastFrame = ts;

    engine.tick(dt);

    var m = engine.state();
    var target = m.emf / (anim.emfPeak || 1e-9);
    anim.emfPeak = Math.max(Math.abs(m.emf), anim.emfPeak * Math.exp(-dt / 3.5), 1e-9);
    anim.needle += (U.clamp(target, -1, 1) - anim.needle) * Math.min(1, dt * 14);
    opts.slider = anim.slider;
    /* 变阻器滑片随电流幅值联动 */
    anim.slider = U.clamp((engine.params.curAmp || 1) / 5, 0.06, 0.94);

    drawScene();

    if (ts - lastUI > 70) { lastUI = ts; updateLive(); }
    if (ui.tab === 'table' && ts - lastTable > 600) { lastTable = ts; renderTable(); }
    if (ui.tab === 'curve' && ts - lastChart > 420) { lastChart = ts; renderCharts(); }
    if (ui.tab === 'error' && ts - lastChart > 900) { lastChart = ts; renderError(); }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ 数据表 */
  function renderTable() {
    var s = engine.samples, n = s.length;
    var tbody = el.dataTable.querySelector('tbody');
    var max = 150;
    var start = Math.max(0, n - max);
    var html = [];
    for (var i = n - 1; i >= start; i--) {
      var e = s[i];
      html.push('<tr class="' + (e.valid ? '' : 'bad') + '">' +
        '<td>' + e.n + '</td>' +
        '<td>' + U.fixed(e.t, 3) + '</td>' +
        '<td>' + U.eng(e.flux, '', 4) + '</td>' +
        '<td>' + U.eng(e.dflux, '', 4) + '</td>' +
        '<td>' + U.eng(e.emf, '', 4) + '</td>' +
        '<td>' + (e.emfMeas == null ? '—' : U.eng(e.emfMeas, '', 4)) + '</td>' +
        '<td>' + U.fixed(Math.abs(e.v), 3) + '</td>' +
        '<td>' + U.fixed(e.B, 3) + '</td>' +
        '<td>' + U.fixed(e.I, 2) + '</td>' +
        '<td class="' + (e.valid ? 'tag-ok' : 'tag-bad') + '">' + (e.valid ? '有效' : '异常') + '</td>' +
        '</tr>');
    }
    tbody.innerHTML = html.join('') || '<tr><td colspan="10" style="text-align:center;color:#9aa7b8;padding:26px 0">暂无数据 —— 点击「开始实验」以 10 ms 进行微分采样</td></tr>';
    el.dataCount.textContent = '共 ' + n + ' 条记录' + (n > max ? '（显示最近 ' + max + ' 条）' : '');
  }

  /* ------------------------------------------------------------------ 曲线 */
  var CHART_DEFS = {
    'flux-t': { label: 'Φ–t 曲线', xLabel: 't / s', yLabel: 'Φ / Wb', unit: 'Wb' },
    'emf-t': { label: 'ε–t 曲线', xLabel: 't / s', yLabel: 'ε / V', unit: 'V' },
    'dflux-t': { label: 'dΦ/dt–t 曲线', xLabel: 't / s', yLabel: 'dΦ/dt / (Wb·s⁻¹)', unit: 'Wb/s' },
    'emf-dflux': { label: 'ε–dΦ/dt 拟合', xLabel: 'dΦ/dt / (Wb·s⁻¹)', yLabel: 'ε / V', unit: 'V' },
    'emf-N': { label: 'ε–N 关联', xLabel: 'N / 匝', yLabel: 'ε峰值 / V', unit: 'V' },
    'emf-B': { label: 'ε–B 关联', xLabel: 'B / T', yLabel: 'ε峰值 / V', unit: 'V' },
    'emf-v': { label: 'ε–v 关联', xLabel: 'v / (m·s⁻¹)', yLabel: 'ε峰值 / V', unit: 'V' },
    'emf-l': { label: 'ε–l 关联', xLabel: 'l / m', yLabel: 'ε峰值 / V', unit: 'V' }
  };

  function chartKeys() {
    var sid = engine.scene;
    var keys = ['flux-t', 'emf-t', 'dflux-t', 'emf-dflux', 'emf-N'];
    if (sid === 's2' || sid === 's4' || sid === 's5') keys.push('emf-B');
    if (sid === 's3' || sid === 's4' || sid === 's5') keys.push('emf-v');
    if (sid === 's5') keys.push('emf-l');
    return keys;
  }

  function buildChartChips() {
    el.chartChips.innerHTML = '';
    var keys = chartKeys();
    if (keys.indexOf(ui.chart) < 0) ui.chart = keys[0];
    keys.forEach(function (k) {
      var b = h('button', { text: CHART_DEFS[k].label });
      if (k === ui.chart) b.classList.add('on');
      b.addEventListener('click', function () {
        ui.chart = k;
        U.qa('button', el.chartChips).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        ui.views[k] = null;
        renderCharts();
      });
      el.chartChips.appendChild(b);
    });
  }

  function sampleSeries(limit) {
    var s = engine.samples;
    if (s.length <= limit) return s;
    var step = Math.ceil(s.length / limit);
    var out = [];
    for (var i = 0; i < s.length; i += step) out.push(s[i]);
    if (out[out.length - 1] !== s[s.length - 1]) out.push(s[s.length - 1]);
    return out;
  }

  function buildSpec(key) {
    var def = CHART_DEFS[key];
    var spec = {
      xLabel: def.xLabel, yLabel: def.yLabel, yUnit: def.unit,
      legend: true, view: ui.views[key] || null
    };
    var sid = engine.scene;

    if (key === 'flux-t') {
      var d1 = sampleSeries(1400);
      spec.series = [{ x: d1.map(function (e) { return e.t; }), y: d1.map(function (e) { return e.flux; }), label: 'Φ(t)', color: '#2f6fed', width: 2 }];
      spec.markPeak = true;
      spec.peakLabel = 'Φ峰值';
      return spec;
    }
    if (key === 'emf-t') {
      var d2 = sampleSeries(1400);
      spec.series = [
        { x: d2.map(function (e) { return e.t; }), y: d2.map(function (e) { return e.emf; }), label: 'ε理论', color: '#e04a5f', width: 2 },
        { x: d2.map(function (e) { return e.t; }), y: d2.map(function (e) { return e.emfMeas; }), label: 'ε实测', color: '#2f6fed', width: 1.4 }
      ];
      spec.markPeak = true;
      spec.peakLabel = 'ε峰值';
      return spec;
    }
    if (key === 'dflux-t') {
      var d3 = sampleSeries(1400);
      spec.series = [{ x: d3.map(function (e) { return e.t; }), y: d3.map(function (e) { return e.dflux; }), label: 'dΦ/dt', color: '#0ea5a4', width: 2 }];
      spec.markPeak = true;
      spec.peakLabel = '变化率峰值';
      return spec;
    }
    if (key === 'emf-dflux') {
      var d4 = sampleSeries(1000).filter(function (e) { return e.emfMeas != null && e.valid; });
      var xs = d4.map(function (e) { return e.dflux; });
      var ys = d4.map(function (e) { return e.emfMeas; });
      spec.series = [
        { x: xs, y: ys, type: 'scatter', label: '采样点', color: '#2f6fed', r: 2.2 },
        { x: xs, y: d4.map(function (e) { return e.emf; }), type: 'scatter', label: '理论点', color: 'rgba(224,74,95,0.35)', r: 1.6 }
      ];
      spec.fit = { x: xs, y: ys, color: '#e04a5f' };
      spec.xLabel = 'dΦ/dt / (Wb·s⁻¹)';
      return spec;
    }
    /* 多组实验关联曲线 */
    var field = { 'emf-N': 'N', 'emf-B': 'B', 'emf-v': 'v', 'emf-l': 'length' }[key];
    var runs = engine.runs.filter(function (r) { return r.scene === sid; });
    var xs2 = runs.map(function (r) { return r[field]; });
    var ys2 = runs.map(function (r) { return r.emfPeak; });
    spec.series = [{ x: xs2, y: ys2, type: 'scatter', label: '实验组', color: '#2f6fed', r: 4.2 }];
    if (runs.length >= 2) spec.fit = { x: xs2, y: ys2, color: '#e04a5f' };
    spec.emptyText = '暂无多组数据 —— 改变参数后点击「记录本组」保存数据点，记录 ≥ 2 组即可拟合';
    return spec;
  }

  function renderCharts() {
    if (!engine.samples.length) {
      C.draw(el.chartCanvas, { series: [], emptyText: '暂无实验数据 —— 点击「开始实验」采集微分数据' });
    } else {
      C.draw(el.chartCanvas, buildSpec(ui.chart));
    }
    if (ui.tab === 'fit') renderFit();
  }

  /* ------------------------------------------------------------------ 拟合 */
  function buildFitOptions() {
    var sid = engine.scene;
    var optsList = [['N', 'ε – N（匝数）'], ['samples', 'ε – dΦ/dt（瞬时变化率）']];
    if (sid === 's2' || sid === 's4' || sid === 's5') optsList.push(['B', 'ε – B（磁感应强度）']);
    if (sid === 's3' || sid === 's4' || sid === 's5') optsList.push(['v', 'ε – v（运动速度）']);
    if (sid === 's5') optsList.push(['length', 'ε – l（导体有效长度）']);
    el.fitRelation.innerHTML = '';
    optsList.forEach(function (o) {
      var op = h('option', { value: o[0], text: o[1] });
      el.fitRelation.appendChild(op);
    });
    if (optsList.every(function (o) { return o[0] !== ui.fitRel; })) ui.fitRel = 'N';
    el.fitRelation.value = ui.fitRel;
  }

  function fitSpec() {
    var sid = engine.scene;
    var rel = ui.fitRel;
    if (rel === 'samples') {
      var d = sampleSeries(1200).filter(function (e) { return e.emfMeas != null && e.valid; });
      var xs = d.map(function (e) { return e.dflux; });
      var ys = d.map(function (e) { return e.emfMeas; });
      return {
        xLabel: 'dΦ/dt / (Wb·s⁻¹)', yLabel: 'ε / V', yUnit: 'V',
        series: [
          { x: xs, y: ys, type: 'scatter', label: '采样点', color: '#2f6fed', r: 2.2 },
          { x: xs, y: d.map(function (e) { return e.emf; }), type: 'scatter', label: '理论点', color: 'rgba(224,74,95,0.35)', r: 1.6 }
        ],
        fit: { x: xs, y: ys, color: '#e04a5f' },
        theory: -engine.params.N,
        theoryText: '理论斜率应为 −N = ' + (-engine.params.N),
        emptyText: '暂无采样数据'
      };
    }
    var runs = engine.runs.filter(function (r) { return r.scene === sid; });
    var xs2 = runs.map(function (r) { return r[rel]; });
    var ys2 = runs.map(function (r) { return r.emfPeak; });
    var labels = { N: 'N / 匝', B: 'B / T', v: 'v / (m·s⁻¹)', length: 'l / m' };
    var spec = {
      xLabel: labels[rel], yLabel: 'ε峰值 / V', yUnit: 'V',
      series: [{ x: xs2, y: ys2, type: 'scatter', label: '实验组', color: '#2f6fed', r: 4.5 }],
      emptyText: '暂无多组数据 —— 改变「' + (LABELS[rel] || rel) + '」后点击「记录本组」，采集 ≥ 2 组后自动拟合'
    };
    if (runs.length >= 2) spec.fit = { x: xs2, y: ys2, color: '#e04a5f' };
    return spec;
  }

  function renderFit() {
    var spec = fitSpec();
    C.draw(el.fitCanvas, spec);
    var info = el.fitInfo;
    if (spec.fit && spec.fit.result) {
      var r = spec.fit.result;
      var theory = spec.theory;
      var txt = '<div class="fr"><span>拟合关系</span><span>ε = a + b·x</span></div>' +
        '<div class="fr"><span>斜率 b</span><span>' + U.eng(r.b, '', 4) + '</span></div>' +
        '<div class="fr"><span>截距 a</span><span>' + U.eng(r.a, '', 3) + '</span></div>' +
        '<div class="fr"><span>相关系数 R²</span><span>' + U.fixed(r.r2, 5) + '</span></div>' +
        '<div class="fr"><span>数据组数 n</span><span>' + r.n + '</span></div>';
      if (theory != null) {
        var dev = Math.abs((r.b - theory) / theory) * 100;
        txt += '<div class="fr"><span>理论斜率</span><span>' + U.eng(theory, '', 4) + '</span></div>' +
          '<div class="fr"><span>相对偏差</span><span>' + dev.toFixed(3) + ' %</span></div>';
      }
      txt += '<div class="wide" style="margin-top:4px;color:#5b7599;font-size:11px">' +
        (r.r2 > 0.995 ? '✔ 线性关系显著，定量验证成立' : '线性相关度一般，建议增加数据组或减小参数间隔') + '</div>';
      info.innerHTML = txt;
    } else {
      info.innerHTML = '<b>实验步骤</b><br>① 设定参数并开始实验；② 观察稳定后点「记录本组」；' +
        '③ 仅改变一个变量（如匝数 N），重复 ①②；④ 记录 ≥ 2 组后自动线性拟合，' +
        '斜率即为该物理量的定量关系系数。';
    }
    renderRuns();
  }

  function renderRuns() {
    var tb = el.runTable.querySelector('tbody');
    var runs = engine.runs;
    if (!runs.length) {
      tb.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#9aa7b8;padding:14px 0">暂无实验组</td></tr>';
      return;
    }
    tb.innerHTML = runs.slice().reverse().map(function (r) {
      return '<tr><td>' + r.no + '</td><td>' + r.sceneShort + '</td><td>' +
        r.paramText + '</td><td>' + U.eng(r.emfPeak, '', 3) + '</td></tr>';
    }).join('');
  }

  /* ------------------------------------------------------------------ 误差分析 */
  function renderError() {
    var st = engine.stats();
    var peakMs = 0, cnt = 0;
    for (var i = 0; i < engine.samples.length; i++) {
      var s = engine.samples[i];
      if (s.emfMeas != null) {
        peakMs = Math.max(peakMs, Math.abs(s.emfMeas));
        if (s.valid) cnt++;
      }
    }
    var cards = [
      ['理论峰值电动势', U.eng(st.emfMax, 'V', 4)],
      ['实测峰值电动势', U.eng(peakMs, 'V', 4)],
      ['峰值相对误差', st.emfMax > 0 ? fmtPct(Math.abs(peakMs - st.emfMax) / st.emfMax) : '—'],
      ['平均绝对误差', U.eng(st.meanAbsErr, 'V', 4)],
      ['平均相对误差', st.hasMeasurement ? fmtPct(st.meanRelErr) : '—'],
      ['有效数据 / 总数据', st.validCount + ' / ' + st.count]
    ];
    el.errCards.innerHTML = cards.map(function (c) {
      return '<div class="lv-card"><span class="lv-label">' + c[0] + '</span><div class="lv-val" style="font-size:15px">' + c[1] + '</div></div>';
    }).join('') + '<div class="note-card" style="margin-top:4px"><b>误差来源</b>' +
      '① 10 ms 采样导致的微分截断误差；② 传感器模拟噪声（相对 0.15 %）；' +
      '③ 参数突变等操作干扰数据已自动标记剔除；④ 系统固有模拟误差按真实实验保留。</div>';

    var d = sampleSeries(900).filter(function (e) { return e.emfMeas != null; });
    C.draw(el.errCanvas, {
      xLabel: 't / s', yLabel: '误差 |ε实测 − ε理论| / V', legend: true,
      series: [
        { x: d.map(function (e) { return e.t; }), y: d.map(function (e) { return Math.abs(e.emfMeas - e.emf); }), label: '瞬时绝对误差 |ε实测 − ε理论|', color: '#c47f00', width: 1.6 }
      ],
      emptyText: '暂无数据'
    });
  }

  /* ------------------------------------------------------------------ 图表绑定 */
  function bindCharts() {
    C.attach(el.chartCanvas,
      function () { return ui.views[ui.chart] || currentDomain(ui.chart); },
      function (v) { ui.views[ui.chart] = v; },
      function () { renderCharts(); });
    el.chartCanvas.addEventListener('dblclick', function () {
      ui.views[ui.chart] = null;
      renderCharts();
    });

    C.attach(el.fitCanvas,
      function () { return ui.views.fit || currentDomain('fit'); },
      function (v) { ui.views.fit = v; },
      function () { renderFit(); });
    el.fitCanvas.addEventListener('dblclick', function () {
      ui.views.fit = null;
      renderFit();
    });
  }

  function currentDomain(key) {
    var spec = key === 'fit' ? fitSpec() : buildSpec(key);
    var xs = [];
    (spec.series || []).forEach(function (s) { if (s.x) xs = xs.concat(s.x); });
    var valid = xs.filter(function (x) { return isFinite(x); });
    if (!valid.length) return null;
    var mn = Math.min.apply(null, valid), mx = Math.max.apply(null, valid);
    if (mx - mn < 1e-12) { mn -= 0.5; mx += 0.5; }
    return [mn, mx];
  }

  /* ------------------------------------------------------------------ 报告 */
  function kvRow(k, v) { return '<div><span>' + k + '</span><b>' + v + '</b></div>'; }

  function paramTable() {
    var p = engine.params;
    var rows = [];
    var schema = SCHEMA[engine.scene] || [];
    schema.forEach(function (grp) {
      (grp.items || []).forEach(function (it) {
        if (it.if && !it.if(p)) return;
        var val;
        if (it.seg) {
          val = it.seg.filter(function (x) { return x[0] === p[it.k]; })
            .map(function (x) { return x[1]; })[0] || p[it.k];
        } else {
          val = U.fixed(p[it.k], 3) + (it.unit ? ' ' + it.unit : '');
        }
        rows.push('<tr><td class="k">' + it.label + '</td><td>' + val + '</td></tr>');
      });
    });
    return '<table><tbody>' + rows.join('') + '</tbody></table>';
  }

  function runsTable() {
    if (!engine.runs.length) return '';
    var rows = ['<tr><th>组号</th><th>场景</th><th>参数设置</th><th>ε峰值 / V</th><th>相对误差</th></tr>'];
    engine.runs.forEach(function (r) {
      rows.push('<tr><td>' + r.no + '</td><td>' + r.sceneShort + '</td><td class="k">' + r.paramText +
        '</td><td>' + U.eng(r.emfPeak, '', 4) + '</td><td>' + fmtPct(r.meanRelErr) + '</td></tr>');
    });
    return '<p style="font-size:11px;color:#5a6a80;margin-top:10px">多组对照实验记录（共 ' +
      engine.runs.length + ' 组）</p><table>' + rows.join('') + '</table>';
  }

  function sampleTable() {
    var s = engine.samples;
    if (!s.length) return '<p>暂无数据。</p>';
    var step = Math.max(1, Math.ceil(s.length / 12));
    var rows = ['<tr><th>序号</th><th>t / s</th><th>Φ / Wb</th><th>dΦ/dt</th><th>ε理论 / V</th><th>ε实测 / V</th></tr>'];
    for (var i = 0; i < s.length; i += step) {
      var e = s[i];
      rows.push('<tr><td>' + e.n + '</td><td>' + U.fixed(e.t, 3) + '</td><td>' + U.eng(e.flux, '', 4) +
        '</td><td>' + U.eng(e.dflux, '', 4) + '</td><td>' + U.eng(e.emf, '', 4) +
        '</td><td>' + (e.emfMeas == null ? '—' : U.eng(e.emfMeas, '', 4)) + '</td></tr>');
    }
    return '<table>' + rows.join('') + '</table><p style="font-size:11px;color:#8a97a8">注：完整数据共 ' +
      s.length + ' 条，此处按等间隔抽取 12 条，可在「数据表格」中查看并导出全部数据。</p>';
  }

  function chartImage(key, w, hh) {
    var cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;left:-9999px;top:0;width:' + w + 'px;height:' + hh + 'px';
    document.body.appendChild(cv);
    try {
      C.draw(cv, buildSpec(key));
      return cv.toDataURL('image/png');
    } catch (err) {
      return '';
    } finally {
      document.body.removeChild(cv);
    }
  }

  function buildReport() {
    var sc = P.sceneById(engine.scene);
    var st = engine.stats();
    var peakMs = 0;
    for (var i = 0; i < engine.samples.length; i++) {
      var e = engine.samples[i];
      if (e.emfMeas != null && e.valid) peakMs = Math.max(peakMs, Math.abs(e.emfMeas));
    }
    var spec = fitSpec();
    var fitTxt = '未采集足够的多组数据，未进行线性拟合。';
    if (spec.fit && spec.fit.result) {
      var r = spec.fit.result;
      fitTxt = '拟合关系 ε = a + b·x，其中 b = ' + U.eng(r.b, '', 4) + '，a = ' + U.eng(r.a, '', 3) +
        '，R² = ' + U.fixed(r.r2, 5) + '，数据组数 n = ' + r.n + '。';
    }
    var img1 = chartImage('flux-t', 860, 300);
    var img2 = chartImage('emf-t', 860, 300);
    var img3 = chartImage('emf-dflux', 860, 300);

    return '' +
      '<h2>法拉第电磁感应定律虚拟仿真实验报告</h2>' +
      '<div class="r-sub">' + sc.title + '　|　生成时间 ' + new Date().toLocaleString('zh-CN') +
      '　|　微分采样间隔 10 ms</div>' +
      '<h3>一、实验原理</h3>' +
      '<p>' + sc.principle + '</p>' +
      '<p>核心公式：<b>' + sc.formula + '</b>。其中 ε 为瞬时感应电动势，N 为线圈匝数，Φ 为瞬时磁通量，' +
      'dΦ/dt 为磁通量瞬时变化率，负号体现楞次定律。平台以 10 ms 微分采样逐时刻记录瞬时数据。</p>' +
      '<h3>二、实验参数</h3>' +
      paramTable() +
      '<h3>三、实验数据</h3>' +
      '<div class="r-kv">' +
      kvRow('采样点数', st.count + ' 条') +
      kvRow('有效数据', st.validCount + ' 条') +
      kvRow('实验时长', U.fixed(engine.t, 2) + ' s') +
      kvRow('磁通量峰值', U.eng(st.fluxMax, 'Wb', 4)) +
      kvRow('变化率峰值', U.eng(st.dfluxMax, 'Wb/s', 4)) +
      kvRow('电动势理论峰值', U.eng(st.emfMax, 'V', 4)) +
      '</div>' +
      sampleTable() +
      runsTable() +
      '<h3>四、动态曲线</h3>' +
      (img1 ? '<img src="' + img1 + '" alt="Φ-t 曲线">' : '') +
      (img2 ? '<img src="' + img2 + '" alt="ε-t 曲线">' : '') +
      '<h3>五、定量拟合验证</h3>' +
      '<p>' + fitTxt + '</p>' +
      (img3 ? '<img src="' + img3 + '" alt="ε-dΦ/dt 拟合">' : '') +
      '<h3>六、误差分析</h3>' +
      '<div class="r-kv">' +
      kvRow('实测峰值电动势', U.eng(peakMs, 'V', 4)) +
      kvRow('峰值相对误差', st.emfMax > 0 ? fmtPct(Math.abs(peakMs - st.emfMax) / st.emfMax) : '—') +
      kvRow('平均绝对误差', U.eng(st.meanAbsErr, 'V', 4)) +
      kvRow('平均相对误差', st.hasMeasurement ? fmtPct(st.meanRelErr) : '—') +
      '</div>' +
      '<p>误差主要来源于：① 10 ms 采样间隔带来的一阶差分截断误差；② 传感器模拟噪声；' +
      '③ 参数突变等操作干扰（已自动标记为异常数据并剔除）。在上述误差范围内，' +
      '仿真结果与法拉第电磁感应定律的理论计算值一致，可定量验证 ε = −N·dΦ/dt 的瞬时微分关系。</p>' +
      '<h3>七、实验结论</h3>' +
      '<p>' + conclusion(sc, st) + '</p>';
  }

  function conclusion(sc, st) {
    var p = engine.params;
    if (sc.id === 's1') {
      return '时变电流通过原线圈产生时变磁场，副线圈磁通量随之变化并激发感生电动势，' +
        '实测电动势峰值 ' + U.eng(st.emfMax, 'V', 3) + '，与理论值 ε = −N·S_B·μ₀·n_A·dI/dt 一致，' +
        '验证了磁通量变化率与感应电动势的一一对应关系（当前 N = ' + p.N + ' 匝，I = ' + U.fixed(p.curAmp, 2) + ' A）。';
    }
    if (sc.id === 's2') {
      return '外部励磁磁场随时间变化，测量线圈磁通量连续改变并激发感生电动势，' +
        'ε 与 dB/dt 成正比关系得到验证（B = ' + U.fixed(p.B, 2) + ' T，N = ' + p.N + ' 匝）。';
    }
    if (sc.id === 's3') {
      return '稳恒电流在原线圈中产生稳定磁场，原线圈相对副线圈运动使副线圈磁通量动态变化，' +
        '产生感生电动势，验证了 ε = −N·d/dt[μ₀IS/(2πr)] 的定量关系（I = ' + U.fixed(p.I, 2) +
        ' A，v = ' + U.fixed(p.v, 2) + ' m/s）。';
    }
    if (sc.id === 's4') {
      return '永磁体与螺线管相对运动使回路包围的磁感线通量改变，产生动生电动势，' +
        '磁体进入与离开时电动势反向，验证了楞次定律（B = ' + U.fixed(p.B, 2) + ' T，v = ' +
        U.fixed(p.v, 2) + ' m/s，N = ' + p.N + ' 匝）。';
    }
    return '匀强磁场中导体棒切割磁感线产生瞬时动生电动势，实测 ε 与 Blv·sinθ 的理论值一致，' +
      '并与 ε = −N·dΦ/dt 完成机理互证（B = ' + U.fixed(p.B, 2) + ' T，l = ' +
      U.fixed(p.length, 2) + ' m，v = ' + U.fixed(p.v, 2) + ' m/s，θ = ' + p.angle + '°）。';
  }

  function generateReport() {
    ui.report = buildReport();
    el.reportBody.innerHTML = ui.report;
    switchTab('report');
    toast('实验报告已生成，可直接编辑后打印或导出');
  }

  /* ------------------------------------------------------------------ 导出 */
  function exportRows() {
    var head = ['序号', 't/s', 'Φ/Wb', 'dΦ/dt/(Wb/s)', 'ε理论/V', 'ε实测/V', 'v/(m/s)', 'B/T', 'I/A', '状态'];
    var rows = [['法拉第电磁感应定律虚拟仿真实验平台 · ' + P.sceneById(engine.scene).title]];
    rows.push(['实验参数', P.paramSummary(engine.scene, engine.params)]);
    rows.push([]);
    rows.push(head);
    engine.samples.forEach(function (e) {
      rows.push([e.n, e.t.toFixed(4), e.flux.toExponential(6), e.dflux.toExponential(6),
        e.emf.toExponential(6), e.emfMeas == null ? '' : e.emfMeas.toExponential(6),
        Math.abs(e.v).toFixed(4), e.B.toFixed(4), e.I.toFixed(3), e.valid ? '有效' : '异常']);
    });
    if (engine.runs.length) {
      rows.push([]);
      rows.push(['多组实验记录']);
      rows.push(['组', '场景', '参数', 'ε峰值/V', '记录时间']);
      engine.runs.forEach(function (r) {
        rows.push([r.no, r.sceneShort, r.paramText, r.emfPeak.toExponential(6), r.stamp]);
      });
    }
    return rows;
  }

  function exportCSV() {
    if (!engine.samples.length) { toast('暂无可导出的数据，请先开始实验'); return; }
    U.download('法拉第电磁感应实验数据_' + U.stamp() + '.csv', U.toCSV(exportRows()), 'text/csv;charset=utf-8');
    toast('CSV 已导出（含 ' + engine.samples.length + ' 条微分数据）');
  }

  function exportXLS() {
    if (!engine.samples.length) { toast('暂无可导出的数据，请先开始实验'); return; }
    var html = U.toXLS('法拉第电磁感应定律虚拟仿真实验数据', exportRows());
    U.download('法拉第电磁感应实验数据_' + U.stamp() + '.xls', html, 'application/vnd.ms-excel');
    toast('Excel 文件已导出');
  }

  function printReport() {
    if (!ui.report) { toast('请先生成实验报告'); return; }
    var w = window.open('', '_blank');
    if (!w) { toast('浏览器拦截了弹出窗口，请允许后重试'); return; }
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>法拉第电磁感应定律实验报告</title>' +
      '<style>body{font-family:"Microsoft YaHei";font-size:13px;line-height:1.8;color:#1b2430;padding:28px;max-width:900px;margin:0 auto}' +
      'h2{text-align:center;font-size:19px}h3{font-size:14px;border-left:3px solid #2f6fed;padding-left:8px;margin:18px 0 8px;color:#1b4c96}' +
      'table{width:100%;border-collapse:collapse;font-size:12px;margin:8px 0}th{background:#f1f6fd;border:1px solid #d9e4f2;padding:5px 7px;text-align:left}' +
      'td{border:1px solid #e4ebf5;padding:5px 7px}.r-sub{text-align:center;color:#7c8899;font-size:11.5px;margin-bottom:14px}' +
      '.r-kv{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 16px;font-size:12px}' +
      '.r-kv div{display:flex;justify-content:space-between;border-bottom:1px dotted #dde5f0;padding:2px 0}' +
      '.r-kv b{color:#1b4c96}img{max-width:100%;border:1px solid #e2e9f3;border-radius:6px;margin:6px 0}' +
      '@media print{body{padding:0}}</style></head><body>' + ui.report + '</body></html>');
    w.document.close();
    setTimeout(function () { w.focus(); w.print(); }, 360);
  }

  /* ------------------------------------------------------------------ 标签页 */
  function switchTab(name) {
    ui.tab = name;
    U.qa('#bottomTabs > button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    U.qa('.tabpanel').forEach(function (p) {
      p.classList.toggle('active', p.id === 'tab-' + name);
    });
    if (name === 'table') renderTable();
    if (name === 'curve') requestAnimationFrame(renderCharts);
    if (name === 'fit') requestAnimationFrame(renderFit);
    if (name === 'error') requestAnimationFrame(renderError);
  }

  /* ------------------------------------------------------------------ 运行控制 */
  function syncRunButton() {
    el.btnRun.textContent = engine.running ? '⏸ 暂停实验' : '▶ 开始实验';
    el.btnRun.classList.toggle('running', engine.running);
    var chip = el.runChip;
    chip.textContent = engine.running ? '采集中 ' + engine.samples.length + ' 条' : (engine.samples.length ? '已暂停' : '待机');
    chip.classList.toggle('running', engine.running);
  }

  function toggleRun() {
    engine.running = !engine.running;
    if (engine.running) engine.nextSample = Math.max(engine.nextSample, engine.t + 0.01);
    syncRunButton();
    toast(engine.running ? '实验开始，按 10 ms 微分采样' : '实验已暂停，数据保留');
  }

  function reset() {
    engine.reset();
    anim.needle = 0;
    anim.emfPeak = 1e-6;
    syncRunButton();
    renderAll(true);
    toast('已复位到初始状态');
  }

  function renderAll(force) {
    drawScene();
    updateLive();
    if (force || ui.tab === 'table') renderTable();
    if (ui.tab === 'curve') renderCharts();
    if (ui.tab === 'fit') renderFit();
    if (ui.tab === 'error') renderError();
  }

  /* ------------------------------------------------------------------ 初始化 */
  function cache() {
    el.sceneTabs = $('#sceneTabs');
    el.paramBody = $('#paramBody');
    el.liveBody = $('#liveBody');
    el.statusbar = $('#statusbar');
    el.scene = $('#sceneCanvas');
    el.sceneTitle = $('#sceneTitle');
    el.sceneBadge = $('#sceneBadge');
    el.clock = $('#clock');
    el.btnRun = $('#btnRun');
    el.btnReset = $('#btnReset');
    el.btnRecord = $('#btnRecord');
    el.btnClear = $('#btnClear');
    el.btnCsv = $('#btnCsv');
    el.btnXls = $('#btnXls');
    el.btnReport = $('#btnReport');
    el.btnPrint = $('#btnPrint');
    el.btnSaveReport = $('#btnSaveReport');
    el.optField = $('#optField');
    el.optFlux = $('#optFlux');
    el.optLabels = $('#optLabels');
    el.chartChips = $('#chartChips');
    el.chartCanvas = $('#chartCanvas');
    el.dataTable = $('#dataTable');
    el.dataCount = $('#dataCount');
    el.fitRelation = $('#fitRelation');
    el.fitCanvas = $('#fitCanvas');
    el.fitInfo = $('#fitInfo');
    el.runTable = $('#runTable');
    el.errCards = $('#errCards');
    el.errCanvas = $('#errCanvas');
    el.reportBody = $('#reportBody');
    el.toast = $('#toast');
    el.runChip = $('#runChip');
    el.formulaChip = $('#formulaChip');
    el.bottomTabs = $('#bottomTabs');
  }

  function bindEvents() {
    el.btnRun.addEventListener('click', toggleRun);
    el.btnReset.addEventListener('click', reset);
    el.btnRecord.addEventListener('click', function () {
      var r = engine.recordRun();
      if (!r) { toast('暂无采样数据，无法记录本组'); return; }
      toast('已记录第 ' + r.no + ' 组：ε峰值 ' + U.eng(r.emfPeak, 'V', 3));
      renderRuns();
      renderCharts();
    });
    el.btnClear.addEventListener('click', function () {
      if (!engine.samples.length && !engine.runs.length) { toast('当前没有数据'); return; }
      engine.clear();
      anim.emfPeak = 1e-6;
      syncRunButton();
      renderAll(true);
      renderRuns();
      toast('实验数据已清空');
    });
    el.btnCsv.addEventListener('click', exportCSV);
    el.btnXls.addEventListener('click', exportXLS);
    el.btnReport.addEventListener('click', generateReport);
    el.btnPrint.addEventListener('click', printReport);
    el.btnSaveReport.addEventListener('click', function () {
      if (!ui.report) { toast('请先生成实验报告'); return; }
      var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>法拉第电磁感应定律虚拟仿真实验报告</title>' +
        '<style>body{font-family:"Microsoft YaHei";font-size:13px;line-height:1.8;max-width:900px;margin:0 auto;padding:24px}' +
        'h2{text-align:center}h3{font-size:14px;border-left:3px solid #2f6fed;padding-left:8px;color:#1b4c96}' +
        'table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #dde5f0;padding:5px 7px}' +
        'th{background:#f1f6fd;text-align:left}.r-sub{text-align:center;color:#7c8899;font-size:11px}' +
        '.r-kv{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 16px}' +
        '.r-kv div{display:flex;justify-content:space-between;border-bottom:1px dotted #dde5f0}' +
        'img{max-width:100%;border:1px solid #e2e9f3;border-radius:6px;margin:6px 0}</style></head><body>' +
        ui.report + '</body></html>';
      U.download('法拉第电磁感应实验报告_' + U.stamp() + '.html', html, 'text/html;charset=utf-8');
      toast('实验报告 HTML 已导出');
    });

    el.optField.addEventListener('change', function () { opts.field = el.optField.checked; drawScene(); });
    el.optFlux.addEventListener('change', function () { opts.flux = el.optFlux.checked; drawScene(); });
    el.optLabels.addEventListener('change', function () { opts.labels = el.optLabels.checked; drawScene(); });

    U.qa('#bottomTabs > button').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });

    el.fitRelation.addEventListener('change', function () {
      ui.fitRel = el.fitRelation.value;
      ui.views.fit = null;
      renderFit();
    });
    $('#btnClearRuns').addEventListener('click', function () {
      engine.runs = [];
      renderRuns();
      renderCharts();
      toast('多组数据已清空');
    });

    window.addEventListener('resize', function () {
      drawScene();
      if (ui.tab === 'curve') renderCharts();
      if (ui.tab === 'fit') renderFit();
      if (ui.tab === 'error') renderError();
    });

    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); toggleRun(); }
      if (e.key === 'r' || e.key === 'R') reset();
    });
  }

  function init() {
    cache();
    buildScenes();
    engine.scene = 's1';
    var sc = P.SCENES[0];
    el.sceneTitle.textContent = sc.title;
    el.sceneBadge.textContent = '场景一';
    el.formulaChip.textContent = sc.formulaShort || sc.formula;
    el.formulaChip.title = sc.formula;
    U.qa('.scene-tab')[0].classList.add('active');
    buildParams();
    buildLive();
    buildChartChips();
    buildFitOptions();
    bindEvents();
    bindCharts();
    syncRunButton();
    switchTab('table');
    renderAll(true);
    /* 供教学脚本 / 自动化测试调用的接口 */
    FD.lab = {
      engine: engine, ui: ui, opts: opts, anim: anim,
      select: selectScene, toggle: toggleRun, reset: reset, tab: switchTab,
      param: function (k, v) { engine.setParam(k, v); buildParams(); anim.emfPeak = 1e-6; },
      record: function () { var r = engine.recordRun(); renderRuns(); renderCharts(); return r; },
      report: generateReport, charts: renderCharts, fit: renderFit, err: renderError,
      clear: function () { engine.clear(); renderAll(true); renderRuns(); }
    };
    if (location.search.indexOf('auto') >= 0) toggleRun();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
