/**
 * 組み合わせ数 nCk を計算する関数
 * 階乗によるオーバーフローを防ぐため、乗除算を1ステップずつ交互に実行します。
 */
function combinations(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  if (k > n / 2) k = n - k;

  let result = 1;
  for (let i = 1; i <= k; i++) {
    result = (result * (n - i + 1)) / i;
  }
  return result;
}

/**
 * シャクドウ1回あたりの成功確率 p を厳密計算する関数
 * @param {'1axis'|'2axis'} mode - 1軸または2軸
 * @param {number} x - 引く手札枚数 X
 * @param {number} k1 - 軸①の枚数
 * @param {number} k2 - 軸②の枚数（1軸時は無視）
 * @param {number} m - ハズレカードの枚数
 * @returns {number|null} 成功確率 p (0〜1)、または条件不正(N < X)時 null
 */
function calcSingleSuccessProb(mode, x, k1, k2, m) {
  const effectiveK2 = mode === '2axis' ? k2 : 0;
  const n = k1 + effectiveK2 + m;

  if (n < x || x <= 0) {
    return null;
  }

  const totalWays = combinations(n, x);
  if (totalWays === 0) return null;

  let successWays = 0;

  if (mode === '1axis') {
    const maxA = Math.min(k1, x);
    for (let a = 4; a <= maxA; a++) {
      const c = x - a;
      if (c >= 0 && c <= m) {
        successWays += combinations(k1, a) * combinations(m, c);
      }
    }
  } else {
    const maxA = Math.min(k1, x);
    for (let a = 0; a <= maxA; a++) {
      const maxB = Math.min(k2, x - a);
      for (let b = 0; b <= maxB; b++) {
        const c = x - a - b;
        if (c >= 0 && c <= m) {
          if (a >= 4 || b >= 4) {
            successWays += combinations(k1, a) * combinations(k2, b) * combinations(m, c);
          }
        }
      }
    }
  }

  const p = successWays / totalWays;
  return Math.max(0, Math.min(1, p));
}

// 初期状態定義
const DEFAULT_STATE = {
  mode: '1axis',
  x: 8,
  '1axis': { k1: 16, m: 9 },
  '2axis': { k1: 21, k2: 10, m: 9 },
  graphMode: 'fix-cards', // 'fix-cards' | 'fix-hand'
  graphMetric: 'p4'       // 'p4' | 'p1'
};

const state = {
  mode: DEFAULT_STATE.mode,
  x: DEFAULT_STATE.x,
  '1axis': { ...DEFAULT_STATE['1axis'] },
  '2axis': { ...DEFAULT_STATE['2axis'] },
  graphMode: DEFAULT_STATE.graphMode,
  graphMetric: DEFAULT_STATE.graphMetric,
  selectedGraphIndex: null
};

// DOM要素キャッシュ
const el = {
  tab1Axis: document.getElementById('tab-1axis'),
  tab2Axis: document.getElementById('tab-2axis'),
  resetBtn: document.getElementById('reset-btn'),

  inputX: document.getElementById('input-x'),
  sliderX: document.getElementById('slider-x'),
  handPresets: document.querySelectorAll('.hand-preset'),

  inputK1: document.getElementById('input-k1'),
  sliderK1: document.getElementById('slider-k1'),
  k1ShareText: document.getElementById('k1-share-text'),

  controlK2Box: document.getElementById('control-k2-box'),
  inputK2: document.getElementById('input-k2'),
  sliderK2: document.getElementById('slider-k2'),
  syncK2Btn: document.getElementById('sync-k2-btn'),

  inputM: document.getElementById('input-m'),
  sliderM: document.getElementById('slider-m'),
  mLimitHint: document.getElementById('m-limit-hint'),

  totalNVal: document.getElementById('total-n-val'),
  dudRatioVal: document.getElementById('dud-ratio-val'),
  statusBadge: document.getElementById('status-badge'),

  kpiP4Int: document.getElementById('kpi-p4-int'),
  kpiP4Dec: document.getElementById('kpi-p4-dec'),
  kpiP1: document.getElementById('kpi-p1'),
  kpiEv: document.getElementById('kpi-ev'),
  kpiP3Plus: document.getElementById('kpi-p3plus'),

  tacDudProb: document.getElementById('tac-dud-prob'),
  tacDudDelta: document.getElementById('tac-dud-delta'),
  tacHandProb: document.getElementById('tac-hand-prob'),
  tacHandDelta: document.getElementById('tac-hand-delta'),

  distList: document.getElementById('dist-list'),

  graphFixSummary: document.getElementById('graph-fix-summary'),
  graphTabCards: document.getElementById('graph-tab-cards'),
  graphTabHand: document.getElementById('graph-tab-hand'),
  graphMetricBtns: document.querySelectorAll('.graph-metric-btn'),
  graphReadout: document.getElementById('graph-readout'),
  probChartSvg: document.getElementById('prob-chart-svg'),

  formulaLiveBox: document.getElementById('formula-live-box'),
  stepBtns: document.querySelectorAll('.step-btn')
};

