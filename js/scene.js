/* 3D: один холст на весь экран, каждая модель рисуется в прямоугольнике своего .slot. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const P = window.SREZ;
const canvas = document.getElementById('gl');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-gl'); P.ready(); throw e;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);

/* своя «студия» для отражений: светлые полосы и красный бок */
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x24211f);
  const panel = (color, k, w, h, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(0xffffff, 5, 2.2, 9, [-6, 1, 3]);
  panel(0xfff1e0, 3, 9, 2.5, [0, 7, 1]);
  panel(0xe2482d, 3, 2, 8, [7, 0, -2]);
  panel(0xffffff, 1.6, 6, 6, [2, 0, 8]);
  panel(0xc9a062, 1.2, 10, 3, [0, -6, 2]);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return t;
}
const env = studio();

/* текстуры рисуем сами */
function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  return t;
}
const labelTex = () => canvasTex(2048, 256, (g, w, h) => {
  g.fillStyle = '#f3efed'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e2482d'; g.fillRect(0, h - 26, w, 26);
  g.fillStyle = '#0c0b0a'; g.textAlign = 'center';
  g.font = "800 104px Unbounded"; g.fillText('СРЕЗ', w / 2, 122);
  g.font = "400 34px Onest"; g.fillText('МАТОВАЯ ПОМАДА  ·  № 7  ·  100 мл', w / 2, 184);
  for (const x of [w * 0.17, w * 0.83]) {
    g.font = "italic 400 120px Playfair"; g.fillStyle = '#e2482d'; g.fillText('№ 7', x, 150);
  }
  g.fillStyle = '#0c0b0a'; g.font = "400 28px Onest";
  g.fillText('для укладки волос', 130, 76);
  g.fillText('средняя фиксация', w - 160, 76);
});
const stripeTex = () => canvasTex(512, 1024, (g, w, h) => {
  g.fillStyle = '#f3efed'; g.fillRect(0, 0, w, h);
  const step = h / 4;
  for (let i = -3; i < 8; i++) {
    const band = (off, size, color) => {
      g.fillStyle = color; g.beginPath();
      const y = i * step + off;
      g.moveTo(0, y); g.lineTo(w, y + step); g.lineTo(w, y + step + size); g.lineTo(0, y + size); g.fill();
    };
    band(0, step * 0.34, '#e2482d');
    band(step * 0.55, step * 0.18, '#17233f');
  }
});

const FOV = 28;
const views = [];
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; }, { passive: true });

function view(slotName, model, { size, update }) {
  const scene = new THREE.Scene();
  scene.environment = env;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xe2482d, 2.2); rim.position.set(4, 1, -3); scene.add(rim);
  const pivot = new THREE.Group(); pivot.add(model); scene.add(pivot);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  views.push({ el: document.querySelector(`[data-slot="${slotName}"]`), scene, camera, pivot, size, update });
}

/* центрируем модель по её габаритам */
function centered(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  const g = new THREE.Group();
  obj.position.sub(box.getCenter(new THREE.Vector3()));
  g.add(obj);
  return g;
}

let cssW = 0, cssH = 0;
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (w === cssW && h === cssH) return;
  cssW = w; cssH = h;
  /* ограничиваем число пикселей: на 3800 px и встроенной графике иначе тормозит */
  const budget = P.mobile ? 1.0e6 : 1.8e6;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, P.mobile ? 1.25 : 1.25, Math.sqrt(budget / (w * h))));
  renderer.setSize(w, h, false);
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let dirty = false, lastT = 0;
function render(time) {
  if (P.mobile && time - lastT < 1 / 32 /* на телефоне 30 кадров */) return;
  lastT = time;
  resize();
  const t = P.reduce ? 0 : time;
  const live = [];
  for (const v of views) {
    const r = v.el.getBoundingClientRect();
    if (r.width && r.bottom > 0 && r.top < cssH && r.right > 0 && r.left < cssW) live.push([v, r]);
  }
  if (!live.length) { if (dirty) { renderer.setScissorTest(false); renderer.clear(); dirty = false; } return; }
  renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
  for (const [v, r] of live) {
    const aspect = r.width / r.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    v.camera.aspect = aspect;
    v.camera.position.z = Math.max(v.size[1] / 2 / tan, v.size[0] / 2 / tan / aspect);
    v.camera.updateProjectionMatrix();
    v.update(t, v.pivot, r);
    const y = cssH - r.bottom;
    renderer.setViewport(r.left, y, r.width, r.height);
    renderer.setScissor(r.left, y, r.width, r.height);
    renderer.render(v.scene, v.camera);
  }
  dirty = true;
}

