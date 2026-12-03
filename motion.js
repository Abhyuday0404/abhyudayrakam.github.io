// Scroll and entrance animation. Skipped for reduced motion; the page stays readable without it.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const dialog = $('.story-dialog');
let smoother = null;

// Reloading is the simplest correct way to undo pins and split text.
reduced.addEventListener('change', () => location.reload());

// Case study dialog (works with or without motion).
$$('.story-open').forEach(button => button.addEventListener('click', () => {
  const card = button.closest('.project');
  const body = $('.story-body', dialog);
  body.replaceChildren(
    ...['.meta', 'h3', '.sub', '.summary', '.story', '.tags', '.card-link'].map(selector => {
      const source = $(selector, card);
      if (!source) return null;
      const copy = source.cloneNode(true);
      if (['.meta', 'h3', '.sub', '.summary'].includes(selector)) copy.textContent = source.getAttribute('aria-label') || source.textContent;
      copy.removeAttribute('style');
      copy.removeAttribute('aria-label');
      $$('[style]', copy).forEach(el => el.removeAttribute('style'));
      return copy;
    }).filter(Boolean));
  dialog.showModal();
  smoother?.paused(true);
}));
dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('.story-close')) dialog.close(); });
dialog.addEventListener('close', () => smoother?.paused(false));
const animateDialog = () => {
  if (!reduced.matches) gsap.from('.story-body > *', { autoAlpha: 0, y: 22, duration: 0.5, ease: 'power3.out', stagger: 0.06, delay: 0.1, clearProps: 'all' });
};
$$('.story-open').forEach(button => button.addEventListener('click', animateDialog));

const finishLoading = () => root.classList.remove('loading');

if (reduced.matches) finishLoading();
else start().catch(error => { finishLoading(); console.error(error); });

async function start() {
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
  root.classList.add('motion');

  if (fine && innerWidth > 900) {
    smoother = ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.2 });
    smoother.paused(root.classList.contains('loading'));
  }

  // In-page links go through the smoother so they glide and land correctly.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !smoother) return;
    const target = $(link.getAttribute('href'));
    if (!target) return;
    event.preventDefault();
    smoother.scrollTo(target.id === 'home' ? 0 : target, true, 'top 70px');
    history.pushState(null, '', link.getAttribute('href'));
    if (link.classList.contains('skip-link')) target.focus({ preventScroll: true });
  });

  const intro = heroIntro();
  preloader(intro);
  scrollScenes();
  if (fine) pointerEffects();
  ScrollTrigger.refresh();
}

function preloader(intro) {
  const loader = $('.loader');
  if (!root.classList.contains('loading')) { intro.play(); return; }
  const count = { value: 0 };
  const timeline = gsap.timeline({ onComplete: () => { finishLoading(); smoother?.paused(false); } })
    .to(count, { value: 100, duration: 1.5, ease: 'power2.inOut', onUpdate: () => {
      $('.loader-count', loader).textContent = `${Math.round(count.value)}%`;
      $('.loader-bar i', loader).style.transform = `scaleX(${count.value / 100})`;
    } }, 0)
    .from('.loader-log li', { autoAlpha: 0, x: -20, stagger: 0.28, duration: 0.3 }, 0.1)
    .to('.loader-inner', { autoAlpha: 0, y: -40, duration: 0.3 })
    .to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.7, ease: 'expo.inOut' })
    .add(() => intro.play(), '-=0.45');
  loader.addEventListener('click', () => { timeline.progress(1); intro.play(); }, { once: true });
}

function heroIntro() {
  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
    .call(() => window.dispatchEvent(new Event('hero-intro')), null, 0.01)
    .from('.hero-hello, .hero-role', { autoAlpha: 0, x: -50, duration: 0.9, stagger: 0.12 }, 0.35)
    .from('.hero-foot > *', { autoAlpha: 0, y: 40, duration: 0.8, stagger: 0.1 }, 0.55)
    .from('.topbar, .rail', { autoAlpha: 0, duration: 0.8 }, 0.5);

  // The hero recedes as it scrolls away.
  const scrub = () => ({ trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true });
  gsap.to('.hero-stage', { opacity: 0, scale: 0.92, ease: 'none', scrollTrigger: { ...scrub(), start: '35% top' } });
  return timeline;
}