/**
 * 現在のモードの入力値をクランプして更新
 */
function updateValues(patch) {
  if (patch.x !== undefined && Number.isFinite(patch.x)) {
    state.x = Math.max(1, Math.min(9, Math.floor(patch.x)));
  }
  const current = state[state.mode];
  if (patch.k1 !== undefined && Number.isFinite(patch.k1)) {
    current.k1 = Math.max(0, Math.min(40, Math.floor(patch.k1)));
  }
  if (patch.k2 !== undefined && Number.isFinite(patch.k2) && state.mode === '2axis') {
    current.k2 = Math.max(0, Math.min(40, Math.floor(patch.k2)));
  }
  if (patch.m !== undefined && Number.isFinite(patch.m)) {
    current.m = Math.max(0, Math.min(40, Math.floor(patch.m)));
  }
  state.selectedGraphIndex = null;
}

/**
 * 画面全体の再計算と描画更新
 */
function render() {
  const mode = state.mode;
  const x = state.x;
  const { k1, m } = state[mode];
  const k2 = mode === '2axis' ? state['2axis'].k2 : 0;
  const n = k1 + k2 + m;

  // 1. タブと2軸入力欄の表示切替
  const is2Axis = mode === '2axis';
  el.tab1Axis.classList.toggle('active', !is2Axis);
  el.tab1Axis.setAttribute('aria-selected', String(!is2Axis));
  el.tab2Axis.classList.toggle('active', is2Axis);
  el.tab2Axis.setAttribute('aria-selected', String(is2Axis));
  el.controlK2Box.classList.toggle('hidden', !is2Axis);

  // 2. 入力フィールドとスライダー同期
  el.inputX.value = x;
  el.sliderX.value = x;
  el.handPresets.forEach((btn) => {
    btn.classList.toggle('active-pill', Number(btn.dataset.x) === x);
  });

  el.inputK1.value = k1;
  el.sliderK1.value = k1;
  const k1Share = n > 0 ? ((k1 / n) * 100).toFixed(1) : '0.0';
  el.k1ShareText.textContent = `構成比: ${k1Share}%`;

  if (is2Axis) {
    el.inputK2.value = k2;
    el.sliderK2.value = k2;
  }

  el.inputM.value = m;
  el.sliderM.value = m;

  const detLimit = is2Axis ? x - 7 : x - 4;
  el.mLimitHint.textContent = detLimit >= 0
    ? `確定ライン: ${detLimit}枚以下`
    : `確定ライン: なし（${is2Axis ? 'X≥7' : 'X≥4'}必要）`;

  // 3. サマリー表示
  el.totalNVal.textContent = `${n} 枚`;
  const qPct = n > 0 ? ((m / n) * 100).toFixed(1) : '0.0';
  el.dudRatioVal.textContent = `${qPct}%`;

  // 4. 確率計算
  const p1 = calcSingleSuccessProb(mode, x, k1, k2, m);

  if (p1 === null) {
    el.statusBadge.className = 'status-badge warning';
    el.statusBadge.textContent = `⚠ 戻し後総数 N（${n}枚）が手札枚数 X（${x}枚）未満のため計算できません`;

    el.kpiP4Int.textContent = '--';
    el.kpiP4Dec.textContent = '.-';
    el.kpiP1.textContent = '--.-%';
    el.kpiEv.textContent = '--.- 点';
    el.kpiP3Plus.textContent = '--.-%';

    el.tacDudProb.textContent = '--.-%';
    el.tacDudDelta.className = 'delta-pill neutral num';
    el.tacDudDelta.textContent = '—';
    el.tacHandProb.textContent = '--.-%';
    el.tacHandDelta.className = 'delta-pill neutral num';
    el.tacHandDelta.textContent = '—';

    renderDistribution(null);
    renderGraph(mode, x, k1, k2, m, n);
    renderFormula(mode, x, k1, k2, m, n, null);
    return;
  }

  const p4 = Math.pow(p1, 4);
  const p3 = 4 * Math.pow(p1, 3) * (1 - p1);
  const p3Plus = Math.min(1, p4 + p3);
  const ev = 16 * p1;

  if (p1 >= 1 - 1e-12) {
    el.statusBadge.className = 'status-badge deterministic';
    el.statusBadge.textContent = '✓ 確定16点ライン（4回全成功 100.0%）';
  } else if (p1 <= 1e-12) {
    el.statusBadge.className = 'status-badge warning';
    el.statusBadge.textContent = '✕ 成功確率 0%（手札内に4枚揃いません）';
  } else if (detLimit >= 0) {
    const diff = m - detLimit;
    el.statusBadge.className = 'status-badge pending';
    el.statusBadge.textContent = `確定ライン（ハズレ${detLimit}枚以下）まで あと ${diff} 枚`;
  } else {
    el.statusBadge.className = 'status-badge pending';
    el.statusBadge.textContent = `手札${x}枚では確定ラインなし（${is2Axis ? 'X≥7' : 'X≥4'}で確定圏あり）`;
  }

  const p4Str = (p4 * 100).toFixed(2);
  const [intPart, decPart] = p4Str.split('.');
  el.kpiP4Int.textContent = intPart;
  el.kpiP4Dec.textContent = `.${decPart}`;
  el.kpiP1.textContent = `${(p1 * 100).toFixed(2)}%`;
  el.kpiEv.textContent = `${ev.toFixed(2)} 点`;
  el.kpiP3Plus.textContent = `${(p3Plus * 100).toFixed(2)}%`;

  renderTacticalComparison(mode, x, k1, k2, m, n, p4);
  renderDistribution(p1);
  renderGraph(mode, x, k1, k2, m, n);
  renderFormula(mode, x, k1, k2, m, n, p1);
}

