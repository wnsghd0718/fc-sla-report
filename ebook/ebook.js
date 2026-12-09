(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const TOTAL_PDF = 28;
  const RATIO = 911 / 1288; // 쪽 가로:세로
  const TOC = [
    ['표지', '', 1], ['한눈에 보는 결론', '', 2], ['목차', '', 3], ['요약', '', 4], ['분석 개요', '1', 5], ['데이터 설명', '2', 6],
    ['분석 방법, 의사결정나무 설정', '3', 8], ['기간유형: 물량과 인력 계획의 격차', '4.1', 9], ['부하율: SLA가 꺾이는 임계점 1.2', '4.2', 10],
    ['날씨: 폭염·한파·눈', '4.3', 11], ['요일: 월요일 피크', '4.4', 13], ['단기 근로자 비중', '4.5', 14], ['센터별 비교', '4.6', 15],
    ['복합 조건 히트맵', '4.7', 16], ['의사결정나무로 찾은 붕괴 규칙', '4.8', 17],
    ['시사점 및 제언', '5', 19], ['후속 과제, 분석의 한계', '5.3', 20],
    ['AI 활용 과정: 사용한 AI와 Prompt', '6', 21], ['AI 결과물 수정·보완·제거', '6.3', 22], ['웹사이트·e-book·모션 제작', '6.4', 25], ['생성형 AI 이미지', '6.5', 26]
  ];
  const srcs = Array.from({ length: TOTAL_PDF }, (_, i) => `../assets/pages/p-${String(i + 1).padStart(2, '0')}.jpg`);

  /* ---------- build pages ---------- */
  const book = $('#book');
  const mk = (cls, inner, density) => {
    const d = document.createElement('div');
    d.className = 'page ' + cls;
    if (density) d.dataset.density = density;
    d.innerHTML = inner;
    return d;
  };
  book.appendChild(mk('cover hard', `<div class="pc" style="background-image:url('${srcs[0]}')"></div>`, 'hard'));
  for (let i = 1; i < TOTAL_PDF; i++) {
    book.appendChild(mk('', `<div class="pc" style="background-image:url('${srcs[i]}')"></div>`));
  }
  book.appendChild(mk('hard back', `
    <div class="backcover">
      <div class="bars" aria-hidden="true"><i style="height:40%;background:#4a7cc0"></i><i style="height:70%;background:#e8964a"></i><i style="height:100%;background:#d9483b"></i></div>
      <div>
        <h2>부하율을 <span class="num">1.2</span> 아래로,<br>결근과 숙련도는 그다음에.</h2>
        <p>5개 FC, 546일, 2,730행의 기록에서 찾은 SLA 붕괴 조건과 인력계획 기준을 정리했습니다.</p>
      </div>
      <div class="meta">한림대학교 경영학과 20212954<br>AI 스마트워크 쿠팡 PBL 문제 1<br>PBL 문제집 제공 가상 데이터 기반이며 실제 쿠팡 실적이 아닙니다.<br>표지: 생성형 AI(Claude) 제작</div>
    </div>`, 'hard'));
  const PAGES = TOTAL_PDF + 1; // 표지~28쪽 + 뒤표지

  /* ---------- size ---------- */
  const stage = $('#stage'), shell = $('#shell');
  const fit = () => {
    const sw = stage.clientWidth - (innerWidth > 820 ? 168 : 16);
    const sh = stage.clientHeight - (innerWidth > 820 ? 44 : 24);
    const portrait = sw < 640;
    const pageW = Math.min(portrait ? sw : sw / 2, sh * RATIO);
    shell.style.width = Math.floor(portrait ? pageW : pageW * 2) + 'px';
    return { pageW: Math.floor(pageW), pageH: Math.floor(pageW / RATIO) };
  };

  /* ---------- flip sound (Web Audio로 직접 합성) ---------- */
  let ac = null, soundOn = true;
  try { soundOn = localStorage.getItem('fcEbookSound') !== 'off'; } catch (e) {}
  const soundBtn = $('#soundBtn');
  soundBtn.setAttribute('aria-pressed', soundOn);
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', soundOn);
    try { localStorage.setItem('fcEbookSound', soundOn ? 'on' : 'off'); } catch (e) {}
  });
  const flipSound = () => {
    if (!soundOn) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const dur = 0.32, n = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, n, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.25)), 2) * (1 - t);
      }
      const src = ac.createBufferSource(); src.buffer = buf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
      bp.frequency.setValueAtTime(1800, ac.currentTime);
      bp.frequency.exponentialRampToValueAtTime(5200, ac.currentTime + dur);
      const g = ac.createGain(); g.gain.value = 0.16;
      src.connect(bp).connect(g).connect(ac.destination);
      src.start();
    } catch (e) {}
  };

  /* ---------- preload, then open ---------- */
  const ldFill = $('#ldFill'), ldText = $('#ldText');
  let loaded = 0;
  Promise.all(srcs.map(s => new Promise(res => {
    const im = new Image();
    im.onload = im.onerror = () => { loaded++; ldFill.style.width = (loaded / srcs.length * 100) + '%'; ldText.textContent = `책을 펼치는 중 (${loaded}/${srcs.length})`; res(); };
    im.src = s;
  }))).then(init);

  let pf;
  function init() {
    const sz = fit();
    pf = new St.PageFlip(book, {
      width: sz.pageW, height: sz.pageH, size: 'stretch',
      minWidth: 260, maxWidth: 1400, minHeight: 330, maxHeight: 1800,
      showCover: true, usePortrait: true, drawShadow: true, maxShadowOpacity: 0.45,
      flippingTime: 760, mobileScrollSupport: false, autoSize: true, startZIndex: 2
    });
    pf.loadFromHTML(document.querySelectorAll('#book .page'));
    pf.on('flip', e => { update(e.data); });
    pf.on('changeState', e => { if (e.data === 'flipping') flipSound(); });
    pf.on('changeOrientation', () => update(pf.getCurrentPageIndex()));
    $('#loading').classList.add('done');
    shell.classList.add('ready');
    const start = parseInt(new URLSearchParams(location.search).get('p'), 10);
    if (start > 1 && start <= TOTAL_PDF) pf.turnToPage(start - 1);
    update(pf.getCurrentPageIndex());
  }

  /* ---------- UI ---------- */
  const where = $('#where'), scrub = $('#scrub'), prev = $('#prevBtn'), next = $('#nextBtn');
  scrub.max = PAGES - 1;
  const label = i => i === 0 ? '표지' : i >= PAGES - 1 ? '뒤표지' : `${i + 1}쪽`;
  function update(i) {
    const land = pf && pf.getOrientation() === 'landscape';
    let txt;
    if (land && i > 0 && i < PAGES - 1) {
      const l = i % 2 === 1 ? i : i - 1;
      const r = Math.min(l + 1, PAGES - 1);
      txt = r >= PAGES - 1 ? `<b>${l + 1}</b>쪽 / ${TOTAL_PDF}` : `<b>${l + 1}–${r + 1}</b>쪽 / ${TOTAL_PDF}`;
    } else {
      txt = i === 0 ? '<b>표지</b>' : i >= PAGES - 1 ? '<b>뒤표지</b>' : `<b>${i + 1}</b>쪽 / ${TOTAL_PDF}`;
    }
    where.innerHTML = txt;
    scrub.value = i;
    scrub.setAttribute('aria-valuetext', label(i));
    prev.disabled = i === 0;
    next.disabled = i >= PAGES - 1 || (land && i >= PAGES - 2);
    document.querySelectorAll('.toc button').forEach(b => {
      const p = +b.dataset.p - 1;
      b.classList.toggle('on', p === i || (land && i > 0 && (p === i || p === i + 1 || p === i - 1) && Math.floor((p + 1) / 2) === Math.floor((i + 1) / 2)));
    });
  }
  prev.addEventListener('click', () => pf && pf.flipPrev());
  next.addEventListener('click', () => pf && pf.flipNext());
  scrub.addEventListener('input', () => { if (pf) { pf.turnToPage(+scrub.value); update(+scrub.value); } });
  document.addEventListener('keydown', e => {
    if (!pf || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft') pf.flipPrev();
    if (e.key === 'ArrowRight') pf.flipNext();
    if (e.key === 'Home') pf.turnToPage(0), update(0);
    if (e.key === 'End') pf.turnToPage(PAGES - 1), update(PAGES - 1);
    if (e.key === 'Escape') closeToc();
  });

  const tocBtn = $('#tocBtn'), tocList = $('#tocList');
  tocList.innerHTML = TOC.map(([t, n, p]) => `<li><button data-p="${p}"><span class="n">${n}</span><span>${t}</span><span class="p">${p === 1 ? '' : p + '쪽'}</span></button></li>`).join('');
  const closeToc = () => { tocList.hidden = true; tocBtn.setAttribute('aria-expanded', 'false'); };
  tocBtn.addEventListener('click', e => {
    e.stopPropagation();
    const open = tocList.hidden;
    tocList.hidden = !open;
    tocBtn.setAttribute('aria-expanded', String(open));
  });
  tocList.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !pf) return;
    const i = +b.dataset.p - 1;
    flipSound();
    pf.turnToPage(i); update(i); closeToc();
  });
  document.addEventListener('click', e => { if (!e.target.closest('.toc-wrap')) closeToc(); });

  const fsBtn = $('#fsBtn');
  if (!document.fullscreenEnabled) fsBtn.hidden = true;
  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  });

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fit(); if (pf) pf.update(); }, 120); });
})();
