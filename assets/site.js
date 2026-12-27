const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.body.dataset.root, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Header turns solid once the first screen is behind. */
const header = $('header'), hero = $('.hero');
new IntersectionObserver(([e]) => header.classList.toggle('solid', !e.isIntersecting), { rootMargin: '-60px 0px 0px' }).observe(hero);
if (calm) $('.hero video').pause();

/* Videos play only while they are seen. */
const seen = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting && !calm && (!v.closest('article') || v.closest('.on'))) v.play().catch(() => {}); else v.pause(); }), { threshold: .15 });
$$('video[data-play]').forEach(v => seen.observe(v));

/* The stepped picture opens to full width with the scroll. */
const reveal = $('.reveal'), film = $('.reveal video');
if (!calm && reveal) {
  const from = { a: 32, b: 21, c: 11, d: 2.4 };
  const open = () => {
    const r = reveal.getBoundingClientRect(), span = Math.min(r.height - innerHeight, innerHeight * 1.1);
    const t = span > 60 ? Math.max(0, Math.min(1, -r.top / span)) : Math.max(0, Math.min(1, 1 - (r.top - innerHeight * .1) / (innerHeight * .6)));
    const k = 1 - t * t * (3 - 2 * t);
    for (const n in from) film.style.setProperty('--' + n, (from[n] * k).toFixed(2) + '%');
  };
  addEventListener('scroll', open, { passive: true }); addEventListener('resize', open); open();
}

/* Tab lists: features and installation. Arrow keys work as in any tab list. */
function tabs(list, panels, choose) {
  const b = $$('[role=tab]', list);
  const pick = (i, focus) => { b.forEach((x, j) => { x.setAttribute('aria-selected', i === j); x.tabIndex = i === j ? 0 : -1; }); if (focus) b[i].focus(); choose(panels, i); };
  b.forEach((x, i) => {
    x.tabIndex = i ? -1 : 0;
    x.addEventListener('click', () => pick(i));
    x.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick((i + d + b.length) % b.length, true); } });
  });
  return pick;
}
tabs($('.list'), $$('.stage article'), (p, i) => p.forEach((a, j) => { a.classList.toggle('on', i === j); const v = $('video', a); if (v) i === j && !calm ? v.play().catch(() => {}) : v.pause(); }));
tabs($('.tabs'), $$('.set .panel'), (p, i) => p.forEach((a, j) => { a.hidden = i !== j; }));

/* Live signer. Loads when the visitor gets near it. */
const box = $('.try'), now = $('.now'), input = $('.talk input');
const PHRASES = {
  ru: ['Привет! Как тебя зовут?', 'Сегодня хорошая погода, мы идём в школу', 'Меня зовут Айгуль', 'Я люблю свою семью', 'Завтра в 18 часов я жду друга', 'Спасибо за помощь'],
  kk: ['Сәлем! Сенің атың кім?', 'Бүгін ауа райы жақсы, біз мектепке барамыз', 'Менің атым Айгүл', 'Мен отбасымды сүйемін', 'Ертең сағат 18-де досымды күтемін', 'Көмегің үшін рақмет'],
};
let lang = document.body.dataset.lang, at = 0, show = null;
const say = t => { input.value = t; show?.(t); };
$$('[data-say]').forEach(b => b.addEventListener('click', () => { lang = b.dataset.say; $$('[data-say]').forEach(x => x.setAttribute('aria-pressed', x === b)); say(PHRASES[lang][at]); }));
$$('[data-step]').forEach(b => b.addEventListener('click', () => { at = (at + +b.dataset.step + PHRASES[lang].length) % PHRASES[lang].length; say(PHRASES[lang][at]); }));
$('.talk form').addEventListener('submit', e => { e.preventDefault(); const t = input.value.trim(); if (!t) return say(PHRASES[lang][at]); if (/[әғқңөұүһі]/i.test(t)) lang = 'kk'; else if (/[а-я]/i.test(t) && lang === 'kk' && /[ыэъё]|ться\b|\b(и|в|не|я|он|мы)\b/i.test(' ' + t)) lang = 'ru'; $$('[data-say]').forEach(x => x.setAttribute('aria-pressed', x.dataset.say === lang)); show?.(t); });

new IntersectionObserver(async ([e], o) => {
  if (!e.isIntersecting) return;
  o.disconnect();
  try {
    const { loadData, Translator, Player, Figure } = await import('./signer.js');
    const data = await loadData(root + 'assets/'), tr = new Translator(data), fig = await Figure.load($('#signer'), root + 'assets/signer/'), pl = new Player(data, fig.body);
    const fit = () => fig.resize($('#signer').clientWidth, $('#signer').clientHeight);
    fit(); addEventListener('resize', fit);
    pl.onword = u => { now.textContent = ''; if (u) { const s = document.createElement('span'); s.textContent = u.word; now.append(s); } };
    show = t => pl.play(tr.translate(t, lang));
    let last = 0, visible = true;
    new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) { last = 0; requestAnimationFrame(tick); } }).observe(box);
    const tick = t => { if (!visible) return; const dt = last ? Math.min(.1, (t - last) / 1000) : 0; last = t; pl.step(dt); fig.apply(pl.pose, dt); fig.draw(); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    window.ishara = { pl, tr, fig };
    if (!input.value) say(PHRASES[lang][0]); else show(input.value);
  } catch (err) { now.textContent = document.body.dataset.lang === 'kk' ? 'Браузеріңіз 3D көрсете алмады. Бағдарламада бәрі жұмыс істейді.' : 'Браузер не смог показать 3D. В программе всё работает.'; console.error(err); }
}, { rootMargin: '400px' }).observe(box);
