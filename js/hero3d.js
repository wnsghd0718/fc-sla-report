/* 첫 화면 3D 장면: 2,730개의 하루를 상자로 세운다.
   상자 수·구간별 SLA 미달 비율은 보고서 표 7(부하율 구간별 SLA)에서 가져왔다.
   구간 안에서의 부하율 값과 칸 배치는 구간 범위 안에 고르게 나눈 것이다. */
import * as THREE from './vendor/three.module.min.js';

const host = document.getElementById('hero3d');
const tip = document.getElementById('h3dTip');
const tag = document.getElementById('h3dTag');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function fail() { host.classList.add('no-webgl'); }

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) { fail(); }

if (renderer) {
  const BIN = [
    { key: '1.0 이하', n: 638, lo: 0.86, hi: 1.0, f99: 8.8, f95: 0.0, sla: 99.64 },
    { key: '1.0~1.1', n: 1443, lo: 1.0, hi: 1.1, f99: 8.5, f95: 0.1, sla: 99.63 },
    { key: '1.1~1.2', n: 297, lo: 1.1, hi: 1.2, f99: 14.1, f95: 3.4, sla: 99.25 },
    { key: '1.2~1.3', n: 172, lo: 1.2, hi: 1.3, f99: 52.9, f95: 36.0, sla: 95.36 },
    { key: '1.3 초과', n: 180, lo: 1.3, hi: 1.72, f99: 93.3, f95: 86.1, sla: 85.91 }
  ];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cells = [];
  BIN.forEach((b, bi) => {
    const nb = Math.round(b.n * b.f95 / 100), nm = Math.round(b.n * b.f99 / 100) - nb;
    // 상태 칸 수를 정확히 맞춘 뒤 섞는다
    const st = Array.from({ length: b.n }, (_, i) => (i < nb ? 2 : i < nb + nm ? 1 : 0));
    for (let i = st.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [st[i], st[j]] = [st[j], st[i]]; }
    for (let i = 0; i < b.n; i++) cells.push({ L: b.lo + (b.hi - b.lo) * ((i + rnd()) / b.n), s: st[i], bi });
  });
  cells.sort((a, b) => a.L - b.L);

  const scene = new THREE.Scene();
  const BG = new THREE.Color('#05080f');
  scene.background = BG;
  scene.fog = new THREE.Fog(BG, 70, 165);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.prepend(renderer.domElement);

  const ROWS = 26, PX = 0.62, PZ = 1.0, HS = 11;
  const cols = Math.ceil(cells.length / ROWS);
  const geo = new THREE.BoxGeometry(0.6, 1, 0.78); geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 });
  const mesh = new THREE.InstancedMesh(geo, mat, cells.length);
  const COL = [new THREE.Color('#3f6fb5'), new THREE.Color('#f09a4c').multiplyScalar(1.25), new THREE.Color('#ff4a3a').multiplyScalar(1.25)];
  const pos = cells.map((c, i) => ({ x: (Math.floor(i / ROWS) - cols / 2) * PX, z: ((i % ROWS) - ROWS / 2) * PZ, h: Math.max(0.2, (c.L - 0.8) * HS) }));
  cells.forEach((c, i) => mesh.setColorAt(i, COL[c.s]));
  scene.add(mesh);
  const m4 = new THREE.Matrix4();
  const setHeights = k => {
    // k: 0..1 등장 진행. 부하율이 낮은 쪽부터 차례로 솟는다
    for (let i = 0; i < cells.length; i++) {
      const d = i / cells.length * 0.55;
      const t = Math.min(1, Math.max(0, (k - d) / 0.45));
      const e = 1 - Math.pow(1 - t, 3);
      m4.makeScale(1, Math.max(0.001, pos[i].h * e), 1); m4.setPosition(pos[i].x, 0, pos[i].z);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const ph = (1.2 - 0.8) * HS;
  const pg = new THREE.PlaneGeometry(cols * PX + 6, ROWS * PZ + 6);
  const plane = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: '#ff9a4a', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2; plane.position.y = ph; scene.add(plane);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(pg), new THREE.LineBasicMaterial({ color: '#ffb27a', transparent: true }));
  edge.rotation.x = -Math.PI / 2; edge.position.y = ph; scene.add(edge);
  const grid = new THREE.GridHelper(300, 150, '#13203a', '#0c1628'); grid.position.y = -0.01; scene.add(grid);
  scene.add(new THREE.HemisphereLight('#a8c4ff', '#0a0f1c', 1.1));
  const dl = new THREE.DirectionalLight('#ffffff', 2.2); dl.position.set(-30, 50, 40); scene.add(dl);
  const glow = new THREE.PointLight('#ff7a3a', 600, 60); glow.position.set(cols * PX * 0.38, ph + 4, 0); scene.add(glow);

  // camera rig
  const target = new THREE.Vector3(9, -6, -6);
  const base = { r: 91, yaw: -0.5, pitch: 0.45 };
  let yaw = base.yaw, yawT = base.yaw, pitch = base.pitch, pitchT = base.pitch;
  let W = 1, H = 1, mobile = false;
  const place = () => {
    const r = base.r * (mobile ? 1.18 : 1);
    cam.position.set(target.x + r * Math.cos(pitch) * Math.sin(yaw), target.y + r * Math.sin(pitch), target.z + r * Math.cos(pitch) * Math.cos(yaw));
    cam.lookAt(mobile ? new THREE.Vector3(12, -17, -6) : target);
  };
  const resize = () => {
    W = host.clientWidth; H = host.clientHeight; mobile = W / H < 0.9;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.setSize(W, H); cam.aspect = W / H; cam.fov = mobile ? 50 : 32; cam.updateProjectionMatrix();
  };
  const v = new THREE.Vector3();
  const placeTag = () => {
    v.set(cols * PX / 2 + 3, ph, -ROWS / 2 - 3).project(cam);
    tag.style.transform = `translate(${((v.x + 1) / 2 * W - 150).toFixed(0)}px, ${((1 - v.y) / 2 * H - 22).toFixed(0)}px)`;
  };

  // drag to rotate
  let drag = null;
  host.addEventListener('pointerdown', e => { if (e.target.closest('a,button')) return; drag = { x: e.clientX, y: e.clientY, yaw: yawT, pitch: pitchT }; host.classList.add('grab'); });
  addEventListener('pointerup', () => { drag = null; host.classList.remove('grab'); });
  addEventListener('pointermove', e => {
    if (drag) {
      yawT = Math.max(-1.4, Math.min(0.6, drag.yaw - (e.clientX - drag.x) * 0.004));
      pitchT = Math.max(0.15, Math.min(0.95, drag.pitch + (e.clientY - drag.y) * 0.003));
    }
  });

  // hover tooltip (bin info)
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let hoverEvt = null;
  host.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') hoverEvt = e; });
  host.addEventListener('pointerleave', () => { hoverEvt = null; tip.classList.remove('show'); });
  const STATUS = ['SLA 99% 이상', '95~99% 목표 미달', '95% 미만 심각 붕괴'];
  const doHover = () => {
    if (!hoverEvt || drag) return;
    const r = host.getBoundingClientRect();
    mouse.set((hoverEvt.clientX - r.left) / r.width * 2 - 1, -(hoverEvt.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(mouse, cam);
    const hit = ray.intersectObject(mesh)[0];
    if (hit) {
      const c = cells[hit.instanceId], b = BIN[c.bi];
      tip.innerHTML = `<b>부하율 ${b.key}</b> 구간 · ${b.n.toLocaleString('ko-KR')}일<br>99% 미달 <b>${b.f99}%</b> · 평균 SLA ${b.sla}%<br><span>이 칸: ${STATUS[c.s]}</span>`;
      tip.style.transform = `translate(${hoverEvt.clientX - r.left + 16}px, ${hoverEvt.clientY - r.top + 16}px)`;
      tip.classList.add('show');
    } else tip.classList.remove('show');
    hoverEvt = null;
  };

  let t0 = null, visible = true, raf = 0;
  const INTRO = 2.6;
  const frame = now => {
    raf = 0;
    if (t0 === null) t0 = now;
    const t = (now - t0) / 1000;
    const k = reduce ? 1 : Math.min(1, t / INTRO);
    if (k <= 1) setHeights(k);
    const pk = reduce ? 1 : Math.min(1, Math.max(0, (t - INTRO * 0.7) / 0.8));
    plane.material.opacity = 0.13 * pk; edge.material.opacity = pk; tag.style.opacity = pk;
    if (!reduce && !drag) { yawT += (base.yaw + Math.sin(t * 0.12) * 0.12 - yawT) * 0.01; }
    yaw += (yawT - yaw) * 0.08; pitch += (pitchT - pitch) * 0.08;
    place(); placeTag(); doHover();
    renderer.render(scene, cam);
    if (visible && !(reduce && k >= 1 && !drag)) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new ResizeObserver(() => { resize(); kick(); }).observe(host);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) kick(); }).observe(host);
  addEventListener('pointermove', () => { if (drag) kick(); });
  host.addEventListener('pointermove', kick);
  resize(); kick();
  host.classList.add('ready');
  window.__hero3d = { frameAt: s => { t0 = performance.now() - s * 1000; kick(); } };
}
