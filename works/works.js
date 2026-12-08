(() => {
  'use strict';
  const dlg = document.getElementById('viewer'), body = document.getElementById('vBody'), title = document.getElementById('vTitle');
  const DECK = Array.from({ length: 16 }, (_, i) => `deck/s-${String(i + 1).padStart(2, '0')}.jpg`);
  const close = () => { body.replaceChildren(); if (dlg.open) dlg.close(); };
  document.getElementById('vClose').addEventListener('click', close);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => body.replaceChildren());
  const open = (kind, src, t) => {
    body.replaceChildren(); title.textContent = t || '';
    if (kind === 'video') {
      const v = document.createElement('video');
      v.src = src; v.controls = true; v.autoplay = true; v.playsInline = true;
      body.appendChild(v);
    } else if (kind === 'frame' || kind === 'pdf') {
      const f = document.createElement('iframe');
      f.src = src; f.title = t || '작업 보기';
      if (kind === 'pdf') f.className = 'doc';
      f.setAttribute('allow', 'autoplay; fullscreen');
      body.appendChild(f);
    } else if (kind === 'deck') {
      let i = 0;
      const wrap = document.createElement('div'); wrap.className = 'deck';
      const img = document.createElement('img'); img.alt = '발표자료';
      const bar = document.createElement('div'); bar.className = 'deck-bar';
      const prev = document.createElement('button'); prev.type = 'button'; prev.textContent = '이전';
      const cnt = document.createElement('span');
      const next = document.createElement('button'); next.type = 'button'; next.textContent = '다음';
      const show = () => { img.src = DECK[i]; img.alt = `발표자료 ${i + 1}쪽`; cnt.textContent = `${i + 1} / ${DECK.length}`; };
      prev.onclick = () => { i = (i + DECK.length - 1) % DECK.length; show(); };
      next.onclick = () => { i = (i + 1) % DECK.length; show(); };
      img.onclick = next.onclick;
      dlg.onkeydown = e => { if (e.key === 'ArrowRight') next.onclick(); if (e.key === 'ArrowLeft') prev.onclick(); };
      bar.append(prev, cnt, next); wrap.append(img, bar); body.appendChild(wrap); show();
    }
    dlg.showModal();
  };
  document.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => open(b.dataset.play, b.dataset.src, b.dataset.title)));
  // reveal
  const items = document.querySelectorAll('.work .body, .work .media, .more');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach(el => el.classList.add('rv'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.2 });
    items.forEach(el => io.observe(el));
  }
})();