/**
 * 実戦判断サポート（ハズレ-1枚 / 手札-1枚）の差分カードを更新
 */
function renderTacticalComparison(mode, x, k1, k2, m, n, baseP4) {
  if (m <= 0) {
    el.tacDudProb.textContent = 'ハズレ0枚';
    el.tacDudDelta.className = 'delta-pill neutral num';
    el.tacDudDelta.textContent = '上限';
  } else if (n - 1 < x) {
    el.tacDudProb.textContent = '山札不足';
    el.tacDudDelta.className = 'delta-pill neutral num';
    el.tacDudDelta.textContent = 'N−1 < X';
  } else {
    const pNext = calcSingleSuccessProb(mode, x, k1, k2, m - 1);
    const p4Next = Math.pow(pNext, 4);
    const deltaPt = (p4Next - baseP4) * 100;
    el.tacDudProb.textContent = `${(p4Next * 100).toFixed(2)}%`;
    applyDeltaBadge(el.tacDudDelta, deltaPt);
  }

  if (x <= 1) {
    el.tacHandProb.textContent = '手札1枚';
    el.tacHandDelta.className = 'delta-pill neutral num';
    el.tacHandDelta.textContent = '下限';
  } else {
    const pNext = calcSingleSuccessProb(mode, x - 1, k1, k2, m);
    const p4Next = Math.pow(pNext, 4);
    const deltaPt = (p4Next - baseP4) * 100;
    el.tacHandProb.textContent = `${(p4Next * 100).toFixed(2)}%`;
    applyDeltaBadge(el.tacHandDelta, deltaPt);
  }
}

