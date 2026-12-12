(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const svgEl = (tag, attrs = {}, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };
  const fmt = n => n.toLocaleString('ko-KR');
  const C = { ok: '#4a7cc0', miss: '#e8964a', bad: '#d9483b', ink: '#15203a' };

  /* ---------- data (보고서 4.2절) ---------- */
  const BINS = [
    { key: '~1.0', lo: 0.0, hi: 1.0, n: 638, f99: 8.8, f95: 0.0, sla: 99.64 },
    { key: '1.0~1.1', lo: 1.0, hi: 1.1, n: 1443, f99: 8.5, f95: 0.1, sla: 99.63 },
    { key: '1.1~1.2', lo: 1.1, hi: 1.2, n: 297, f99: 14.1, f95: 3.4, sla: 99.25 },
    { key: '1.2~1.3', lo: 1.2, hi: 1.3, n: 172, f99: 52.9, f95: 36.0, sla: 95.36 },
    { key: '1.3~', lo: 1.3, hi: 9, n: 180, f99: 93.3, f95: 86.1, sla: 85.91 }
  ];
  BINS.forEach(b => {
    b.bad = Math.round(b.n * b.f95 / 100);
    b.miss = Math.round(b.n * b.f99 / 100) - b.bad;
    b.ok = b.n - b.bad - b.miss;
  });

  /* ---------- top bar, progress, toc ---------- */
  const topbar = $('#topbar');
  const prog = $('#progress');
  const onScroll = () => {
    topbar.classList.toggle('solid', window.scrollY > 40);
    const h = document.documentElement.scrollHeight - innerHeight;
    prog.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + '%';
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const tocLinks = $$('.toc a');
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        tocLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => io.observe(s));

  const menuBtn = $('#menuBtn');
  const mnav = $('#mobileNav');
  mnav.innerHTML = $('.toc').innerHTML;
  menuBtn.addEventListener('click', () => {
    const open = mnav.hidden;
    mnav.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? '닫기' : '목차';
  });
  mnav.addEventListener('click', e => {
    if (e.target.tagName === 'A') { mnav.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = '목차'; }
  });

  const onVisible = (el, fn, margin = '0px 0px -15% 0px') => {
    if (!el) return;
    const o = new IntersectionObserver(es => { if (es[0].isIntersecting) { fn(); o.disconnect(); } }, { rootMargin: margin });
    o.observe(el);
  };

  /* ---------- 배경음악 (기본 꺼짐) ---------- */
  const bgm = $('#bgm'), bgmBtn = $('#bgmBtn');
  if (bgm && bgmBtn) {
    const TARGET = 0.35;
    let raf;
    const fade = (to, ms, done) => {
      cancelAnimationFrame(raf);
      const from = bgm.volume, t0 = performance.now();
      const tick = t => {
        const k = Math.min(1, (t - t0) / ms);
        bgm.volume = from + (to - from) * k;
        if (k < 1) raf = requestAnimationFrame(tick); else if (done) done();
      };
      raf = requestAnimationFrame(tick);
    };
    const setUI = on => {
      bgmBtn.classList.toggle('is-on', on);
      bgmBtn.setAttribute('aria-pressed', on);
      bgmBtn.setAttribute('aria-label', on ? '배경음악 끄기' : '배경음악 켜기');
      bgmBtn.querySelector('.bgm-label').textContent = on ? '음악 끄기' : '음악 켜기';
    };
    const play = () => { bgm.volume = 0; return bgm.play().then(() => { setUI(true); fade(TARGET, 1600); }).catch(() => setUI(false)); };
    const stop = () => { setUI(false); fade(0, 600, () => bgm.pause()); };
    const save = v => { try { localStorage.setItem('fcBgm', v); } catch (e) {} };
    bgmBtn.addEventListener('click', () => {
      if (!bgmBtn.classList.contains('is-on')) { play(); save('on'); } else { stop(); save('off'); }
    });
    let pref = null; try { pref = localStorage.getItem('fcBgm'); } catch (e) {}
    if (pref === 'on') {
      const resume = e => {
        if (e.target.closest && e.target.closest('#bgmBtn')) return;
        if (bgm.paused) play();
        document.removeEventListener('pointerdown', resume);
      };
      document.addEventListener('pointerdown', resume);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !bgm.paused) bgm.pause();
      else if (!document.hidden && bgmBtn.classList.contains('is-on')) bgm.play().catch(() => {});
    });
  }

  /* ---------- hero strip ---------- */
  const strip = $('#stripSvg');
  const tip = $('#stripTip');
  let stripPlayed = false;
  function drawStrip() {
    const w = strip.parentElement.clientWidth;
    const vertical = w < 640;
    const cs = 6, gap = 1.6, step = cs + gap;
    strip.innerHTML = '';
    let W, H, scale;
    const cells = [];
    const labels = [];
    let thr;
    if (!vertical) {
      const R = 22, binGap = 3, top = 40;
      const cols = BINS.map(b => Math.ceil(b.n / R));
      const totalCols = cols.reduce((a, c) => a + c, 0) + binGap * (BINS.length - 1);
      W = totalCols * step - gap; H = top + R * step + 46; scale = W / w;
      let x0 = 0;
      BINS.forEach((b, bi) => {
        const C_ = cols[bi];
        const seq = [].concat(Array(b.ok).fill('ok'), Array(b.miss).fill('miss'), Array(b.bad).fill('bad'));
        seq.forEach((st, i) => cells.push({ bi, st, x: x0 + (i % C_) * step, y: top + (R - 1 - Math.floor(i / C_)) * step }));
        const bw = C_ * step - gap, cx = x0 + bw / 2;
        labels.push({ bi, key: [cx, top + R * step + 18 * scale + 4, 'middle'], pct: [cx, top - 10, 'middle'], hit: [x0 - gap, 0, bw + gap * 2, H], fx: cx });
        x0 += bw + gap + binGap * step;
        if (bi === 2) thr = { x1: x0 - (binGap * step) / 2 - gap / 2, y1: 4, y2: top + R * step + 6 };
      });
      thr.x2 = thr.x1;
      thr.lbl = [thr.x1, H - 4, 'middle'];
    } else {
      const C2 = 50, binGap = 3, left = 70, right = 62, top = 30;
      const rows = BINS.map(b => Math.ceil(b.n / C2));
      W = left + C2 * step - gap + right; scale = W / w;
      let y0 = top;
      BINS.forEach((b, bi) => {
        const R_ = rows[bi];
        const seq = [].concat(Array(b.ok).fill('ok'), Array(b.miss).fill('miss'), Array(b.bad).fill('bad'));
        seq.forEach((st, i) => cells.push({ bi, st, x: left + Math.floor(i / R_) * step, y: y0 + (i % R_) * step }));
        const bh = R_ * step - gap, cy = y0 + bh / 2 + 5 * scale;
        labels.push({ bi, key: [left - 10, cy, 'end'], pct: [W - 2, cy, 'end'], hit: [0, y0 - gap, W, bh + gap * 2], fx: 0.5, fy: y0 });
        y0 += bh + gap + binGap * step;
        if (bi === 2) thr = { y1: y0 - (binGap * step) / 2 - gap / 2, x1: 0, x2: W };
      });
      thr.y2 = thr.y1;
      H = y0 - binGap * step + 4;
      thr.lbl = [left - 10, thr.y1 - 6, 'end'];
    }
    strip.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const fs = v => (v * scale).toFixed(1) + 'px';
    const groups = BINS.map((b, bi) => svgEl('g', { class: 'bin', 'data-i': bi }, strip));
    cells.forEach(c => {
      const r = svgEl('rect', { class: 'cell', x: c.x, y: c.y, width: cs, height: cs, rx: 1, fill: C[c.st] }, groups[c.bi]);
      if (!stripPlayed && !reduce) { r.style.opacity = 0; r.dataset.d = vertical ? (c.y / H) : (c.x / W); }
    });
    labels.forEach(l => {
      const g = groups[l.bi], b = BINS[l.bi];
      const k = svgEl('text', { x: l.key[0], y: l.key[1], 'text-anchor': l.key[2], class: 'axis-lbl' }, g);
      k.style.fontSize = fs(13); k.textContent = b.key;
      const p = svgEl('text', { x: l.pct[0], y: l.pct[1], 'text-anchor': l.pct[2], class: 'pct' }, g);
      p.style.fontSize = fs(14); p.textContent = b.f99.toFixed(1) + '%';
      const hit = svgEl('rect', { x: l.hit[0], y: l.hit[1], width: l.hit[2], height: l.hit[3], fill: 'transparent' }, g);
      const pos = vertical ? [0.5, (l.fy / H)] : [l.fx / W, null];
      hit.addEventListener('mouseenter', () => showTip(l.bi, pos));
      hit.addEventListener('mouseleave', hideTip);
      hit.addEventListener('click', () => showTip(l.bi, pos));
    });
    const line = svgEl('line', { x1: thr.x1, x2: thr.x2, y1: thr.y1, y2: thr.y2, stroke: C.miss, 'stroke-width': 2 * scale, 'stroke-dasharray': `${5 * scale} ${4 * scale}` }, strip);
    line.setAttribute('pointer-events', 'none');
    const tl = svgEl('text', { x: thr.lbl[0], y: thr.lbl[1], 'text-anchor': thr.lbl[2], class: 'thr-lbl' }, strip);
    tl.style.fontSize = fs(13); tl.textContent = '부하율 1.2';
    const cap = svgEl('text', vertical ? { x: W - 2, y: 14 * scale, 'text-anchor': 'end', class: 'axis-lbl' } : { x: 0, y: 12 * scale, class: 'axis-lbl' }, strip);
    cap.style.fontSize = fs(12);
    cap.textContent = vertical ? '99% 미달 비율' : '구간별 99% 미달 비율';
    if (vertical) {
      const c2 = svgEl('text', { x: 70 - 10, y: 14 * scale, 'text-anchor': 'end', class: 'axis-lbl' }, strip);
      c2.style.fontSize = fs(12); c2.textContent = '부하율';
    }
    if (!stripPlayed && !reduce) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        $$('.cell', strip).forEach(r => {
          r.style.transition = `opacity .35s ease ${(+r.dataset.d * 1.6 + Math.random() * .25).toFixed(2)}s`;
          r.style.opacity = 1;
        });
      }));
    }
    stripPlayed = true;
  }
  function showTip(bi, pos) {
    const b = BINS[bi];
    $$('.bin', strip).forEach((g, i) => g.classList.toggle('bin-dim', i !== bi));
    tip.innerHTML = `부하율 <b>${b.key}</b> · ${fmt(b.n)}일<br>평균 SLA <b>${b.sla.toFixed(2)}%</b><br>99% 미달 <b>${b.f99}%</b> · 95% 미달 <b>${b.f95}%</b>`;
    tip.style.left = Math.min(Math.max(pos[0] * 100, 14), 86) + '%';
    tip.style.top = pos[1] == null ? '28px' : `calc(${(pos[1] * 100).toFixed(1)}% - 6px)`;
    tip.classList.add('show');
  }
  function hideTip() {
    $$('.bin', strip).forEach(g => g.classList.remove('bin-dim'));
    tip.classList.remove('show');
  }
  drawStrip();
  let rT, lastW = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lastW) return;
    lastW = innerWidth;
    clearTimeout(rT); rT = setTimeout(() => { drawStrip(); drawLoad(); }, 150);
  });

  /* ---------- period gap chart ---------- */
  const PERIOD = [
    { name: '평상시', n: 2360, vol: 1.00, ppl: 1.00, sla: 99.57 },
    { name: '명절', n: 75, vol: 1.32, ppl: 1.05, sla: 94.78 },
    { name: '프로모션', n: 270, vol: 1.42, ppl: 1.16, sla: 91.06 },
    { name: '프로모션+명절', n: 25, vol: 1.88, ppl: 1.24, sla: 80.00 }
  ];
  const gapChart = $('#gapChart');
  const MAXX = 2.1;
  const pct = v => (v / MAXX * 100).toFixed(2) + '%';
  gapChart.innerHTML = PERIOD.map(p => `
    <div class="gap-row">
      <div class="gap-name">${p.name}<small>${fmt(p.n)}일</small></div>
      <div class="gap-track">
        <div class="gap-base" style="left:${pct(1)}"></div>
        <div class="gap-bar vol" data-w="${pct(p.vol)}" style="width:0"><span>${p.vol.toFixed(2)}배</span></div>
        <div class="gap-bar ppl" data-w="${pct(p.ppl)}" style="width:0"><span>${p.ppl.toFixed(2)}배</span></div>
        ${p.vol > p.ppl ? `<div class="gap-diff" data-l="${pct(p.ppl)}" data-w="${pct(p.vol - p.ppl)}" style="left:0;width:0"></div>` : ''}
      </div>
      <div class="gap-sla"><b style="color:${p.sla < 95 ? C.bad : p.sla < 99 ? '#b0661f' : '#2f5f9e'}">${p.sla.toFixed(2)}%</b><small>평균 SLA</small></div>
    </div>`).join('') + `
    <div class="gap-legend">
      <span><i style="background:${C.ink}"></i>물량 증가 배율</span>
      <span><i style="background:${C.ok}"></i>계획 인원 증가 배율</span>
      <span><i style="background:repeating-linear-gradient(135deg,${C.bad} 0 3px,transparent 3px 7px)"></i>인원이 따라가지 못한 몫</span>
      <span>점선 = 평상시(1.00배)</span>
    </div>`;
  const playGap = () => {
    $$('.gap-bar', gapChart).forEach(b => { b.style.width = b.dataset.w; });
    $$('.gap-diff', gapChart).forEach(d => { d.style.left = d.dataset.l; d.style.width = d.dataset.w; });
  };
  reduce ? playGap() : onVisible(gapChart, playGap);

  /* ---------- load chart + slider ---------- */
  const loadChart = $('#loadChart');
  let activeBin = 2;
  function drawLoad() {
    const W = 640, H = 330, L = 44, Rr = 12, T = 34, B = 74;
    const ih = H - T - B, iw = W - L - Rr;
    const bw = iw / BINS.length;
    loadChart.innerHTML = '';
    const s = svgEl('svg', { viewBox: `0 0 ${W} ${H}` }, loadChart);
    [0, 25, 50, 75, 100].forEach(v => {
      const y = T + ih - ih * v / 100;
      svgEl('line', { x1: L, x2: W - Rr, y1: y, y2: y, stroke: '#e3e8ef' }, s);
      const t = svgEl('text', { x: L - 8, y: y + 4, 'text-anchor': 'end' }, s); t.textContent = v + '%';
    });
    const ttl = svgEl('text', { x: L, y: 16 }, s); ttl.textContent = '부하율 구간별 99% 미달 비율 (막대 안 진한 부분 = 95% 미달)';
    BINS.forEach((b, i) => {
      const x = L + i * bw + bw * 0.18, w = bw * 0.64;
      const g = svgEl('g', { class: 'bar' + (i === activeBin ? '' : ' dim') }, s);
      const h99 = ih * b.f99 / 100, h95 = ih * b.f95 / 100;
      svgEl('rect', { x, y: T + ih - h99, width: w, height: h99, fill: C.miss, rx: 3 }, g);
      if (h95 > 0) svgEl('rect', { x, y: T + ih - h95, width: w, height: h95, fill: C.bad, rx: 3 }, g);
      const v = svgEl('text', { x: x + w / 2, y: T + ih - h99 - 8, 'text-anchor': 'middle', class: 'v' }, g); v.textContent = b.f99 + '%';
      const k = svgEl('text', { x: x + w / 2, y: T + ih + 20, 'text-anchor': 'middle' }, g); k.textContent = b.key;
      const sl = svgEl('text', { x: x + w / 2, y: T + ih + 42, 'text-anchor': 'middle', class: 'v' }, g);
      sl.textContent = b.sla.toFixed(2) + '%';
      sl.setAttribute('fill', b.sla < 95 ? C.bad : b.sla < 99 ? '#b0661f' : '#2f5f9e');
    });
    const sl2 = svgEl('text', { x: L - 8, y: T + ih + 42, 'text-anchor': 'end' }, s); sl2.textContent = 'SLA';
    const tx = L + 3 * bw;
    svgEl('line', { x1: tx, x2: tx, y1: T - 6, y2: T + ih + 52, stroke: C.miss, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, s);
    const tl = svgEl('text', { x: tx + 6, y: T + 6, fill: C.miss }, s); tl.textContent = '1.2'; tl.setAttribute('style', 'fill:#d27a2c;font-weight:600;font-family:var(--cond);font-size:14px');
  }
  drawLoad();
  const range = $('#loadRange');
  const panel = $('.load-panel');
  const setLoad = () => {
    const v = parseFloat(range.value);
    const i = BINS.findIndex(b => v >= b.lo && v < b.hi + (b.hi === 1.0 ? 0 : 0));
    const idx = v < 1.0 ? 0 : v < 1.1 ? 1 : v < 1.2 ? 2 : v < 1.3 ? 3 : 4;
    const b = BINS[idx];
    $('#lrVal').textContent = v.toFixed(2);
    $('#lrBin').textContent = b.key;
    $('#lrN').textContent = fmt(b.n) + '일';
    $('#lrSla').textContent = b.sla.toFixed(2) + '%';
    $('#lrF99').textContent = b.f99 + '%';
    $('#lrF95').textContent = b.f95 + '%';
    panel.classList.toggle('over', v >= 1.2);
    $('#lrNote').textContent = idx <= 1 ? '처리 능력 안쪽입니다. 99% 미달은 열흘 중 하루 꼴입니다.'
      : idx === 2 ? '통제선 바로 아래입니다. 미달이 조금씩 늘기 시작합니다.'
      : idx === 3 ? '통제선을 넘었습니다. 이틀 중 하루 이상이 99%를 지키지 못했습니다.'
      : '열흘 중 아홉 날 이상이 99%를 지키지 못했고, 대부분 95%도 밑돌았습니다.';
    if (idx !== activeBin) { activeBin = idx; drawLoad(); }
    void i;
  };
  range.addEventListener('input', setLoad);
  setLoad();

  /* ---------- weather / week ---------- */
  const WEATHER = [
    ['맑음', 6.2, 98.57], ['흐림', 6.2, 98.61], ['비', 6.3, 98.68], ['눈', 9.2, 98.58], ['한파', 9.3, 98.01], ['폭염', 9.4, 96.04]
  ];
  const wb = $('#weatherBars');
  wb.innerHTML = '<p class="bars-cap">날씨별 평균 결근율</p>' + WEATHER.map(([n, a]) =>
    `<div class="wbar${a > 9 ? ' hi' : ''}"><span>${n}</span><div class="wt"><div class="wf" data-w="${(a / 10 * 100).toFixed(1)}%" style="width:0"></div></div><span class="wv">${a}%</span></div>`).join('');
  const playW = () => $$('.wf', wb).forEach(f => { f.style.width = f.dataset.w; });

  const WEEK = [['월', 1.28, 97.68], ['화', 1.16, 98.32], ['수', 1.07, 98.45], ['목', 1.05, 98.44], ['금', 1.09, 98.51], ['토', 0.91, 98.65], ['일', 0.85, 98.86]];
  $('#weekRow').innerHTML = WEEK.map(([d, g, s], i) =>
    `<div class="day${i === 0 ? ' hi' : ''}"><b>${d}</b><span class="dv">${s.toFixed(2)}%</span><small>물량 ${g.toFixed(2)}배</small></div>`).join('');

  // center heat
  $$('#centerTable tbody td').forEach(td => {
    const v = parseFloat(td.textContent);
    const t = Math.min(1, Math.max(0, (99.7 - v) / 19.7));
    const a = (0.08 + t * 0.85).toFixed(2);
    td.style.background = v >= 99 ? `rgba(74,124,192,.14)` : `rgba(217,72,59,${a})`;
    if (t > 0.55) td.style.color = '#fff';
  });

  /* ---------- tabs ---------- */
  const tabs = $$('[role=tab]');
  const selectTab = t => {
    tabs.forEach(x => {
      const on = x === t;
      x.setAttribute('aria-selected', on);
      x.tabIndex = on ? 0 : -1;
      $('#' + x.getAttribute('aria-controls')).hidden = !on;
    });
    if (t.id === 't-weather') playW();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        selectTab(n); n.focus();
      }
    });
  });
  reduce ? playW() : onVisible(wb, playW);

  /* ---------- decision tree ---------- */
  const LEAVES = {
    lll: { title: '부하율 ≤ 1.203, 결근율 ≤ 10.7%, 폭염 아님', n: 2223, f99: 8.4, note: '가장 많은 날이 속한 안정 구간입니다.' },
    llr: { title: '부하율 ≤ 1.203, 결근율 ≤ 10.7%, 폭염', n: 116, f99: 17.2, note: '부하율이 낮아도 폭염이면 미달 비율이 두 배 가까이 됩니다.' },
    lr: { rank: 4, title: '부하율 ≤ 1.203 그리고 결근율 > 10.7%', n: 40, f99: 35.0, f95: 12.5, sla: 97.98, note: '부하율을 지켜도 결근이 몰리면 미달이 35%까지 오릅니다. 결근율 경보 기준의 근거입니다.' },
    rll: { rank: 3, title: '1.203 < 부하율 ≤ 1.292 그리고 평균 근속 ≤ 13.35개월', n: 103, f99: 56.3, f95: 41.7, sla: 94.92, note: '같은 부하 구간의 숙련 높은 날(조건 5)보다 미달 비율이 27.7%p 높습니다.' },
    rlr: { rank: 5, title: '1.203 < 부하율 ≤ 1.292 그리고 평균 근속 > 13.35개월', n: 49, f99: 28.6, f95: 12.2, sla: 97.82, note: '숙련 인력이 많으면 통제선을 조금 넘어도 버팁니다.' },
    rrl: { rank: 1, title: '부하율 > 1.292 그리고 평균 근속 ≤ 14.05개월', n: 165, f99: 97.6, f95: 90.3, sla: 85.07, note: '가장 위험한 조합입니다. 거의 모든 날이 미달이고, 열에 아홉은 95%도 밑돌았습니다.' },
    rrr: { rank: 2, title: '부하율 > 1.292 그리고 평균 근속 > 14.05개월', n: 34, f99: 76.5, f95: 55.9, sla: 92.94, note: '숙련도가 높아도 부하가 이만큼 크면 막기 어렵습니다. 조건 1보다는 21.1%p 낮습니다.' }
  };
  const tree = $('#treeView');
  const TW = 960, TH = 400;
  const ts = svgEl('svg', { viewBox: `0 0 ${TW} ${TH}`, role: 'group', 'aria-label': '의사결정나무 구조' }, tree);
  const nodes = {
    root: { x: 480, y: 36, t: '부하율 ≤ 1.203 ?', s: '2,730일' },
    l: { x: 240, y: 146, t: '결근율 ≤ 10.7% ?', s: '2,379일' },
    r: { x: 720, y: 146, t: '부하율 ≤ 1.292 ?', s: '351일' },
    ll: { x: 120, y: 256, t: '폭염인가?', s: '2,339일' },
    lr: { x: 340, y: 256, leaf: 'lr' },
    rl: { x: 600, y: 256, t: '근속 ≤ 13.35개월 ?', s: '152일' },
    rr: { x: 840, y: 256, t: '근속 ≤ 14.05개월 ?', s: '199일' },
    lll: { x: 60, y: 360, leaf: 'lll' }, llr: { x: 180, y: 360, leaf: 'llr' },
    rll: { x: 540, y: 360, leaf: 'rll' }, rlr: { x: 660, y: 360, leaf: 'rlr' },
    rrl: { x: 780, y: 360, leaf: 'rrl' }, rrr: { x: 900, y: 360, leaf: 'rrr' }
  };
  const edges = [['root', 'l', '예'], ['root', 'r', '아니오'], ['l', 'll', '예'], ['l', 'lr', '아니오'], ['r', 'rl', '예'], ['r', 'rr', '아니오'],
    ['ll', 'lll', '아니오'], ['ll', 'llr', '예'], ['rl', 'rll', '예'], ['rl', 'rlr', '아니오'], ['rr', 'rrl', '예'], ['rr', 'rrr', '아니오']];
  const heat = p => { // 0~100 -> color
    const t = p / 100;
    const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
    const ok = [221, 231, 244], mi = [251, 214, 176], bd = [217, 72, 59];
    const c = t < 0.4 ? mix(ok, mi, t / 0.4) : mix(mi, bd, (t - 0.4) / 0.6);
    return `rgb(${c.join(',')})`;
  };
  edges.forEach(([a, b, lab]) => {
    const A = nodes[a], B = nodes[b];
    const y1 = A.y + 22, y2 = B.y - (B.leaf ? 30 : 22);
    const my = (y1 + y2) / 2;
    svgEl('path', { class: 'edge', d: `M${A.x},${y1} C${A.x},${my} ${B.x},${my} ${B.x},${y2}` }, ts);
    const t = svgEl('text', { class: 'edge-lbl', x: (A.x + B.x) / 2 + (B.x < A.x ? -10 : 10), y: my - 4, 'text-anchor': B.x < A.x ? 'end' : 'start' }, ts);
    t.textContent = lab;
  });
  const leafCard = $('#leafCard');
  const leafEls = {};
  const selectLeaf = key => {
    const d = LEAVES[key];
    Object.entries(leafEls).forEach(([k, el]) => el.classList.toggle('sel', k === key));
    leafCard.innerHTML = `
      <p class="lc-k">${d.rank ? '붕괴 조건 ' + d.rank + '위' : '안정 구간'}</p>
      <h4>${d.title}</h4>
      <dl>
        <div><dt>일수</dt><dd>${fmt(d.n)}일</dd></div>
        <div><dt>99% 미달</dt><dd style="color:${d.f99 > 50 ? '#ff8a7d' : d.f99 > 20 ? '#ffc58f' : '#9fc0ef'}">${d.f99}%</dd></div>
        ${d.f95 != null ? `<div><dt>95% 미달</dt><dd>${d.f95}%</dd></div><div><dt>평균 SLA</dt><dd>${d.sla.toFixed(2)}%</dd></div>` : ''}
      </dl>
      <p class="lc-n">${d.note}</p>`;
  };
  Object.entries(nodes).forEach(([k, n]) => {
    if (n.leaf) {
      const d = LEAVES[n.leaf];
      const g = svgEl('g', { class: 'node leaf', tabindex: 0, role: 'button', 'aria-label': `${d.title}, ${d.n}일, 99% 미달 ${d.f99}%` }, ts);
      svgEl('rect', { x: n.x - 52, y: n.y - 30, width: 104, height: 60, fill: heat(d.f99), stroke: 'rgba(21,32,58,.15)' }, g);
      const t1 = svgEl('text', { x: n.x, y: n.y - 2, 'text-anchor': 'middle', class: 't1' }, g);
      t1.textContent = d.f99.toFixed(1) + '%';
      t1.setAttribute('style', `font-family:var(--cond);font-size:20px;font-weight:700;fill:${d.f99 > 60 ? '#fff' : '#15203a'}`);
      const t2 = svgEl('text', { x: n.x, y: n.y + 18, 'text-anchor': 'middle', class: 't2' }, g);
      t2.textContent = fmt(d.n) + '일' + (d.rank ? ' · ' + d.rank + '위' : '');
      if (d.f99 > 60) t2.setAttribute('style', 'fill:#ffe5e1');
      g.addEventListener('click', () => selectLeaf(n.leaf));
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectLeaf(n.leaf); } });
      leafEls[n.leaf] = g;
    } else {
      const g = svgEl('g', { class: 'node split' }, ts);
      const w = Math.max(150, n.t.length * 12 + 24);
      svgEl('rect', { x: n.x - w / 2, y: n.y - 22, width: w, height: 44 }, g);
      const t1 = svgEl('text', { x: n.x, y: n.y - 3, 'text-anchor': 'middle', class: 't1' }, g); t1.textContent = n.t;
      const t2 = svgEl('text', { x: n.x, y: n.y + 14, 'text-anchor': 'middle', class: 't2' }, g); t2.textContent = n.s;
    }
  });
  const legendT = svgEl('text', { x: 10, y: 18, class: 'edge-lbl' }, ts);
  legendT.textContent = '끝 마디 숫자 = 99% 미달 비율, 색이 붉을수록 높음';
  selectLeaf('rrl');

  const IMP = [['부하율', 0.934], ['결근율', 0.039], ['날씨_폭염', 0.018], ['평균 근속(개월)', 0.010]];
  $('#impRows').innerHTML = IMP.map(([k, v]) => `<div class="imp"><span>${k}</span><div class="it"><div class="if" style="width:${v * 100}%"></div></div><span class="iv">${v.toFixed(3)}</span></div>`).join('');

  const RANK = ['rrl', 'rrr', 'rll', 'lr', 'rlr'].map(k => LEAVES[k]);
  $('#rankList').innerHTML = RANK.map(d => `
    <li>
      <span class="rc">${d.title}<small>${fmt(d.n)}일, 95% 미달 ${d.f95}%</small></span>
      <span class="rb" aria-hidden="true"><i style="width:${d.f99}%"></i></span>
      <span class="rv">${d.f99}%<small>99% 미달</small></span>
      <span class="rv">${d.sla.toFixed(2)}%<small>평균 SLA</small></span>
    </li>`).join('');

  /* ---------- calculator ---------- */
  const cD = $('#cD'), cA = $('#cA'), cP = $('#cP');
  const calc = () => {
    const D = parseFloat(cD.value), a = parseFloat(cA.value), P = parseFloat(cP.value);
    const ok = D > 0;
    const req = ok ? Math.ceil(D / (1.2 * 38 * 8)) : NaN;
    const plan = ok ? Math.ceil(req / (1 - a)) : NaN;
    $('#oReq').textContent = ok ? fmt(req) + '명' : '–';
    $('#oPlan').textContent = ok ? fmt(plan) + '명' : '–';
    const box = $('#oLoad').parentElement;
    if (ok && P > 0) {
      const load = D / (P * (1 - a) * 38 * 8);
      const idx = load < 1.0 ? 0 : load < 1.1 ? 1 : load < 1.2 ? 2 : load < 1.3 ? 3 : 4;
      const b = BINS[idx];
      $('#oLoad').textContent = load.toFixed(2);
      $('#oLoadNote').textContent = `과거 ${b.key} 구간: 99% 미달 ${b.f99}%` + (load >= 1.2 ? `, ${fmt(Math.max(0, plan - P))}명 부족` : '');
      box.classList.toggle('warn', load >= 1.2);
      box.classList.toggle('safe', load < 1.2);
    } else {
      $('#oLoad').textContent = '–';
      $('#oLoadNote').textContent = '계획 인원을 넣으면 계산됩니다';
      box.classList.remove('warn', 'safe');
    }
  };
  [cD, cA, cP].forEach(el => el.addEventListener('input', calc));
  calc();

  /* ---------- staffing simulator ---------- */
  const SIMP = [1.03, 1.30, 1.30, 1.61];
  const SBINS = [
    { key: '1.0 이하', lo: 0, hi: 1.0, n: 638, sla: 99.64, f99: 8.8 },
    { key: '1.0~1.1', lo: 1.0, hi: 1.1, n: 1443, sla: 99.63, f99: 8.5 },
    { key: '1.1~1.2', lo: 1.1, hi: 1.2, n: 297, sla: 99.25, f99: 14.1 },
    { key: '1.2~1.3', lo: 1.2, hi: 1.3, n: 172, sla: 95.36, f99: 52.9 },
    { key: '1.3 초과', lo: 1.3, hi: 9, n: 180, sla: 85.91, f99: 93.3 }];
  const simBtns = [...document.querySelectorAll('.sim-periods button')];
  const simPct = $('#simPct');
  if (simPct) {
    let sp = 2;
    // track: 0.9 -> 0%, 1.0 -> 20%, 1.2 -> 40%, 1.3 -> 60%, 1.7 -> 100%
    const pos = L => {
      const P = [[0.9, 0], [1.0, 20], [1.2, 40], [1.3, 60], [1.7, 100]];
      L = Math.max(0.9, Math.min(1.7, L));
      for (let i = 1; i < P.length; i++) if (L <= P[i][0]) return P[i - 1][1] + (L - P[i - 1][0]) / (P[i][0] - P[i - 1][0]) * (P[i][1] - P[i - 1][1]);
      return 100;
    };
    const sim = () => {
      const x = +simPct.value / 100, base = SIMP[sp], L = base / (1 + x);
      const b = SBINS.find(d => L <= d.hi && L > d.lo) || SBINS[0];
      $('#simPctLbl').textContent = '+' + simPct.value + '%';
      $('#simLoad').textContent = L.toFixed(2);
      $('#simBin').textContent = `부하율 ${b.key} 구간`;
      $('#simF99').textContent = b.f99.toFixed(1) + '%';
      $('#simDays').textContent = `과거 ${fmt(b.n)}일 기록`;
      $('#simSla').textContent = b.sla.toFixed(2) + '%';
      const need = Math.max(0, Math.ceil((base / 1.2 - 1) * 1000) / 10);
      $('#simNeed').textContent = need > 0 ? `1.2 아래로 내리려면 최소 +${need.toFixed(1)}%` : '이미 1.2 아래입니다';
      $('#simBase').style.left = pos(base) + '%';
      $('#simDot').style.left = pos(L) + '%';
      const box = $('#simLoadBox');
      box.classList.toggle('warn', L > 1.2); box.classList.toggle('safe', L <= 1.2);
      $('#simF99').parentElement.classList.toggle('warn', b.f99 > 50);
      $('#simF99').parentElement.classList.toggle('safe', b.f99 <= 15);
    };
    simBtns.forEach((btn, i) => btn.addEventListener('click', () => {
      sp = i; simBtns.forEach((o, j) => o.setAttribute('aria-checked', i === j)); sim();
    }));
    simPct.addEventListener('input', sim);
    sim();
  }

  /* scene cuts: reveal on scroll */
  const cuts = document.querySelectorAll('.cut');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.28 });
    cuts.forEach(c => io.observe(c));
  } else cuts.forEach(c => c.classList.add('in'));

  /* motion video: pause background music while the narrated video plays */
  const mv = $('#motionVideo');
  if (mv) mv.addEventListener('play', () => { const bb = $('#bgmBtn'); if (bb && bb.classList.contains('is-on')) bb.click(); });

  /* ---------- report reader ---------- */
  const PAGES = Array.from({ length: 30 }, (_, i) => `assets/pages/p-${String(i + 1).padStart(2, '0')}.jpg`);
  let pg = 0;
  const pgImg = $('#pgImg'), thumbs = $('#thumbs');
  thumbs.innerHTML = PAGES.map((p, i) => `<button aria-label="${i + 1}쪽" ${i === 0 ? 'aria-current="true"' : ''}><img src="${p}" alt="" loading="lazy"></button>`).join('');
  const go = i => {
    pg = Math.max(0, Math.min(PAGES.length - 1, i));
    pgImg.classList.add('fade');
    setTimeout(() => {
      pgImg.src = PAGES[pg]; pgImg.alt = `보고서 ${pg + 1}쪽`;
      pgImg.onload = () => pgImg.classList.remove('fade');
    }, reduce ? 0 : 140);
    $('#pgNum').textContent = pg + 1;
    $$('button', thumbs).forEach((b, k) => b.setAttribute('aria-current', k === pg));
    $('#pgPrev').disabled = pg === 0;
    $('#pgNext').disabled = pg === PAGES.length - 1;
    const tb = $$('button', thumbs)[pg];
    thumbs.scrollTo({ left: tb.offsetLeft - thumbs.clientWidth / 2 + tb.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
  };
  $('#pgPrev').addEventListener('click', () => go(pg - 1));
  $('#pgNext').addEventListener('click', () => go(pg + 1));
  $$('button', thumbs).forEach((b, i) => b.addEventListener('click', () => go(i)));
  $('#pgPrev').disabled = true;
  let readerInView = false;
  new IntersectionObserver(es => { readerInView = es[0].isIntersecting; }).observe($('.reader'));
  // swipe
  let sx = null;
  const stage = $('.reader-stage');
  stage.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 40) go(pg + (dx < 0 ? 1 : -1));
    sx = null;
  });

  /* ---------- gallery + lightbox ---------- */
  const FIGS = [
    '요일별 물량 및 SLA', '기간유형별 물량 vs 계획 인원', '기간유형별 SLA 분포', '날씨별 결근율', '날씨별 SLA', '부하율 vs SLA 산점도',
    '단기 비중별 SLA 및 UPH', '센터별 기간유형 평균 SLA', '센터별 월평균 SLA 추이', '기간유형 × 날씨 히트맵', '부하율 구간 × 기간유형 히트맵', '의사결정나무'
  ];
  const figSrc = i => `assets/fig/fig${String(i).padStart(2, '0')}.png`;
  $('#gallery').innerHTML = FIGS.map((t, i) => `<button class="fig" data-fig="${i + 1}"><img src="${figSrc(i + 1)}" alt="그림 ${i + 1}. ${t}" loading="lazy"><span>그림 ${i + 1}. ${t}</span></button>`).join('');
  const lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  let cur = 1, lastFocus = null;
  const openFig = i => {
    cur = ((i - 1 + FIGS.length) % FIGS.length) + 1;
    lbImg.src = figSrc(cur);
    lbImg.alt = `그림 ${cur}. ${FIGS[cur - 1]}`;
    lbCap.textContent = `그림 ${cur}. ${FIGS[cur - 1]}  (${cur} / ${FIGS.length})`;
    if (lb.hidden) { lastFocus = document.activeElement; lb.hidden = false; document.body.style.overflow = 'hidden'; $('#lbClose').focus(); }
  };
  const closeFig = () => { lb.hidden = true; document.body.style.overflow = ''; lastFocus && lastFocus.focus(); };
  document.addEventListener('click', e => {
    const f = e.target.closest('.fig[data-fig], .fig-link[data-fig]');
    if (f) openFig(+f.dataset.fig);
  });
  $('#lbClose').addEventListener('click', closeFig);
  $('#lbPrev').addEventListener('click', () => openFig(cur - 1));
  $('#lbNext').addEventListener('click', () => openFig(cur + 1));
  lb.addEventListener('click', e => { if (e.target === lb) closeFig(); });
  document.addEventListener('keydown', e => {
    if (!lb.hidden) {
      if (e.key === 'Escape') closeFig();
      if (e.key === 'ArrowLeft') openFig(cur - 1);
      if (e.key === 'ArrowRight') openFig(cur + 1);
      if (e.key === 'Tab') { // simple focus trap
        const f = [$('#lbClose'), $('#lbPrev'), $('#lbNext')];
        const i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
      return;
    }
    if (readerInView && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
      if (e.key === 'ArrowLeft') go(pg - 1);
      if (e.key === 'ArrowRight') go(pg + 1);
    }
  });
})();

/* 지난 작업: 사이트 안에서 바로 보기 */
(() => {
  const dlg = document.getElementById('wkDlg');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const body = document.getElementById('wkBody'), title = document.getElementById('wkTitle'), nw = document.getElementById('wkNew');
  const close = () => dlg.close();
  document.getElementById('wkClose').addEventListener('click', close);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => { body.innerHTML = ''; document.body.style.overflow = ''; });
  document.querySelectorAll('.works a[data-view]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const href = a.getAttribute('href'), name = a.querySelector('b').textContent;
      title.textContent = name; nw.href = href;
      const bgm = document.getElementById('bgmBtn');
      if (bgm && bgm.getAttribute('aria-pressed') === 'true') bgm.click();
      if (a.dataset.view === 'video') {
        const v = document.createElement('video');
        v.src = href; v.controls = true; v.autoplay = true; v.playsInline = true;
        body.appendChild(v);
      } else {
        const f = document.createElement('iframe');
        f.src = href; f.title = name; f.loading = 'eager'; f.allow = 'fullscreen; autoplay';
        body.appendChild(f);
      }
      body.dataset.kind = a.dataset.view;
      document.body.style.overflow = 'hidden';
      dlg.showModal();
    });
  });
})();