// Created in page order so the pinned section offsets everything after it correctly.
function scrollScenes() {
  $$('.kicker[data-scramble]').forEach(scramble);

  const heading = selector => {
    const split = SplitText.create(selector, { type: 'words,chars', mask: 'chars' });
    gsap.from(split.chars, { yPercent: 115, duration: 0.8, ease: 'expo.out', stagger: 0.018,
      scrollTrigger: { trigger: selector, start: 'top 88%' } });
  };
  const rise = (items, trigger, vars = {}) => gsap.from(items, {
    autoAlpha: 0, y: 70, duration: 0.9, ease: 'expo.out', stagger: 0.1, ...vars,
    scrollTrigger: { trigger, start: 'top 85%' } });

  // About: the statement lights up word by word.
  heading('#about h2');
  const words = SplitText.create('.statement', { type: 'words' });
  gsap.fromTo(words.words, { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: '.statement', start: 'top 82%', end: 'bottom 45%', scrub: true } });

  heading('#services h2');
  $$('.service').forEach(row => {
    gsap.from(row, { xPercent: 12, rotateX: -35, opacity: 0, transformPerspective: 900, ease: 'power2.out',
      scrollTrigger: { trigger: row, start: 'top 96%', end: 'top 64%', scrub: 0.6 } });
    rise($$('.tags li', row), row, { y: 18, stagger: 0.05, duration: 0.5 });
  });

  heading('#projects h2');
  workCards();
  rise('.repo', '.repo-grid');

  heading('#research h2');
  gsap.fromTo('.timeline-line', { scaleY: 0 }, { scaleY: 1, ease: 'none',
    scrollTrigger: { trigger: '.timeline', start: 'top 70%', end: 'bottom 60%', scrub: true } });
  $$('.timeline > li').forEach(item => rise([...item.children], item, { x: -40, y: 0, stagger: 0.08 }));

  heading('#contact h2');
  rise('#contact .intro', '#contact .intro');
  rise('.contact-form > .form-field, .contact-form > .form-actions', '.contact-form', { stagger: 0.08, y: 40 });

  const giant = SplitText.create('.giant', { type: 'chars', aria: 'none' });
  gsap.from(giant.chars, { yPercent: 100, ease: 'back.out(2)', stagger: 0.06,
    scrollTrigger: { trigger: '.giant', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
}

// Each card swings in from its side, then its contents assemble.
function workCards() {
  $$('.project').forEach((card, i) => {
    const side = i % 2 ? 1 : -1;
    const title = SplitText.create($('h3', card), { type: 'chars', mask: 'chars' });
    const summary = SplitText.create($('.summary', card), { type: 'lines', mask: 'lines', aria: 'none' });
    const number = $('.index', card);
    const count = { value: 0 };
    gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 86%' }, delay: (i % 2) * 0.12 })
      .from(card, { autoAlpha: 0, x: side * 90, y: 70, rotateY: side * -28, rotateX: 14, scale: 0.9, filter: 'blur(14px)',
        transformPerspective: 1000, duration: 1.1, ease: 'expo.out', clearProps: 'filter' })
      .fromTo(card, { '--line': 0 }, { '--line': 1, duration: 0.9, ease: 'power3.inOut' }, 0.25)
      .to(count, { value: i + 1, duration: 0.8, ease: 'power1.in',
        onUpdate: () => { number.textContent = String(Math.round(count.value)).padStart(2, '0'); } }, 0.1)
      .from($('.meta', card), { autoAlpha: 0, x: -24, duration: 0.5 }, 0.3)
      .from(title.chars, { yPercent: 120, rotate: 14, duration: 0.7, ease: 'back.out(1.8)', stagger: 0.035 }, 0.35)
      .from($('.sub', card), { autoAlpha: 0, y: 16, duration: 0.5 }, 0.5)
      .from(summary.lines, { yPercent: 105, duration: 0.7, ease: 'power4.out', stagger: 0.08 }, 0.6)
      .from($('.story-open', card), { autoAlpha: 0, x: -18, duration: 0.4 }, 0.9)
      .from($$('.tags li', card), { autoAlpha: 0, scale: 0.3, y: 18, duration: 0.45, ease: 'back.out(2.5)', stagger: 0.04 }, 0.9)
      // Restore plain text so it reflows correctly when the window is resized.
      .add(() => summary.revert());

    if (!fine) return;
    card.addEventListener('pointermove', e => {
      const box = card.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      gsap.to(card, { rotateY: x * 10, rotateX: -y * 10, y: -8, transformPerspective: 1000, duration: 0.4, overwrite: 'auto' });
      gsap.to(number, { x: x * -26, y: y * -18, duration: 0.5, overwrite: 'auto' });
    });
    card.addEventListener('pointerenter', () => {
      gsap.fromTo(title.chars, { yPercent: 0 }, { yPercent: -18, duration: 0.18, ease: 'power2.out', stagger: 0.025, yoyo: true, repeat: 1 });
    });
    card.addEventListener('pointerleave', () => {
      gsap.to(card, { rotateX: 0, rotateY: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, .5)', overwrite: 'auto' });
      gsap.to(number, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, .5)', overwrite: 'auto' });
    });
  });
}

function scramble(el) {
  const text = el.textContent;
  const glyphs = '01<>/\\{}[]#=+*';
  ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => {
    const state = { n: 0 };
    gsap.to(state, { n: text.length, duration: 0.9, ease: 'none', onUpdate: () => {
      const n = Math.floor(state.n);
      el.textContent = text.slice(0, n) + [...text.slice(n)].map(c => c === ' ' ? ' ' : glyphs[Math.random() * glyphs.length | 0]).join('');
    }, onComplete: () => { el.textContent = text; } });
  } });
}

// Corner brackets trail the pointer and snap around whatever can be clicked.
function targetCursor() {
  const frame = $('.cursor'), dot = $('.cursor-dot');
  const SIZE = 34;
  const to = (el, prop, duration) => gsap.quickTo(el, prop, { duration, ease: 'power3' });
  const box = { x: to(frame, 'x', 0.28), y: to(frame, 'y', 0.28), w: to(frame, 'width', 0.28), h: to(frame, 'height', 0.28) };
  const point = { x: to(dot, 'x', 0.05), y: to(dot, 'y', 0.05) };
  const mouse = { x: -100, y: -100 };
  let locked = null;
  root.classList.add('has-cursor');

  // Runs every frame so a locked frame stays on its target while the page scrolls.
  gsap.ticker.add(() => {
    if (locked && !locked.isConnected) locked = null;
    const r = locked?.getBoundingClientRect();
    const w = r ? r.width + 12 : SIZE, h = r ? r.height + 12 : SIZE;
    box.x(r ? r.left - 6 : mouse.x - SIZE / 2);
    box.y(r ? r.top - 6 : mouse.y - SIZE / 2);
    box.w(w);
    box.h(h);
  });
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    point.x(e.clientX); point.y(e.clientY);
    root.classList.add('cursor-live');
  });
  document.addEventListener('pointerover', e => {
    locked = e.target.closest('a, button, input, select, textarea');
    frame.classList.toggle('is-locked', !!locked);
    frame.classList.toggle('is-card', !locked && !!e.target.closest('.project'));
    dot.classList.toggle('is-text', !!e.target.closest('input, textarea'));
  });
  document.documentElement.addEventListener('pointerleave', () => root.classList.remove('cursor-live'));
  addEventListener('pointerdown', () => root.classList.add('cursor-down'));
  addEventListener('pointerup', () => root.classList.remove('cursor-down'));
  // A modal dialog sits above everything, so hand the pointer back while it is open.
  new MutationObserver(() => root.classList.toggle('has-cursor', !dialog.open)).observe(dialog, { attributes: true, attributeFilter: ['open'] });
}

function pointerEffects() {
  targetCursor();

  $$('.btn, .theme-toggle').forEach(el => {
    el.addEventListener('pointermove', e => {
      const box = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - box.left - box.width / 2) * 0.25, y: (e.clientY - box.top - box.height / 2) * 0.35, duration: 0.3 });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, .4)' }));
  });
}