function applyDeltaBadge(badgeEl, deltaPt) {
  const rounded = Number(deltaPt.toFixed(1));
  if (rounded > 0) {
    badgeEl.className = 'delta-pill pos num';
    badgeEl.textContent = `+${rounded.toFixed(1)}pt`;
  } else if (rounded < 0) {
    badgeEl.className = 'delta-pill neg num';
    badgeEl.textContent = `${rounded.toFixed(1)}pt`;
  } else {
    badgeEl.className = 'delta-pill neutral num';
    badgeEl.textContent = '±0.0pt';
  }
}

/**
 * 0〜4回成功（0〜16点）の分布バーを描画
 */
function renderDistribution(p1) {
  const counts = [4, 3, 2, 1, 0];
  const binomCoeff = [1, 4, 6, 4, 1];

  if (p1 === null) {
    el.distList.innerHTML = counts.map((k) => `
      <div class="dist-row">
        <div class="dist-meta">
          <div class="dist-left">
            <span class="dmg-tag">${k}回 (${k * 4}点)</span>
            <span class="dist-pct num">--.-%</span>
          </div>
          <span class="dist-cum num">—</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width: 0%"></div></div>
      </div>
    `).join('');
    return;
  }

  let cumulative = 0;
  const rowsHtml = counts.map((k, idx) => {
    const prob = binomCoeff[idx] * Math.pow(p1, k) * Math.pow(1 - p1, 4 - k);
    const safeProb = Math.max(0, Math.min(1, prob));
    cumulative = Math.min(1, cumulative + safeProb);

    const pct = safeProb * 100;
    const cumPct = cumulative * 100;

    let tagClass = 'dmg-tag';
    let fillClass = 'bar-fill';
    if (k === 4) {
      tagClass += ' top-tier';
      fillClass += ' gold';
    } else if (k === 3) {
      tagClass += ' mid-tier';
    } else if (k === 0) {
      fillClass += ' muted';
    }

    const cumLabel = k === 0
      ? '全体: 100.0%'
      : `${k * 4}点以上: ${cumPct.toFixed(2)}%`;

    return `
      <div class="dist-row">
        <div class="dist-meta">
          <div class="dist-left">
            <span class="${tagClass} num">${k}回 (${k * 4}点)</span>
            <span class="dist-pct num">${pct.toFixed(2)}%</span>
          </div>
          <span class="dist-cum num">${cumLabel}</span>
        </div>
        <div class="bar-track">
          <div class="${fillClass}" style="width: ${pct > 0 ? Math.max(pct, 0.8) : 0}%"></div>
        </div>
      </div>
    `;
  }).join('');

  el.distList.innerHTML = rowsHtml;
}

/**
 * 確率推移グラフ（SVG折れ線＋エリアチャート）を描画
 */