new GLTFLoader().load('assets/srez.glb', async (gltf) => {
  await Promise.all(['800 100px Unbounded', '400 30px Onest', 'italic 400 100px Playfair'].map((f) => document.fonts.load(f, 'СРЕЗ № 7 abc')));
  const get = (n) => gltf.scene.getObjectByName(n);
  const label = get('JarLabel');
  label.material = new THREE.MeshStandardMaterial({ map: labelTex(), roughness: 0.55, side: THREE.DoubleSide });
  const stripes = stripeTex(); stripes.wrapT = THREE.RepeatWrapping;
  get('PoleStripes').material = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.2, side: THREE.DoubleSide });

  /* три копии ножниц: герой, разрез, лента */
  const shears = () => {
    const m = get('Scissors').clone(true);
    const a = m.getObjectByName('ScissorsA'), b = m.getObjectByName('ScissorsB');
    m.position.set(0, -0.3, 0);
    const wrap = new THREE.Group(); wrap.add(m);
    return { wrap, open: (k) => { a.rotation.z = k; b.rotation.z = -k; } };
  };

  const hero = shears();
  view('hero', hero.wrap, { size: [3, 4.7], update: (t, p) => {
    const s = P.hero;
    hero.open(0.06 + 0.24 * Math.abs(Math.sin(t * 0.9 + s * 9)));
    p.rotation.set(-pointer.y * 0.35, Math.sin(t * 0.5) * 0.35 + pointer.x * 0.9 + s * 3.4, -0.5 + s * 1.2);
    p.position.y = Math.sin(t) * 0.06;
  } });

  const cutter = shears();
  cutter.wrap.rotation.z = -Math.PI / 2; /* лезвиями вправо */
  view('cut', cutter.wrap, { size: [4.3, 2.6], update: (t, p) => {
    cutter.open(0.02 + 0.3 * Math.abs(Math.sin(P.cut * 26)));
    p.rotation.x = 0.25;
  } });

  const third = shears();
  let near = 0;
  view('shears', third.wrap, { size: [3.2, 4.8], update: (t, p, r) => {
    const inside = Math.abs(pointer.x * innerWidth + innerWidth / 2 - (r.left + r.width / 2)) < r.width / 2;
    near += ((inside ? 1 : 0) - near) * 0.08;
    third.open((0.3 - 0.27 * near) * (0.75 + 0.25 * Math.sin(t * (2 + near * 6))));
    p.rotation.set(0.1, Math.sin(t * 0.6) * 0.5, 0.45);
  } });

  const clipper = centered(get('Clipper'));
  view('clipper', clipper, { size: [2.6, 3.7], update: (t, p) => {
    p.rotation.set(0.08, Math.sin(t * 0.55) * 0.75 + pointer.x * 0.6, -0.22);
  } });

  const comb = centered(get('Comb'));
  view('comb', comb, { size: [4, 3.2], update: (t, p) => {
    p.rotation.set(Math.sin(t * 0.7) * 0.35, Math.sin(t * 0.45) * 0.5 + pointer.x * 0.5, 0.35);
  } });

  const razorObj = get('Razor');
  get('RazorHandle').rotation.z = -2.55; /* раскрываем бритву */
  const razor = centered(razorObj);
  view('razor', razor, { size: [4.1, 3.4], update: (t, p) => {
    p.rotation.set(Math.sin(t * 0.8) * 0.3, Math.sin(t * 0.5) * 0.6 + pointer.x * 0.5, 0.28);
  } });

  const jarObj = get('Jar'), lid = get('JarLid'), jar = new THREE.Group();
  jarObj.position.set(0, -0.35, 0); jar.add(jarObj);
  view('jar', jar, { size: [3.2, 3.9], update: (t, p) => {
    const s = P.jar, open = smooth(0.52, 0.86, s);
    p.rotation.set(0.22 + open * 0.3, -Math.PI * 2 * (1 - smooth(0, 0.55, s)) + Math.sin(t * 0.6) * 0.18, 0);
    p.position.y = -open * 0.25;
    lid.position.y = open * 0.85;
    lid.position.x = open * 0.2;
    lid.rotation.z = -open * 0.28;
  } });

  const pole = centered(get('Pole'));
  view('pole', pole, { size: [1.6, 3.9], update: (t, p) => {
    stripes.offset.y = (t * 0.18) % 1;
    p.rotation.set(0.06, t * 0.3, 0);
  } });

  gsap.ticker.add(render);
  P.ready();
}, undefined, (err) => {
  console.error('Не удалось загрузить модели', err);
  document.documentElement.classList.add('no-gl'); P.ready();
});
