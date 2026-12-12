/* 스크롤하면 그려지는 그래프 3종 + SLA 미달 확률 계산기 + AI 작업 흐름
   데이터: assets/data/days.json (P1_fc_workforce_daily.csv에서 집계, 2,730일) */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = { ok: '#4a7cc0', miss: '#e8964a', bad: '#d9483b', ink: '#15203a', muted: '#5a6478', line: '#cfd6e0', navy: '#0f1b30' };
  const svg = (tag, a = {}, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const whenSeen = (el, fn, th = 0.3) => {
    if (!el) return;
    if (!('IntersectionObserver' in window)) return fn();
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); fn(); } }, { threshold: th });
    o.observe(el);
  };
  const lvlColor = s => (s < 95 ? C.bad : s < 99 ? C.miss : C.ok);

  /* ---------- SLA 미달 확률 계산기 ----------
     2,730일 로지스틱 회귀: logit = -5.4998 + 4.3458·L + 22.3119·max(L−1.2, 0) − 0.0960·근속
     L(실제 부하율) = 계획 부하율 ÷ (1 − 결근율). 5겹 교차검증 AUC 0.786, 2026년 평가 AUC 0.773 */
  const risk = $('#risk');
  if (risk) {
    const inP = $('#rkLoad'), inA = $('#rkAbs'), inT = $('#rkTen');
    const out = { p: $('#rkP'), L: $('#rkL'), note: $('#rkNote'), bar: $('#rkBar'), need: $('#rkNeed'), lv: $('#rkLv'), vP: $('#rkLoadV'), vA: $('#rkAbsV'), vT: $('#rkTenV') };
    const prob = (L, T) => 1 / (1 + Math.exp(-(-5.4998 + 4.3458 * L + 22.3119 * Math.max(L - 1.2, 0) - 0.096 * T)));
    const presets = { base: [1.0, 6.4, 13.4], promo: [1.19, 8.6, 13.4], heat: [1.19, 9.4, 11], peak: [1.47, 9.0, 13.4] };
    const draw = () => {
      const LP = +inP.value, A = +inA.value / 100, T = +inT.value;
      const L = LP / (1 - A), p = prob(L, T);
      out.vP.textContent = LP.toFixed(2); out.vA.textContent = (A * 100).toFixed(1) + '%'; out.vT.textContent = T.toFixed(0) + '개월';
      out.L.textContent = L.toFixed(2);
      out.p.textContent = Math.round(p * 100) + '%';
      const col = p >= 0.5 ? C.bad : p >= 0.2 ? C.miss : C.ok;
      out.p.style.color = col; out.bar.style.width = (p * 100).toFixed(1) + '%'; out.bar.style.background = col;
      out.lv.textContent = p >= 0.5 ? '붕괴 위험' : p >= 0.2 ? '주의' : '안정';
      out.lv.style.background = col;
      // 1.2 아래로 내리는 데 필요한 출근 인원 증가율
      const up = L > 1.2 ? (L / 1.2 - 1) * 100 : 0;
      const tip = L <= 1.2
        ? '실제 부하율이 1.2 이하입니다. 지금 인원으로 버틸 수 있는 날입니다.'
        : `출근 인원을 ${Math.ceil(up)}% 늘리면 부하율이 1.2로 내려가고, 미달 확률은 ${Math.round(prob(1.2, T) * 100)}%가 됩니다.`;
      out.need.textContent = tip;
      const tenGain = prob(L, T) - prob(L, T + 4);
      out.note.textContent = L > 1.2 && tenGain > 0.03
        ? `같은 날 평균 근속이 4개월 길면 미달 확률이 ${Math.round(tenGain * 100)}%p 낮아집니다.`
        : '결근율은 실제 부하율을 올리는 방식으로 반영됩니다.';
    };
    [inP, inA, inT].forEach(i => i.addEventListener('input', draw));
    $$('.rk-presets button', risk).forEach(b => b.addEventListener('click', () => {
      const v = presets[b.dataset.k]; inP.value = v[0]; inA.value = v[1]; inT.value = v[2];
      $$('.rk-presets button', risk).forEach(x => x.setAttribute('aria-pressed', x === b)); draw();
    }));
    draw();
  }

  /* ---------- AI 작업 흐름 ---------- */
  const flow = $('#aiFlow');
  if (flow) {
    const tabs = $$('[role=tab]', flow), panels = $$('[role=tabpanel]', flow);
    const show = i => {
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; });
      panels.forEach((p, j) => { p.hidden = j !== i; });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(i));
      t.addEventListener('keydown', e => {
        const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (k) { e.preventDefault(); const n = (i + k + tabs.length) % tabs.length; show(n); tabs[n].focus(); }
      });
    });
  }

  /* ---------- 데이터가 필요한 그래프 ---------- */
  const need = ['#scatterChart', '#trendChart', '#heatChart'].map(s => $(s)).filter(Boolean);
  if (!need.length) return;
  fetch('assets/data/days.json').then(r => r.json()).then(D => {
    scatter(D); trend(D); heat(D);
  }).catch(() => need.forEach(el => el.classList.add('no-data')));

  /* 1) 2,730일 산점도: 부하율 순서로 점이 찍힌다 */
  function scatter(D) {
    const box = $('#scatterChart'); if (!box) return;
    const cv = $('canvas', box), ctx = cv.getContext('2d');
    const pts = D.pts.slice().sort((a, b) => a[0] - b[0]);
    const X0 = 0.85, X1 = 1.85, Y0 = 76, Y1 = 100.4;
    let W = 0, H = 0, dpr = 1, k = 0, started = false;
    const pad = { l: 46, r: 14, t: 16, b: 36 };
    const x = v => pad.l + (v - X0) / (X1 - X0) * (W - pad.l - pad.r);
    const y = v => pad.t + (Y1 - v) / (Y1 - Y0) * (H - pad.t - pad.b);
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; H = Math.round(Math.max(260, Math.min(420, W * 0.5)));
      cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const frame = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.font = '12px "IBM Plex Sans KR", sans-serif'; ctx.fillStyle = C.muted; ctx.strokeStyle = '#e3e8ef'; ctx.lineWidth = 1;
      [80, 85, 90, 95, 99, 100].forEach(v => {
        ctx.beginPath(); ctx.setLineDash(v === 99 || v === 95 ? [4, 4] : []);
        ctx.strokeStyle = v === 99 ? C.ok : v === 95 ? C.bad : '#e3e8ef';
        ctx.moveTo(pad.l, y(v)); ctx.lineTo(W - pad.r, y(v)); ctx.stroke();
        ctx.textAlign = 'right'; ctx.fillText(v + '%', pad.l - 8, y(v) + 4);
      });
      ctx.setLineDash([]); ctx.textAlign = 'center';
      [0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8].forEach(v => ctx.fillText(v.toFixed(1), x(v), H - pad.b + 18));
      const n = Math.floor(pts.length * k);
      for (let i = 0; i < n; i++) {
        const p = pts[i]; ctx.fillStyle = lvlColor(p[1]); ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.arc(x(p[0]), y(Math.max(p[1], Y0)), 2.6, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const lk = Math.min(1, Math.max(0, (k - 0.55) / 0.3));
      if (lk > 0) {
        ctx.strokeStyle = C.navy; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(x(1.2), y(Y1)); ctx.lineTo(x(1.2), y(Y1) + (y(Y0) - y(Y1)) * lk); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = lk; ctx.fillStyle = C.navy; ctx.font = '600 13px "IBM Plex Sans KR", sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('부하율 1.2', x(1.2) + 8, y(Y0) - 10); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = C.muted; ctx.font = '12px "IBM Plex Sans KR", sans-serif'; ctx.textAlign = 'right';
      ctx.fillText('부하율 →', W - pad.r, H - 4);
    };
    const run = () => {
      started = true;
      if (reduce) { k = 1; return frame(); }
      const t0 = performance.now(), T = 2200;
      const step = now => { k = Math.min(1, (now - t0) / T); k = 1 - Math.pow(1 - k, 2); frame(); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    size(); frame();
    new ResizeObserver(() => { size(); frame(); }).observe(box);
    whenSeen(box, run);
  }

  /* 2) 센터별 월평균 SLA: 선이 왼쪽부터 그려진다 */
  function trend(D) {
    const box = $('#trendChart'); if (!box) return;
    const W = 640, H = 270, pad = { l: 44, r: 64, t: 14, b: 30 };
    const M = D.months, names = Object.keys(D.mon);
    const Y0 = 94, Y1 = 100;
    const x = i => pad.l + i / (M.length - 1) * (W - pad.l - pad.r);
    const y = v => pad.t + (Y1 - v) / (Y1 - Y0) * (H - pad.t - pad.b);
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '센터 5곳의 월평균 SLA 추이, 2025년 1월~2026년 6월' }, box);
    [94, 95, 96, 97, 98, 99, 100].forEach(v => {
      svg('line', { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), stroke: v === 99 ? C.ok : '#e3e8ef', 'stroke-dasharray': v === 99 ? '4 4' : '' }, s);
      svg('text', { x: pad.l - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'ax' }, s).textContent = v + '%';
    });
    M.forEach((m, i) => { if (i % 3 === 0) svg('text', { x: x(i), y: H - 8, 'text-anchor': 'middle', class: 'ax' }, s).textContent = m; });
    const COLS = ['#4a7cc0', '#2f9e8f', '#8a63c9', '#e8964a', '#d9483b'];
    const lines = names.map((n, ci) => {
      const d = D.mon[n].map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(Math.max(v, Y0)).toFixed(1)).join('');
      const p = svg('path', { d, fill: 'none', stroke: COLS[ci], 'stroke-width': 2.2, 'stroke-linejoin': 'round', class: 'tl' }, s);
      const last = D.mon[n][M.length - 1];
      const lab = svg('text', { x: W - pad.r + 8, y: y(last) + 4, class: 'lab', fill: COLS[ci] }, s); lab.textContent = n;
      return { p, lab, n };
    });
    // 라벨 겹침 정리
    const ys = lines.map(l => +l.lab.getAttribute('y')).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < ys.length; i++) if (ys[i][0] - ys[i - 1][0] < 13) ys[i][0] = ys[i - 1][0] + 13;
    ys.forEach(([v, i]) => lines[i].lab.setAttribute('y', v));
    lines.forEach(l => { const len = l.p.getTotalLength(); l.p.style.strokeDasharray = len; l.p.style.strokeDashoffset = reduce ? 0 : len; l.lab.style.opacity = reduce ? 1 : 0; });
    whenSeen(box, () => lines.forEach((l, i) => {
      l.p.style.transition = 'stroke-dashoffset 1.6s ease ' + i * 0.15 + 's'; l.p.style.strokeDashoffset = 0;
      l.lab.style.transition = 'opacity .4s ease ' + (1.4 + i * 0.15) + 's'; l.lab.style.opacity = 1;
    }));
    // 범례 클릭으로 한 센터 강조
    lines.forEach(l => l.lab.addEventListener('mouseenter', () => lines.forEach(o => o.p.style.opacity = o === l ? 1 : 0.18)));
    s.addEventListener('mouseleave', () => lines.forEach(o => o.p.style.opacity = 1));
  }

  /* 3) 기간유형 × 날씨 히트맵: 칸이 차례로 채워진다 */
  function heat(D) {
    const box = $('#heatChart'); if (!box) return;
    const g = document.createElement('div'); g.className = 'hm-grid'; g.setAttribute('role', 'table'); g.setAttribute('aria-label', '기간유형과 날씨 조합별 SLA 99% 미달 비율');
    const head = document.createElement('div'); head.className = 'hm-row'; head.setAttribute('role', 'row');
    head.innerHTML = '<span role="columnheader"></span>' + D.wea.map(w => `<span role="columnheader" class="hm-h">${w}</span>`).join('');
    g.appendChild(head);
    const cells = [];
    D.per.forEach((p, pi) => {
      const r = document.createElement('div'); r.className = 'hm-row'; r.setAttribute('role', 'row');
      r.innerHTML = `<span role="rowheader" class="hm-p">${p}</span>`;
      D.wea.forEach((w, wi) => {
        const [sla, n, f] = D.heat[pi][wi];
        const c = document.createElement('span'); c.setAttribute('role', 'cell'); c.className = 'hm-c';
        if (!n) { c.classList.add('empty'); c.innerHTML = '<b>–</b>'; }
        else {
          const t = Math.min(1, f / 100);
          c.style.setProperty('--hm', `color-mix(in srgb, ${C.bad} ${Math.round(t * 100)}%, #eef2f8)`);
          c.innerHTML = `<b>${f.toFixed(0)}%</b><small>${n}일</small>`;
          if (n < 30) c.classList.add('few');
          if (t > 0.55) c.classList.add('dark');
          c.title = `${p} × ${w}: ${n}일, 99% 미달 ${f}%, 평균 SLA ${sla}%`;
        }
        r.appendChild(c); cells.push([c, pi + wi]);
      });
      g.appendChild(r);
    });
    box.appendChild(g);
    if (reduce) cells.forEach(([c]) => c.classList.add('on'));
    else whenSeen(box, () => cells.forEach(([c, d]) => setTimeout(() => c.classList.add('on'), d * 90)));
  }
})();