function renderGraph(mode, x, k1, k2, m, n) {
  const isFixCards = state.graphMode === 'fix-cards';
  const is2Axis = mode === '2axis';
  const metric = state.graphMetric;

  // タブ・ボタン状態更新
  el.graphTabCards.classList.toggle('active', isFixCards);
  el.graphTabCards.setAttribute('aria-selected', String(isFixCards));
  el.graphTabHand.classList.toggle('active', !isFixCards);
  el.graphTabHand.setAttribute('aria-selected', String(!isFixCards));

  el.graphMetricBtns.forEach((btn) => {
    btn.classList.toggle('active-pill', btn.dataset.metric === metric);
  });

  // 固定条件ラベル生成
  const cardsText = is2Axis ? `軸① ${k1}枚 / 軸② ${k2}枚` : `軸① ${k1}枚`;
  if (isFixCards) {
    el.graphFixSummary.textContent = `固定: ${cardsText} / ハズレ ${m}枚（N=${n}）`;
  } else {
    el.graphFixSummary.textContent = `固定: 手札 ${x}枚 / ${cardsText}`;
  }

  // データ系列作成
  const points = [];
  if (isFixCards) {
    for (let xi = 1; xi <= 9; xi++) {
      const p1 = calcSingleSuccessProb(mode, xi, k1, k2, m);
      const p4 = p1 !== null ? Math.pow(p1, 4) : null;
      points.push({
        xVal: xi,
        xLabel: `${xi}枚`,
        detailLabel: `手札 ${xi}枚`,
        p1,
        p4,
        val: metric === 'p4' ? p4 : p1,
        isCurrent: xi === x
      });
    }
  } else {
    const maxM = Math.min(40, Math.max(16, m + 4));
    for (let mi = 0; mi <= maxM; mi++) {
      const p1 = calcSingleSuccessProb(mode, x, k1, k2, mi);
      const p4 = p1 !== null ? Math.pow(p1, 4) : null;
      points.push({
        xVal: mi,
        xLabel: `${mi}`,
        detailLabel: `ハズレ ${mi}枚（総数 ${k1 + (is2Axis ? k2 : 0) + mi}枚）`,
        p1,
        p4,
        val: metric === 'p4' ? p4 : p1,
        isCurrent: mi === m
      });
    }
  }

  // SVG座標定義
  const width = 600;
  const height = 230;
  const pad = { top: 18, right: 20, bottom: 32, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const getX = (idx) => pad.left + (plotW * idx) / Math.max(1, points.length - 1);
  const getY = (val) => pad.top + plotH * (1 - val);

  // 横グリッド線（0%, 25%, 50%, 75%, 100%）
  const yTicks = [0, 0.25, 0.5, 0.75, 1.0];
  const gridSvg = yTicks.map((t) => {
    const y = getY(t).toFixed(1);
    const stroke = t === 0 ? '#a1a1aa' : '#e4e4e7';
    return `
      <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="${stroke}" stroke-width="1" />
      <text x="${pad.left - 8}" y="${Number(y) + 4}" text-anchor="end" fill="#71717a" font-size="11" font-family="Inter, sans-serif">${Math.round(t * 100)}%</text>
    `;
  }).join('');

  // 有効データポイントの座標算出
  const validCoords = [];
  points.forEach((pt, idx) => {
    if (pt.val !== null) {
      validCoords.push({
        idx,
        cx: getX(idx),
        cy: getY(pt.val),
        pt
      });
    }
  });

  // 折れ線とエリア塗りつぶし
  let lineSvg = '';
  if (validCoords.length >= 2) {
    const polyPoints = validCoords.map((c) => `${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(' ');
    const firstX = validCoords[0].cx.toFixed(1);
    const lastX = validCoords[validCoords.length - 1].cx.toFixed(1);
    const baseY = getY(0).toFixed(1);
    const areaPoints = `${firstX},${baseY} ${polyPoints} ${lastX},${baseY}`;

    lineSvg = `
      <polygon points="${areaPoints}" fill="rgba(24, 24, 27, 0.06)" />
      <polyline points="${polyPoints}" fill="none" stroke="#18181b" stroke-width="2" />
    `;
  }

  // アクティブ表示対象のインデックス決定
  const currentIdx = points.findIndex((pt) => pt.isCurrent);
  const activeIdx = state.selectedGraphIndex !== null ? state.selectedGraphIndex : currentIdx;
  const activePt = points[activeIdx] || points[0];

  // 読み取りテキスト更新
  if (activePt) {
    const prefix = activePt.isCurrent ? '現在値' : '選択中';
    if (activePt.val === null) {
      el.graphReadout.textContent = `${prefix}: ${activePt.detailLabel} → 計算不可 (N < X)`;
    } else {
      const p4Text = `${(activePt.p4 * 100).toFixed(2)}%`;
      const p1Text = `${(activePt.p1 * 100).toFixed(2)}%`;
      el.graphReadout.textContent = `${prefix}: ${activePt.detailLabel} ｜ 4回全成功 ${p4Text}（1回 ${p1Text}）`;
    }
  }

  // 縦ガイドライン（現在値＆選択値）
  let guideSvg = '';
  if (activeIdx >= 0 && points[activeIdx] && points[activeIdx].val !== null) {
    const gx = getX(activeIdx).toFixed(1);
    const gy = getY(points[activeIdx].val).toFixed(1);
    guideSvg = `
      <line x1="${gx}" y1="${pad.top}" x2="${gx}" y2="${getY(0).toFixed(1)}" stroke="#18181b" stroke-width="1" stroke-dasharray="3 3" />
    `;
    // ラベル表示
    const labelStr = `${(points[activeIdx].val * 100).toFixed(1)}%`;
    const labelY = Math.max(pad.top + 10, Number(gy) - 10);
    const anchor = activeIdx === 0 ? 'start' : activeIdx === points.length - 1 ? 'end' : 'middle';
    guideSvg += `
      <text x="${gx}" y="${labelY}" text-anchor="${anchor}" fill="#18181b" font-size="11" font-weight="800" font-family="Inter, sans-serif">${labelStr}</text>
    `;
  }

  // X軸目盛り＆マーカー＆インタラクティブ判定枠
  const stepSkip = points.length > 14 ? 2 : 1;
  const colWidth = plotW / Math.max(1, points.length - 1);

  const pointsSvg = points.map((pt, idx) => {
    const cx = getX(idx);
    const showXTick = isFixCards || idx % stepSkip === 0 || idx === points.length - 1 || pt.isCurrent;
    const tickColor = pt.isCurrent ? '#18181b' : '#71717a';
    const tickWeight = pt.isCurrent ? '800' : '500';

    let tickHtml = '';
    if (showXTick) {
      tickHtml = `<text x="${cx.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="${tickColor}" font-size="11" font-weight="${tickWeight}" font-family="Inter, Noto Sans JP, sans-serif">${pt.xLabel}</text>`;
    }

    let markerHtml = '';
    if (pt.val !== null) {
      const cy = getY(pt.val);
      const isSelected = idx === activeIdx;
      if (pt.isCurrent || isSelected) {
        const size = isSelected ? 8 : 7;
        markerHtml = `<rect x="${(cx - size / 2).toFixed(1)}" y="${(cy - size / 2).toFixed(1)}" width="${size}" height="${size}" fill="#18181b" stroke="#ffffff" stroke-width="1.5" />`;
      } else {
        markerHtml = `<rect x="${(cx - 2.5).toFixed(1)}" y="${(cy - 2.5).toFixed(1)}" width="5" height="5" fill="#ffffff" stroke="#18181b" stroke-width="1.5" />`;
      }
    }

    const hitX = Math.max(pad.left - 8, cx - colWidth / 2);
    const hitW = Math.min(width - pad.right + 8 - hitX, colWidth);
    const hitHtml = `<rect class="chart-hit-area" data-idx="${idx}" x="${hitX.toFixed(1)}" y="${pad.top}" width="${Math.max(4, hitW).toFixed(1)}" height="${plotH + 22}" fill="transparent" style="cursor: pointer;" />`;

    return tickHtml + markerHtml + hitHtml;
  }).join('');

  el.probChartSvg.innerHTML = gridSvg + lineSvg + guideSvg + pointsSvg;

  // ホバー・タップイベント付与
  el.probChartSvg.querySelectorAll('.chart-hit-area').forEach((area) => {
    const idx = Number(area.dataset.idx);
    area.addEventListener('mouseenter', () => {
      if (state.selectedGraphIndex !== idx) {
        state.selectedGraphIndex = idx;
        renderGraph(mode, x, k1, k2, m, n);
      }
    });
    area.addEventListener('click', () => {
      state.selectedGraphIndex = idx;
      renderGraph(mode, x, k1, k2, m, n);
    });
  });
}

