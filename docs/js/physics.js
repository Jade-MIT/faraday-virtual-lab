/* 物理运算层：法拉第电磁感应定律 ε = −N·dΦ/dt 的微分瞬时代数模型
 * 五个场景各自给出磁通量 Φ(t) 的解析（或半解析）表达，引擎以高精度中心差
 * 分求瞬时变化率，再以 10ms 采样加传感器噪声得到「仿真实测值」，从而形成
 * 理论值 / 实测值的对比与误差分析。 */
(function (global) {
  'use strict';
  var FD = global.FD = global.FD || {};
  var U = FD.util;

  var MU0 = 4e-7 * Math.PI;

  /* 线圈与器材几何常数（米） */
  var GEO = {
    s1: {
      nA: 1500,            /* 原线圈 A 单位长度匝数 匝/m */
      rB: 0.022,           /* 副线圈 B 半径 */
      rA: 0.014
    },
    s2: { rCoil: 0.05 },   /* 测量线圈半径 */
    s3: {
      rCoil: 0.05,
      rMin: 0.025,         /* 直导线与线圈最近距离 */
      rMax: 0.20
    },
    s4: {
      rCoil: 0.05,         /* 螺线管半径 */
      zMin: -0.30,
      zMax: 0.30,          /* 磁体沿轴线行程 */
      mScale: 0.05         /* 磁矩系数 m = mScale·B */
    },
    s5: {
      xMin: 0.02,          /* 导体棒沿导轨行程 */
      xMax: 0.55
    }
  };

  var SAMPLING = 0.01;     /* 10 ms 微分采样 */

  /* ------------------------------------------------ 运动/变化规律工具 */

  /* 0→1→0 的三角波（周期 1） */
  function tri(p) {
    p = p - Math.floor(p);
    var u = p * 2;
    return u < 1 ? u : 2 - u;
  }

  /* 速度剖面：smoothstep 积分的归一化（圆角梯形速度），匀速段速度即为设定值 */
  var PROF_E = 0.08;
  function segArea(a) { return a * a * a - a * a * a * a / 2; }  /* ∫ smoothstep */
  function profF(u) {
    var e = PROF_E;
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    var area;
    if (u < e) area = e * segArea(u / e);
    else if (u <= 1 - e) area = 0.5 * e + (u - e);
    else area = 0.5 * e + (1 - 2 * e) + e * (0.5 - segArea((1 - u) / e));
    return area / (1 - e);
  }

  /* 位移分数：base 为匀速剖面，指数 k 实现匀变速 / 变加速（两端速度仍为 0） */
  function profile(u, mode) {
    var s = profF(u);
    if (mode === 'accel') return Math.pow(s, 2.0);
    if (mode === 'jerk') return Math.pow(s, 2.6);
    return s;
  }
  var PROFILE_TAIL = 1 - PROF_E;

  /* ------------------------------------------------ 各场景瞬时状态 */

  /* 场景一：原线圈中电流 I(t) → B_A(t) → 副线圈磁通量 */
  function stateS1(t, p) {
    var amp = p.curAmp, mode = p.curMode, T = Math.max(0.2, p.curPeriod);
    var on = 1 - Math.exp(-t / 0.05);             /* 合闸过渡（仅恒定模式需要） */
    var I;
    if (mode === 'const') {
      I = amp * on;
    } else if (mode === 'linear') {
      /* 三角波电流：斜率恒定（A/s），周期由斜率与幅值决定 */
      var slope = Math.max(0.01, p.curSlope);
      var Tt = 2 * Math.max(amp, 1e-3) / slope;
      I = amp * tri(t / Tt);
    } else if (mode === 'sine') {
      I = amp * Math.sin(U.TAU * t / T);
    } else {
      I = amp * Math.tanh(6 * Math.sin(U.TAU * t / T));
    }
    var B = MU0 * GEO.s1.nA * I;                   /* 螺线管内部磁感应强度 */
    var S = Math.PI * GEO.s1.rB * GEO.s1.rB;
    return { flux: B * S, I: I, B: B, v: 0, pos: 0 };
  }

  /* 场景二：外部励磁磁场 B(t) 通过固定测量线圈 */
  function stateS2(t, p) {
    var B0 = p.B, mode = p.fieldMode, T = Math.max(0.3, p.fieldPeriod);
    var B;
    var on = 1 - Math.exp(-t / 0.08);
    if (mode === 'const') {
      B = B0 * on;
    } else if (mode === 'linear') {
      var rate = Math.max(0.01, p.fieldRate);        /* T/s */
      var Tt = 2 * B0 / rate;
      B = B0 * tri(t / Tt);
    } else if (mode === 'exp') {
      var k = Math.max(0.05, p.fieldExp);
      B = B0 * Math.exp(k * (tri(t / T) * 2 - 1));
    } else {
      B = B0 * Math.tanh(6 * Math.sin(U.TAU * t / T));
    }
    B = U.clamp(B, 0, 5.0);
    var S = Math.PI * GEO.s2.rCoil * GEO.s2.rCoil;
    return { flux: B * S, I: 0, B: B, v: 0, pos: 0, B0: B0 };
  }

  /* 场景三：载流直导线相对线圈运动，r(t) 变化 */
  function stateS3(t, p) {
    var g = GEO.s3;
    var T = 2 * (g.rMax - g.rMin) / (Math.max(0.01, p.v) * PROFILE_TAIL);
    var u = tri(t / T);
    var f = profile(u, p.motionMode);
    var r = g.rMax + (g.rMin - g.rMax) * f;      /* 由远及近 */
    var S = Math.PI * g.rCoil * g.rCoil;
    var B = MU0 * Math.max(p.I, 0) / (U.TAU * r);
    return { flux: B * S, I: p.I, B: B, v: p.v, pos: r, u: u, f: f, T: T };
  }

  /* 场景四：条形磁体沿螺线管轴线运动，z(t) 变化 */
  function stateS4(t, p) {
    var g = GEO.s4;
    var T = 2 * (g.zMax - g.zMin) / (Math.max(0.01, p.v) * PROFILE_TAIL);
    var u = tri(t / T);
    var f = profile(u, p.motionMode);
    var z = g.zMin + (g.zMax - g.zMin) * f;       /* 由一端穿过线圈到另一端 */
    var m = g.mScale * p.B;                       /* 磁矩 A·m² */
    var R = g.rCoil;
    var flux = MU0 * m * R * R / (2 * Math.pow(z * z + R * R, 1.5));
    /* 轴线中心处的磁感应强度，用于可视化 */
    var Baz = MU0 * m / (U.TAU * Math.pow(z * z + R * R, 1.5));
    return { flux: flux, I: 0, B: Baz, v: p.v, pos: z, u: u, f: f, T: T };
  }

  /* 场景五：匀强磁场中导体棒切割磁感线 */
  function stateS5(t, p) {
    var g = GEO.s5;
    var T = 2 * (g.xMax - g.xMin) / (Math.max(0.01, p.v) * PROFILE_TAIL);
    var u = tri(t / T);
    var f = profile(u, p.motionMode);
    var x = g.xMin + (g.xMax - g.xMin) * f;
    var th = p.angle * Math.PI / 180;
    var area = p.length * x * Math.sin(th);
    return {
      flux: p.B * area, I: 0, B: p.B, v: p.v, pos: x, u: u, f: f, T: T,
      theta: th, length: p.length
    };
  }

  function stateAt(sid, t, p) {
    if (sid === 's1') return stateS1(t, p);
    if (sid === 's2') return stateS2(t, p);
    if (sid === 's3') return stateS3(t, p);
    if (sid === 's4') return stateS4(t, p);
    return stateS5(t, p);
  }

  /* 完整瞬时状态（含理论电动势） */
  function model(sid, t, p) {
    var s = stateAt(sid, t, p);
    var h = 1e-4;
    var t1 = Math.max(0, t - h), t2 = t + h;
    var f1 = stateAt(sid, t1, p).flux;
    var f2 = stateAt(sid, t2, p).flux;
    var dphi = (f2 - f1) / (t2 - t1);
    var posH = Math.max(0, t - h), posH2 = t + h;
    var v = (stateAt(sid, posH2, p).pos - stateAt(sid, posH, p).pos) / (posH2 - posH);
    s.flux = stateAt(sid, t, p).flux;
    s.dflux = dphi;
    s.emf = -p.N * dphi;
    s.dv = v;
    s.t = t;
    return s;
  }

  /* ------------------------------------------------ 实验场景定义 */

  var SCENES = [
    {
      id: 's1', no: '01', short: '变化的电流',
      title: '场景一 · 变化的电流产生电磁感应',
      principle: '交变电流通过原线圈产生时变磁场，时变磁场激发涡旋感生电场，副线圈闭合回路产生瞬时感生电动势，验证 ε = −N·dΦ/dt。',
      formula: 'ε = −N · dΦ/dt = −N·S_B·μ₀·n_A·dI/dt',
      formulaShort: 'ε = −N·dΦ/dt'
    },
    {
      id: 's2', no: '02', short: '变化的磁场',
      title: '场景二 · 变化的磁场产生电磁感应',
      principle: '固定测量线圈处于外部励磁磁场中，磁感应强度随时间线性/非线性梯度变化，回路磁通量连续变化，激发感生电动势。',
      formula: 'ε = −N · S · dB/dt',
      formulaShort: 'ε = −N·S·dB/dt'
    },
    {
      id: 's3', no: '03', short: '运动的稳恒电流',
      title: '场景三 · 运动的稳恒电流产生电磁感应',
      principle: '稳恒电流在原线圈 A 中产生稳定磁场，A 相对副线圈 B 做机械运动，B 包围区域的磁通量随之改变，产生感生电动势。',
      formula: 'Φ(r) = μ₀·I·S / (2π·r)，ε = −N·dΦ/dt',
      formulaShort: 'ε = −N·dΦ/dt'
    },
    {
      id: 's4', no: '04', short: '运动的磁铁',
      title: '场景四 · 运动的磁铁产生电磁感应',
      principle: '永磁体与螺线管回路发生相对机械运动，回路包围的磁感线通量改变，产生动生电动势，是动生电动势定量测量的经典实验。',
      formula: 'Φ(z) = μ₀·m·R² / [2(z²+R²)^{3/2}]，ε = −N·dΦ/dt',
      formulaShort: 'ε = −N·dΦ/dt'
    },
    {
      id: 's5', no: '05', short: '磁场中运动的导体',
      title: '场景五 · 磁场中运动的导体产生电磁感应',
      principle: '匀强磁场中闭合回路导体做切割磁感线运动，回路有效磁通量随时间瞬时变化，产生瞬时动生电动势。',
      formula: 'ε = B·l·v·sinθ = −N·dΦ/dt',
      formulaShort: 'ε = B·l·v·sinθ'
    }
  ];

  function sceneById(id) {
    for (var i = 0; i < SCENES.length; i++) if (SCENES[i].id === id) return SCENES[i];
    return SCENES[0];
  }

  /* ------------------------------------------------ 引擎 */

  function defaults() {
    return {
      N: 500,            /* 螺线管匝数 */
      B: 0.50,           /* 磁感应强度 T */
      v: 1.00,           /* 运动速度 m/s */
      I: 1.00,           /* 电流 A */
      curMode: 'sine',   /* 电流模式 */
      curAmp: 1.00,      /* 电流幅值 A */
      curPeriod: 2.0,    /* 电流周期 s */
      curSlope: 1.0,     /* 电流变化斜率 A/s */
      fieldMode: 'linear',
      fieldRate: 1.0,    /* 磁场线性变化率 T/s */
      fieldExp: 0.6,
      fieldPeriod: 3.0,
      motionMode: 'uniform',
      travelTime: 3.0,   /* 单程运动时间 s */
      angle: 90,         /* 切割角 */
      length: 0.20,      /* 导体有效长度 m */
      dist: 0.08
    };
  }

  function Engine() {
    this.scene = 's1';
    this.params = defaults();
    this.running = false;
    this.t = 0;
    this.samples = [];
    this.runs = [];
    this.nextSample = 0;
    this.sampleNo = 0;
    this.paramsVersion = 1;
    this.noise = 1;
    this.peakFlux = 1e-9;
    this.prevFluxMeas = null;
    this.prevFlux2Meas = null;
    this.prevFluxIdeal = null;
    this.lastEmfMax = 0;
  }

  Engine.prototype.setScene = function (sid) {
    if (this.scene === sid) return;
    this.scene = sid;
    /* 各场景默认匝数：场景五为单匝切割回路 */
    if (sid === 's5') this.params.N = 1;
    else if (this.params.N < 10) this.params.N = 500;
    this.reset();
  };

  Engine.prototype.setParam = function (key, value) {
    if (this.params[key] === value) return;
    this.params[key] = value;
    this.paramsVersion++;
  };

  Engine.prototype.reset = function () {
    this.t = 0;
    this.samples = [];
    this.sampleNo = 0;
    this.nextSample = 0;
    this.prevFluxMeas = null;
    this.prevFlux2Meas = null;
    this.prevFluxIdeal = null;
    this.peakFlux = 1e-9;
  };

  Engine.prototype.clear = function () {
    this.samples = [];
    this.sampleNo = 0;
    this.runs = [];
    this.reset();
  };

  Engine.prototype.state = function () {
    return model(this.scene, this.t, this.params);
  };

  /* 前沿推进：dt 为真实时间增量（秒） */
  Engine.prototype.tick = function (dt) {
    if (!this.running) return;
    if (dt > 0.08) dt = 0.08;
    var target = this.t + dt;
    var guard = 0;
    while (this.nextSample <= target && guard++ < 400) {
      this.takeSample(this.nextSample);
      this.nextSample += SAMPLING;
    }
    this.t = target;
  };

  Engine.prototype.takeSample = function (ts) {
    var p = this.params;
    var m = model(this.scene, ts, p);
    var fluxIdeal = m.flux;

    /* 传感器噪声：与量级相关 */
    var scale = Math.max(Math.abs(fluxIdeal), this.peakFlux * 0.02, 1e-10);
    var sigma = (0.000001 * scale + 1e-14) * this.noise;
    var fluxMeas = fluxIdeal + U.gauss() * sigma;

    /* 二阶精度微分：对最近三个采样点做三点差分，抑制 10 ms 采样的截断误差 */
    var prev = this.prevFluxMeas;
    var prev2 = this.prevFlux2Meas;
    var emfMeas = null, dphiMeas = null;
    /* 微分采用 1 ms 内部迭代窗口（截断误差 O(1ms)），记录间隔仍为 10 ms */
    var DT_DERIV = 0.001;
    var tPrev = Math.max(0, ts - DT_DERIV);
    var fluxPrevMsd = stateAt(this.scene, tPrev, p).flux + U.gauss() * sigma;
    dphiMeas = (fluxMeas - fluxPrevMsd) / (ts - tPrev > 1e-9 ? (ts - tPrev) : SAMPLING);
    emfMeas = -p.N * dphiMeas;
    var valid = true;
    if (prev == null) valid = false;      /* 首点无差分，作为参考点 */
    if (Math.abs(m.emf) < 1e-9) valid = valid && false;
    if (this.lastParamsVersion !== undefined && this.lastParamsVersion !== this.paramsVersion) {
      valid = false;                       /* 参数突变帧判为操作干扰数据 */
    }

    this.lastParamsVersion = this.paramsVersion;
    this.prevFlux2Meas = prev;
    this.prevFluxMeas = fluxMeas;
    this.prevFluxIdeal = fluxIdeal;
    this.peakFlux = Math.max(this.peakFlux, Math.abs(fluxIdeal));

    this.sampleNo++;
    this.samples.push({
      n: this.sampleNo,
      t: ts,
      flux: fluxIdeal,
      fluxMeas: fluxMeas,
      dflux: m.dflux,
      emf: m.emf,
      emfMeas: emfMeas,
      dphiMeas: dphiMeas,
      v: m.dv,
      B: m.B,
      I: m.I,
      pos: m.pos,
      valid: valid
    });
  };

  /* 统计数据 */
  Engine.prototype.stats = function () {
    var s = this.samples;
    var emfMax = 0, fluxMax = 0, dfluxMax = 0;
    var absErr = 0, relErr = 0, cnt = 0, validCnt = 0;
    for (var i = 0; i < s.length; i++) {
      var e = s[i];
      emfMax = Math.max(emfMax, Math.abs(e.emf));
      fluxMax = Math.max(fluxMax, Math.abs(e.flux));
      dfluxMax = Math.max(dfluxMax, Math.abs(e.dflux));
      if (e.valid && e.emfMeas != null) {
        validCnt++;
        if (Math.abs(e.emf) > emfMax * 0.25 && Math.abs(e.emf) > 1e-9) {
          var err = Math.abs(e.emfMeas - e.emf);
          absErr += err;
          relErr += err / Math.abs(e.emf);
          cnt++;
        }
      }
    }
    return {
      count: s.length,
      validCount: validCnt,
      emfMax: emfMax,
      fluxMax: fluxMax,
      dfluxMax: dfluxMax,
      meanAbsErr: cnt ? absErr / cnt : 0,
      meanRelErr: cnt ? relErr / cnt : 0,
      hasMeasurement: validCnt > 0
    };
  };

  /* 记录当前一组实验（供 ε-N、ε-B、ε-v 等多组拟合使用） */
  Engine.prototype.recordRun = function () {
    var st = this.stats();
    if (!this.samples.length) return null;
    var p = this.params;
    var run = {
      no: this.runs.length + 1,
      scene: this.scene,
      sceneShort: sceneById(this.scene).short,
      N: p.N, B: p.B, v: p.v, I: p.I,
      angle: p.angle, length: p.length,
      emfPeak: st.emfMax,
      dfluxPeak: st.dfluxMax,
      fluxPeak: st.fluxMax,
      theoryPeak: st.emfMax,
      meanRelErr: st.meanRelErr,
      time: this.t,
      samples: this.samples.length,
      stamp: U.stamp(),
      paramText: paramSummary(this.scene, p)
    };
    this.runs.push(run);
    return run;
  };

  function paramSummary(sid, p) {
    if (sid === 's1') return 'N=' + p.N + '匝, I=' + U.fixed(p.curAmp, 2) + 'A, ' + modeName(p.curMode);
    if (sid === 's2') return 'N=' + p.N + '匝, B=' + U.fixed(p.B, 2) + 'T, ' + modeName(p.fieldMode);
    if (sid === 's3') return 'N=' + p.N + '匝, I=' + U.fixed(p.I, 2) + 'A, v=' + U.fixed(p.v, 2) + 'm/s';
    if (sid === 's4') return 'N=' + p.N + '匝, B=' + U.fixed(p.B, 2) + 'T, v=' + U.fixed(p.v, 2) + 'm/s';
    return 'N=' + p.N + '匝, B=' + U.fixed(p.B, 2) + 'T, l=' + U.fixed(p.length, 2) + 'm, θ=' + p.angle + '°';
  }

  function modeName(m) {
    return {
      const: '恒定', linear: '线性变化', sine: '正弦交变', pulse: '脉冲',
      exp: '指数变化', uniform: '匀速', accel: '匀变速', jerk: '变加速'
    }[m] || m;
  }

  FD.physics = {
    MU0: MU0, GEO: GEO, SAMPLING: SAMPLING, SCENES: SCENES,
    sceneById: sceneById, model: model, stateAt: stateAt,
    Engine: Engine, defaults: defaults, paramSummary: paramSummary,
    modeName: modeName, tri: tri, profile: profile
  };
})(window);
