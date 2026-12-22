// Efeitos visuais imperativos: explosão de corações, textos flutuantes,
// faixas e confete. Desenham numa camada fixa por cima de tudo.

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let layer: HTMLDivElement | null = null;
let canvas: HTMLCanvasElement | null = null;

const getLayer = () => {
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  return layer;
};

const getCanvas = () => {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'confetti';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
  }
  return canvas;
};

export const cardElement = (index: number) =>
  document.querySelector<HTMLElement>(`[data-card="${index}"]`);

const centerOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

const removeLater = (el: Element, ms: number) => setTimeout(() => el.remove(), ms);

const heartBurst = (el: Element | null, count = 8) => {
  if (!el || reduceMotion()) return;
  const { x, y } = centerOf(el);
  for (let i = 0; i < count; i++) {
    const heart = document.createElement('span');
    heart.className = 'burst-heart';
    heart.textContent = i % 4 === 0 ? '✦' : '♥';
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 50 + Math.random() * 60;
    heart.style.left = `${x}px`;
    heart.style.top = `${y}px`;
    heart.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    heart.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    heart.style.setProperty('--rot', `${Math.random() * 90 - 45}deg`);
    heart.style.setProperty('--size', `${14 + Math.random() * 14}px`);
    if (i % 3 === 0) heart.style.color = '#fbbf24';
    getLayer().appendChild(heart);
    removeLater(heart, 950);
  }
};

const floatText = (el: Element | null, text: string, variant = '') => {
  if (!el) return;
  const { x, y } = centerOf(el);
  const span = document.createElement('span');
  span.className = `float-text ${variant}`;
  span.textContent = text;
  span.style.left = `${x}px`;
  span.style.top = `${y}px`;
  getLayer().appendChild(span);
  removeLater(span, 1150);
};

let currentBanner: HTMLDivElement | null = null;
const banner = (text: string, variant = '') => {
  currentBanner?.remove();
  const div = document.createElement('div');
  div.className = `banner ${variant}`;
  div.textContent = text;
  getLayer().appendChild(div);
  currentBanner = div;
  removeLater(div, 1350);
};

/* ---------- Confete ---------- */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  wobble: number;
  heart: boolean;
  life: number;
}

let particles: Particle[] = [];
let rafId: number | null = null;
const colors = ['#fb7194', '#f04673', '#ffc8d6', '#fbbf24', '#ffffff', '#8f3b63'];

const drawHeart = (c: CanvasRenderingContext2D, size: number) => {
  c.beginPath();
  c.moveTo(0, size * 0.3);
  c.bezierCurveTo(0, 0, -size * 0.5, 0, -size * 0.5, size * 0.3);
  c.bezierCurveTo(-size * 0.5, size * 0.6, 0, size * 0.8, 0, size);
  c.bezierCurveTo(0, size * 0.8, size * 0.5, size * 0.6, size * 0.5, size * 0.3);
  c.bezierCurveTo(size * 0.5, 0, 0, 0, 0, size * 0.3);
  c.fill();
};

const step = () => {
  const cv = getCanvas();
  const c = cv.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of particles) {
    p.vy += 0.12;
    p.vx *= 0.99;
    p.x += p.vx + Math.sin(p.wobble) * 0.6;
    p.y += p.vy;
    p.wobble += 0.08;
    p.rot += p.vr;
    p.life -= 1;
    c.save();
    c.globalAlpha = Math.min(1, p.life / 40);
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    c.fillStyle = p.color;
    if (p.heart) drawHeart(c, p.size * 1.6);
    else c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    c.restore();
  }
  particles = particles.filter((p) => p.life > 0 && p.y < innerHeight + 40);
  if (particles.length) rafId = requestAnimationFrame(step);
  else {
    c.clearRect(0, 0, innerWidth, innerHeight);
    rafId = null;
  }
};

const confetti = (amount = 160) => {
  if (reduceMotion()) return;
  const cv = getCanvas();
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  cv.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);

  const launch = (fromX: number, dir: number) => {
    for (let i = 0; i < amount / 2; i++) {
      particles.push({
        x: fromX,
        y: innerHeight * 0.75,
        vx: dir * (4 + Math.random() * 9),
        vy: -(9 + Math.random() * 9),
        size: 6 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        wobble: Math.random() * 10,
        heart: Math.random() < 0.35,
        life: 160 + Math.random() * 80,
      });
    }
  };
  launch(0, 1);
  launch(innerWidth, -1);
  if (rafId === null) rafId = requestAnimationFrame(step);
};

const clear = () => {
  particles = [];
  if (layer) layer.innerHTML = '';
  currentBanner = null;
};

export const Effects = { heartBurst, floatText, banner, confetti, clear };