/**
 * 折りたたみパネル内の数式テキストを現在値で更新
 */
function renderFormula(mode, x, k1, k2, m, n, p1) {
  if (p1 === null) {
    el.formulaLiveBox.textContent = `現在の条件: N = ${n} < X = ${x}（計算対象外）`;
    return;
  }

  const p1Pct = (p1 * 100).toFixed(2);
  const p4Pct = (Math.pow(p1, 4) * 100).toFixed(2);

  if (mode === '1axis') {
    el.formulaLiveBox.innerHTML =
      `[1軸モード] N = K1(${k1}) + M(${m}) = ${n}, X = ${x}<br>` +
      `p = Σ_{a=4..${Math.min(k1, x)}} C(${k1}, a) × C(${m}, ${x}−a) / C(${n}, ${x}) = ${p1Pct}%<br>` +
      `4回全成功(16点) = (${p1.toFixed(4)})⁴ = ${p4Pct}%`;
  } else {
    el.formulaLiveBox.innerHTML =
      `[2軸モード] N = K1(${k1}) + K2(${k2}) + M(${m}) = ${n}, X = ${x}<br>` +
      `p = Σ_{a≥4 または b≥4} C(${k1}, a) × C(${k2}, b) × C(${m}, ${x}−a−b) / C(${n}, ${x}) = ${p1Pct}%<br>` +
      `4回全成功(16点) = (${p1.toFixed(4)})⁴ = ${p4Pct}%`;
  }
}

