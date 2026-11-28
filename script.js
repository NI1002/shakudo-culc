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

      // デッキ総数が手札枚数より少ない場合は計算不可
      if (n < x || x <= 0) {
        return null;
      }

      const totalWays = combinations(n, x);
      if (totalWays === 0) return null;

      let successWays = 0;

      if (mode === '1axis') {
        // 1軸：軸①を a >= 4 枚引くパターンの合計
        const maxA = Math.min(k1, x);
        for (let a = 4; a <= maxA; a++) {
          const c = x - a; // ハズレ枚数
          if (c >= 0 && c <= m) {
            successWays += combinations(k1, a) * combinations(m, c);
          }
        }
      } else {
        // 2軸：軸①を a >= 4 枚 または 軸②を b >= 4 枚引くパターンの合計
        const maxA = Math.min(k1, x);
        for (let a = 0; a <= maxA; a++) {
          const maxB = Math.min(k2, x - a);
          for (let b = 0; b <= maxB; b++) {
            const c = x - a - b; // ハズレ枚数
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

    // 初期状態定義（モードごとに前回の入力値を保持）
    const DEFAULT_STATE = {
      mode: '1axis',
      x: 8,
      '1axis': { k1: 16, m: 9 },
      '2axis': { k1: 12, k2: 10, m: 3 }
    };

    const state = {
      mode: DEFAULT_STATE.mode,
      x: DEFAULT_STATE.x,
      '1axis': { ...DEFAULT_STATE['1axis'] },
      '2axis': { ...DEFAULT_STATE['2axis'] }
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

      // 確定ラインの理論上限（1軸: X-4, 2軸: X-7）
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

      // エッジケース：N < X の場合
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
        renderFormula(mode, x, k1, k2, m, n, null);
        return;
      }

      // 正常計算時：4回独立試行の確率
      const p4 = Math.pow(p1, 4);
      const p3 = 4 * Math.pow(p1, 3) * (1 - p1);
      const p3Plus = Math.min(1, p4 + p3);
      const ev = 16 * p1;

      // 確定ラインステータスバッジ更新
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

      // KPI表示更新
      const p4Str = (p4 * 100).toFixed(2);
      const [intPart, decPart] = p4Str.split('.');
      el.kpiP4Int.textContent = intPart;
      el.kpiP4Dec.textContent = `.${decPart}`;
      el.kpiP1.textContent = `${(p1 * 100).toFixed(2)}%`;
      el.kpiEv.textContent = `${ev.toFixed(2)} 点`;
      el.kpiP3Plus.textContent = `${(p3Plus * 100).toFixed(2)}%`;

      // 5. 実戦判断サポート（Tactical Comparison Strip）
      renderTacticalComparison(mode, x, k1, k2, m, n, p4);

      // 6. ダメージ分布バー描画
      renderDistribution(p1);

      // 7. 計算式プレビュー描画
      renderFormula(mode, x, k1, k2, m, n, p1);
    }

    /**
     * 実戦判断サポート（ハズレ-1枚 / 手札-1枚）の差分カードを更新
     */
    function renderTacticalComparison(mode, x, k1, k2, m, n, baseP4) {
      // ケースA：ハズレを1枚減らした場合（手札枚数 X は維持）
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

      // ケースB：手札が1枚減った場合（X - 1）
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
      const binomCoeff = [1, 4, 6, 4, 1]; // 4C4, 4C3, 4C2, 4C1, 4C0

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
      // モードタブ切替
      [el.tab1Axis, el.tab2Axis].forEach((tab) => {
        tab.addEventListener('click', () => {
          state.mode = tab.dataset.mode;
          render();
        });
      });

      // 手札枚数クイックプリセット（8枚 / 7枚 / 6枚）
      el.handPresets.forEach((btn) => {
        btn.addEventListener('click', () => {
          updateValues({ x: Number(btn.dataset.x) });
          render();
        });
      });

      // 軸②を軸①と同数にするボタン
      el.syncK2Btn.addEventListener('click', () => {
        updateValues({ k2: state['2axis'].k1 });
        render();
      });

      // − / ＋ ステッパーボタン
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

      // スライダー入力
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

      // 数値直接入力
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

      // リセットボタン
      el.resetBtn.addEventListener('click', () => {
        state.mode = DEFAULT_STATE.mode;
        state.x = DEFAULT_STATE.x;
        state['1axis'] = { ...DEFAULT_STATE['1axis'] };
        state['2axis'] = { ...DEFAULT_STATE['2axis'] };
        render();
      });
    }

    // 初期化実行
    initEvents();
    render();
