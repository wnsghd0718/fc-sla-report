/* 어려운 용어 옆 한 줄 설명.
   각 장(section)마다 용어가 처음 나오는 곳에 점선 밑줄을 긋고, 마우스를 올리거나 누르면 설명이 뜬다.
   같은 설명은 #glossary 용어 사전에도 모아 둔다. */
(() => {
  'use strict';
  const T = [
    ['SLA', '약속한 시간 안에 출고한 주문의 비율. 99%면 100건 중 99건을 제때 보냈다는 뜻.'],
    ['부하율', '그날 일의 양 ÷ 출근한 사람이 처리할 수 있는 양. 1.2면 일이 처리 능력보다 20% 많다는 뜻.'],
    ['결근율', '계획한 인원 중 나오지 않은 사람의 비율.'],
    ['근속', '한 센터에서 일한 기간. 길수록 손이 빠른 숙련 인력.'],
    ['백로그', '그날 처리하지 못하고 다음 날로 밀린 주문 건수.'],
    ['UPH', '한 사람이 1시간에 처리하는 건수(Units Per Hour). 이 분석은 38건을 기준으로 씀.'],
    ['단기 근로자', '일용직·단기 계약처럼 짧게 일하는 인력. 아직 일이 손에 덜 익은 경우가 많음.'],
    ['의사결정나무', '"부하율이 1.2보다 큰가?" 같은 예/아니오 질문으로 데이터를 계속 나눠, 미달이 몰리는 조건을 찾는 방법. 스무고개와 비슷함.'],
    ['끝 마디', '의사결정나무에서 더 나누지 않은 마지막 묶음. 묶음마다 "이런 날은 미달이 몇 %"가 나옴.'],
    ['변수 중요도', '나무가 데이터를 나눌 때 그 조건이 얼마나 큰 역할을 했는지. 클수록 결과를 많이 좌우함.'],
    ['클래스 균형', '미달일이 전체의 18%뿐이라 무시되지 않도록, 미달일에 무게를 더 주는 설정.'],
    ['교차검증', '데이터를 5조각으로 나눠 4조각으로 배우고 1조각으로 시험하기를 5번 반복. 운 좋게 맞은 건지 확인하는 방법.'],
    ['시간 분할', '2025년 기록으로만 배우고 2026년 기록으로 시험. 앞으로도 통하는지 확인하는 방법.'],
    ['균형 정확도', '정상일을 맞힌 비율과 미달일을 맞힌 비율의 평균. 미달일이 적을 때 그냥 정확도보다 공정한 점수.'],
    ['정확도', '전체 날 중 모델이 맞힌 날의 비율.'],
    ['재현율', '실제 미달일 중 모델이 "미달"이라고 미리 잡아낸 비율.'],
    ['정밀도', '모델이 "미달"이라고 한 날 중 실제로 미달이었던 비율.'],
    ['ROC AUC', '미달일과 정상일을 얼마나 잘 구분하는지 나타낸 점수. 0.5는 동전 던지기, 1은 완벽.'],
    ['AUC', '미달일과 정상일을 얼마나 잘 구분하는지 나타낸 점수. 0.5는 동전 던지기, 1은 완벽.'],
    ['카이제곱', '두 그룹의 비율 차이(예: 73.6% vs 9.3%)가 우연히 생긴 것인지 확인하는 통계 검정.'],
    ['p < 0.001', '차이가 우연이라면 이런 결과가 나올 확률이 0.1%도 안 된다는 뜻. 보통 5%보다 작으면 우연이 아니라고 봄.'],
    ['오즈비', '오즈(미달일 수 ÷ 정상일 수)가 다른 그룹의 몇 배인지. 1.2 초과일은 259÷93, 이하일은 221÷2,157이라 약 27배. 미달 비율로 보면 73.6%와 9.3%로 약 8배.'],
    ['로지스틱 회귀', '여러 조건(부하율, 근속 등)을 넣으면 어떤 일이 일어날 확률을 0~100%로 계산해 주는 식.'],
    ['임계점', '그 값을 넘는 순간 결과가 갑자기 나빠지는 지점.'],
    ['통제선', '넘지 않도록 관리하는 기준선. 이 보고서에서는 부하율 1.2.'],
    ['히트맵', '표의 칸을 색 진하기로 칠해, 값이 큰 곳이 한눈에 보이게 한 그림.'],
    ['산점도', '하루를 점 하나로 찍어 두 값(부하율과 SLA)의 관계를 보는 그림.'],
    ['FC', '풀필먼트센터(Fulfillment Center). 상품을 보관하고 포장해 내보내는 물류센터.'],
    ['가상 데이터', '수업용으로 만든 연습 데이터. 실제 쿠팡 운영 기록이 아님.'],
    ['파생변수', '원래 데이터에 없던 값을 계산해서 새로 만든 변수. 예: 부하율, 결근율.'],
    ['기간유형', '평상시·명절·프로모션·프로모션+명절 네 가지로 날을 나눈 것.']
  ];
  const MAP = new Map(T);
  // 긴 용어부터 찾아야 "ROC AUC"가 "AUC"보다 먼저 잡힌다
  const KEYS = T.map(t => t[0]).sort((a, b) => b.length - a.length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\<]/g, '\\$&');
  const RE = new RegExp(KEYS.map(k => (/^[A-Za-z]/.test(k) ? '(?<![A-Za-z])' : '') + esc(k) + (/[A-Za-z]$/.test(k) ? '(?![A-Za-z])' : '')).join('|'));
  const SKIP = 'h1,h2,script,style,svg,canvas,button,a,label,input,select,textarea,nav,dfn,.term,.h3d,.prologue,.cut,.tabs,.af-tabs,.pr,.glossary,.reader,.gallery,.works,.wk-dlg,.files,.chart-legend,.rk-presets,.lr-scale,.sim-ticks,.hm-grid,caption,thead,code,.formula,.f';

  const tip = document.createElement('div');
  tip.className = 'term-pop'; tip.id = 'termPop'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
  document.body.appendChild(tip);
  let current = null;
  const place = el => {
    const r = el.getBoundingClientRect();
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = r.left + r.width / 2 - w / 2;
    x = Math.max(10, Math.min(innerWidth - w - 10, x));
    let y = r.bottom + 8;
    if (y + h > innerHeight - 8) y = r.top - h - 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  let shownAt = 0;
  const show = el => {
    if (current !== el) shownAt = Date.now();
    if (current && current !== el) current.removeAttribute('aria-describedby');
    current = el;
    tip.innerHTML = '';
    const b = document.createElement('b'); b.textContent = el.dataset.term;
    const p = document.createElement('span'); p.textContent = MAP.get(el.dataset.term);
    tip.append(b, p);
    el.setAttribute('aria-describedby', 'termPop');
    place(el);
  };
  const hide = () => { tip.hidden = true; if (current) current.removeAttribute('aria-describedby'); current = null; };

  const wrap = (node, m) => {
    const t = node.nodeValue, i = m.index, k = m[0];
    const after = node.splitText(i); after.nodeValue = t.slice(i + k.length);
    const el = document.createElement('dfn');
    el.className = 'term'; el.tabIndex = 0; el.dataset.term = k; el.textContent = k;
    node.parentNode.insertBefore(el, after);
    return after;
  };

  document.querySelectorAll('main > section').forEach(sec => {
    if (sec.matches('.h3d,.prologue,.cut,#works,#report')) return;
    const seen = new Set();
    const walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.nodeValue.trim() && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      let node = n, guard = 0;
      while (node && guard++ < 6) {
        const txt = node.nodeValue;
        let m = null, re = new RegExp(RE.source, 'g'), x;
        while ((x = re.exec(txt))) { const key = x[0] === 'AUC' && seen.has('ROC AUC') ? null : x[0]; if (key && !seen.has(key)) { m = x; break; } }
        if (!m) break;
        seen.add(m[0]); if (m[0] === 'ROC AUC') seen.add('AUC');
        node = wrap(node, m);
      }
    });
  });

  document.addEventListener('mouseover', e => { const t = e.target.closest('.term'); if (t) show(t); });
  document.addEventListener('mouseout', e => { const t = e.target.closest('.term'); if (t && !t.contains(e.relatedTarget) && document.activeElement !== t) hide(); });
  document.addEventListener('focusin', e => { const t = e.target.closest('.term'); if (t) show(t); });
  document.addEventListener('focusout', e => { if (e.target.closest('.term')) hide(); });
  document.addEventListener('click', e => {
    const t = e.target.closest('.term');
    if (t) { e.preventDefault(); (current === t && !tip.hidden && Date.now() - shownAt > 500) ? hide() : show(t); }
    else if (!e.target.closest('.term-pop')) hide();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  addEventListener('scroll', () => { if (current && !tip.hidden) place(current); }, { passive: true });

  // 용어 사전 채우기
  const g = document.getElementById('glossaryList');
  if (g) {
    const seenDef = new Set();
    T.forEach(([k, v]) => {
      if (k === 'AUC') return; if (seenDef.has(v + k)) return; seenDef.add(v + k);
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      const div = document.createElement('div'); div.append(dt, dd); g.appendChild(div);
    });
  }
})();