/**
 * イベントリスナー登録
 */
function initEvents() {
  [el.tab1Axis, el.tab2Axis].forEach((tab) => {
    tab.addEventListener('click', () => {
      state.mode = tab.dataset.mode;
      state.selectedGraphIndex = null;
      render();
    });
  });

  el.handPresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      updateValues({ x: Number(btn.dataset.x) });
      render();
    });
  });

  el.syncK2Btn.addEventListener('click', () => {
    updateValues({ k2: state['2axis'].k1 });
    render();
  });

  el.stepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.target;
      const delta = Number(btn.dataset.delta);
      if (target === 'x') {
        updateValues({ x: state.x + delta });
      } else {
        updateValues({ [target]: state[state.mode][target] + delta });
      }
      render();
    });
  });

  el.sliderX.addEventListener('input', (e) => {
    updateValues({ x: Number(e.target.value) });
    render();
  });
  el.sliderK1.addEventListener('input', (e) => {
    updateValues({ k1: Number(e.target.value) });
    render();
  });
  el.sliderK2.addEventListener('input', (e) => {
    updateValues({ k2: Number(e.target.value) });
    render();
  });
  el.sliderM.addEventListener('input', (e) => {
    updateValues({ m: Number(e.target.value) });
    render();
  });

  const bindNumberInput = (inputEl, key) => {
    inputEl.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (!Number.isNaN(val)) {
        updateValues({ [key]: val });
        render();
      }
    });
    inputEl.addEventListener('blur', () => {
      const val = parseInt(inputEl.value, 10);
      updateValues({ [key]: Number.isNaN(val) ? 0 : val });
      render();
    });
  };

  bindNumberInput(el.inputX, 'x');
  bindNumberInput(el.inputK1, 'k1');
  bindNumberInput(el.inputK2, 'k2');
  bindNumberInput(el.inputM, 'm');

  // グラフ固定モード切替
  [el.graphTabCards, el.graphTabHand].forEach((tab) => {
    tab.addEventListener('click', () => {
      state.graphMode = tab.dataset.graphMode;
      state.selectedGraphIndex = null;
      render();
    });
  });

  // グラフ指標切替（p⁴ / p）
  el.graphMetricBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.graphMetric = btn.dataset.metric;
      render();
    });
  });

  // グラフ領域からマウスが離れたら現在値表示に戻す
  el.probChartSvg.addEventListener('mouseleave', () => {
    if (state.selectedGraphIndex !== null) {
      state.selectedGraphIndex = null;
      render();
    }
  });

  el.resetBtn.addEventListener('click', () => {
    state.mode = DEFAULT_STATE.mode;
    state.x = DEFAULT_STATE.x;
    state['1axis'] = { ...DEFAULT_STATE['1axis'] };
    state['2axis'] = { ...DEFAULT_STATE['2axis'] };
    state.graphMode = DEFAULT_STATE.graphMode;
    state.graphMetric = DEFAULT_STATE.graphMetric;
    state.selectedGraphIndex = null;
    render();
  });
}

initEvents();
render();