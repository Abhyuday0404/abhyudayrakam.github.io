import './motion.js';

const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav-links');
const header = document.querySelector('.topbar');
const year = document.getElementById('year');
const progress = document.querySelector('.scroll-progress');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (year) year.textContent = new Date().getFullYear();

function closeMenu() {
  nav?.classList.remove('open');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', 'Open navigation');
}
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      closeMenu();
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!header?.contains(event.target)) closeMenu();
  });
  window.matchMedia('(min-width: 701px)').addEventListener('change', closeMenu);
  document.documentElement.classList.add('js-ready');
}

// One scheduled update per frame; scrolling never changes layout.
let scheduled = false;
function updateScroll() {
  const distance = document.documentElement.scrollHeight - window.innerHeight;
  const fraction = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
  if (progress) progress.style.transform = `scaleX(${fraction})`;
  header?.classList.toggle('is-scrolled', window.scrollY > 24);
  const sections = [...document.querySelectorAll('main > section[id]')];
  const current = sections.filter(section => section.getBoundingClientRect().top <= 160).at(-1);
  nav?.querySelectorAll('a').forEach(link => {
    if (current && link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  scheduled = false;
}
function scheduleScroll() {
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(updateScroll);
  }
}
window.addEventListener('scroll', scheduleScroll, { passive: true });
window.addEventListener('resize', scheduleScroll);
updateScroll();

// Theme: follows the system until the visitor picks one.
const root = document.documentElement;
const lightQuery = window.matchMedia('(prefers-color-scheme: light)');
function savedTheme() { try { return localStorage.getItem('theme'); } catch { return null; } }
function applyTheme(theme) {
  root.dataset.theme = theme;
  document.getElementById('theme-color')?.setAttribute('content', theme === 'light' ? '#eef2fb' : '#0a0a0a');
  document.querySelector('.theme-toggle')?.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`);
  window.dispatchEvent(new Event('themechange'));
}
document.querySelector('.theme-toggle')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('theme', next); } catch { /* private mode */ }
  applyTheme(next);
});
lightQuery.addEventListener('change', () => { if (!savedTheme()) applyTheme(lightQuery.matches ? 'light' : 'dark'); });

// Cursor glow on cards.
document.querySelectorAll('.card').forEach(card => card.addEventListener('pointermove', event => {
  const box = card.getBoundingClientRect();
  card.style.setProperty('--x', `${event.clientX - box.left}px`);
  card.style.setProperty('--y', `${event.clientY - box.top}px`);
}));

// Hero name made of particles: they assemble into the heading and scatter from the pointer.
// The real <h1> stays underneath for layout, screen readers and reduced motion.
const canvas = document.querySelector('.particles');
const context = canvas?.getContext('2d');
if (context && !motion.matches) {
  const stage = canvas.parentElement;
  const hero = stage.closest('.hero');
  const name = stage.querySelector('.hero-name');
  const PAD_X = 160, PAD_Y = 60; // room around the heading for particles to fly
  let dots = [], width = 0, height = 0, size = 3, frame = 0, inView = true, colours = [];
  const pointer = { x: -999, y: -999 };

  // On a light page gaps between dots look like dirt, so there they overlap and hold stiller.
  let grow = 0, wobble = 0.6;
  const readColours = () => {
    const s = getComputedStyle(root);
    colours = [s.getPropertyValue('--text').trim(), s.getPropertyValue('--accent').trim()];
    const light = root.dataset.theme === 'light';
    grow = light ? 1.2 : 0;
    wobble = light ? 0.1 : 0.6;
  };
  const scatter = () => dots.forEach(d => { d.x = Math.random() * width; d.y = Math.random() * height; d.vx = d.vy = 0; });

  // Draw each line off screen exactly where the heading lays it out, then sample the filled pixels.
  const targets = () => {
    const buffer = document.createElement('canvas');
    buffer.width = Math.round(width); buffer.height = Math.round(height);
    const b = buffer.getContext('2d', { willReadFrequently: true });
    const points = [];
    [...name.children].forEach((line, index) => {
      const style = getComputedStyle(line);
      const fontSize = parseFloat(style.fontSize);
      const gap = Math.max(3, Math.round(fontSize / 34));
      size = gap - 0.8;
      b.clearRect(0, 0, buffer.width, buffer.height);
      b.font = `700 ${fontSize}px ${style.fontFamily}`;
      if ('letterSpacing' in b) b.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
      const text = line.textContent.toUpperCase();
      const metrics = b.measureText(text);
      const ascent = metrics.fontBoundingBoxAscent, descent = metrics.fontBoundingBoxDescent;
      const left = PAD_X + name.offsetLeft + line.offsetLeft;
      const top = PAD_Y + name.offsetTop + line.offsetTop;
      b.fillText(text, left, top + (line.offsetHeight - ascent - descent) / 2 + ascent);
      const data = b.getImageData(0, 0, buffer.width, buffer.height).data;
      const bottom = Math.min(buffer.height, Math.ceil(top + line.offsetHeight + fontSize * 0.2));
      for (let y = Math.max(0, Math.floor(top - fontSize * 0.2)); y < bottom; y += gap)
        for (let x = 0; x < buffer.width; x += gap)
          if (data[(y * buffer.width + x) * 4 + 3] > 128) points.push({ hx: x, hy: y, line: index, width: metrics.width });
    });
    return points;
  };

  const step = time => {
    // The two lines drift apart as the hero scrolls away.
    const box = hero.getBoundingClientRect();
    const away = Math.max(0, Math.min(1, -box.top / box.height));
    context.clearRect(0, 0, width, height);
    for (let line = 0; line < 2; line++) {
      context.fillStyle = colours[line];
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        if (d.line !== line) continue;
        const hx = d.hx + (line ? 1 : -1) * away * d.width * 0.18;
        d.vx += (hx + Math.sin(time / 700 + i) * wobble - d.x) * 0.018;
        d.vy += (d.hy + Math.cos(time / 800 + i) * wobble - d.y) * 0.018;
        const dx = d.x - pointer.x, dy = d.y - pointer.y, distance = Math.hypot(dx, dy);
        if (distance < 80 && distance > 0.1) { const push = (80 - distance) / 18; d.vx += dx / distance * push; d.vy += dy / distance * push; }
        d.vx *= 0.84; d.vy *= 0.84; d.x += d.vx; d.y += d.vy;
        context.fillRect(d.x - (size + grow) / 2, d.y - (size + grow) / 2, size + grow, size + grow);
      }
    }
    frame = requestAnimationFrame(step);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    if (inView && !document.hidden && dots.length) frame = requestAnimationFrame(step);
  };
  const build = () => {
    const w = stage.offsetWidth + PAD_X * 2, h = stage.offsetHeight + PAD_Y * 2;
    if (!stage.offsetWidth || (w === width && h === height)) return;
    width = w; height = h;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio; canvas.height = height * ratio;
    canvas.style.cssText = `left:${-PAD_X}px;top:${-PAD_Y}px;width:${width}px;height:${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    dots = targets();
    scatter();
    stage.classList.add('has-particles');
    sync();
  };
  readColours();
  document.fonts.load(`700 100px ${getComputedStyle(name).fontFamily}`).catch(() => {}).then(() => {
    new ResizeObserver(build).observe(stage);
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }).observe(hero);
  });
  window.addEventListener('pointermove', e => {
    const box = canvas.getBoundingClientRect();
    pointer.x = e.clientX - box.left; pointer.y = e.clientY - box.top;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });
  // Assemble as the loading screen lifts, so the visitor sees it happen.
  window.addEventListener('hero-intro', scatter);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('themechange', readColours);
}
applyTheme(root.dataset.theme || 'dark');

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
  let submitting = false;
  contactForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting || !contactForm.reportValidity()) return;
    const button = contactForm.querySelector('button[type="submit"]');
    const status = contactForm.querySelector('.form-status');
    const original = button.innerHTML;
    const values = Object.fromEntries(new FormData(contactForm));
    if (values._gotcha) return;
    submitting = true;
    button.disabled = true;
    button.textContent = 'Sending…';
    contactForm.setAttribute('aria-busy', 'true');
    status.textContent = '';
    status.removeAttribute('data-error');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    // Stays this way only if the service never answers; a refusal replaces it with the real reason.
    let problem = 'The form service isn’t responding right now.';
    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(contactForm),
        signal: controller.signal,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        const reason = result.errors?.map(error => error.message).join(', ') || result.error;
        problem = `The form service didn’t accept the message${reason ? ` (${reason})` : ''}.`;
        throw new Error('Submission refused');
      }
      status.textContent = 'Message submitted. Thank you for getting in touch.';
      contactForm.reset();
    } catch {
      // Either way, hand the finished message to the visitor's own email app.
      status.dataset.error = 'true';
      const link = document.createElement('a');
      const address = document.querySelector('.contact-links a[href^="mailto:"]').getAttribute('href');
      const body = `${values.message}\n\n${values.name}\n${values.email}`;
      link.href = `${address}?subject=${encodeURIComponent(values.subject)}&body=${encodeURIComponent(body)}`;
      link.textContent = 'Send it from your email app instead →';
      status.replaceChildren(`${problem} Your message is still here. `, link);
    } finally {
      clearTimeout(timeout);
      submitting = false;
      button.disabled = false;
      button.innerHTML = original;
      contactForm.removeAttribute('aria-busy');
    }
  });
}
