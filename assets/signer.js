// The signer from the Ymda app, rebuilt for the browser: same skeleton data, same dictionary rules, smaller vocabulary.
import * as T from './three.module.min.js';

const DIMS = 149;
const CHAINS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12], [0, 13, 14, 15, 16], [0, 17, 18, 19, 20]];
const V = (x, y, z) => new T.Vector3(x, y, z);

export async function loadData(base) {
  const [meta, raw] = await Promise.all([
    fetch(base + 'signs.json').then(r => r.json()),
    fetch(base + 'signs.bin').then(r => r.arrayBuffer()),
  ]);
  const d = new Int16Array(raw), n = meta.frames, all = new Float32Array(n * DIMS);
  for (let c = 0; c < DIMS; c++) { let v = 0; for (let i = 0; i < n; i++) { v += d[c * n + i]; all[i * DIMS + c] = v / meta.scale; } }
  const clips = new Map(); let o = 0;
  for (const [k, count] of meta.clips) {
    const f = []; for (let i = 0; i < count; i++) f.push(all.subarray((o + i) * DIMS, (o + i + 1) * DIMS));
    clips.set(k, f); o += count;
  }
  return { clips, idle: clips.get('_idle')[0], ru: meta.ru, kk: meta.kk };
}

/* ---------- text to signs ---------- */

const set = s => new Set(s.split(' '));
const RU_SERVICE = set('а и но же ли бы то в во на по к ко с со у от до из за при для о об про чтобы как так что ну вот через перед свой свое своя свои себя является был была было были будет есть-ли');
const KK_SERVICE = set('және пен бен да де та те үшін туралы дейін бойынша болып деп деген бірақ ал ақ ғой еді екен ма ме ба бе па пе өз өзі');
const PLURAL = 'лар лер дар дер тар тер'.split(' '), POSS = 'ымыз іміз мыз міз ыңыз іңіз ңыз ңіз сы сі ым ім ың ің ы і м ң'.split(' '),
  CASES = 'ның нің дың дің тың тің нда нде нан нен дан ден тан тен мен бен пен ға ге қа ке на не ны ні ды ді ты ті да де та те а е н'.split(' '),
  PRED = 'мын мін сың сің сыз сіз мыз міз быз біз пыз піз ғы гі қы кі'.split(' '),
  TENSE = 'атын етін йтын йтін ған ген қан кен мақ мек бақ бек пақ пек ып іп ар ер ды ді ты ті са се сын сін у а е й п р с'.split(' '),
  PERSON = 'мын мін сың сің сыз сіз мыз міз пыз піз ды ді ты ті м ң ңыз ңіз қ к'.split(' ');
const SLOTS = [PLURAL, POSS, CASES, PRED, PLURAL, POSS, CASES, PRED];
const chain = (r, i = 0) => !r || (i < SLOTS.length && (SLOTS[i].some(s => r.startsWith(s) && chain(r.slice(s.length), i + 1)) || chain(r, i + 1)));
const tail = r => !r || TENSE.some(t => r.startsWith(t) && (a => !a || PERSON.includes(a) || chain(a))(r.slice(t.length)));
function verbTail(r) {
  if (tail(r)) return { neg: false };
  for (const n of ['ма', 'ме', 'ба', 'бе', 'па', 'пе']) if (r.startsWith(n) && tail(r.slice(2))) return { neg: true };
  return null;
}
const SOFT = { 'п': 'б', 'к': 'г', 'қ': 'ғ' };

const LATIN = Object.fromEntries([...'abcdefghijklmnopqrstuvwyz'].map((c, i) => [c, 'абкдефгхижклмнопкрстуввйз'[i]]));
const UNITS = 'ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' '),
  TENS = ',,двадцать,тридцать,сорок,пятьдесят,шестьдесят,семьдесят,восемьдесят,девяносто'.split(','), HUND = ',сто,двести,триста,четыреста,пятьсот,шесть+сто,семьсот,восемьсот,девятьсот'.split(',');
function number(n) {
  const low = x => { const r = HUND[x / 100 | 0].split('+').filter(Boolean), m = x % 100; if (m >= 20) { r.push(TENS[m / 10 | 0]); if (m % 10) r.push(UNITS[m % 10]); } else if (m) r.push(UNITS[m]); return r; };
  if (!n) return [UNITS[0]];
  const t = (n / 1000 | 0) % 1000, r = [];
  if (t) r.push(...(t > 1 ? low(t) : []), 'тысяча');
  return r.concat(low(n % 1000));
}

export class Translator {
  constructor(data) { this.d = data; this.alt = new Map(); for (const s in data.kk) { const v = s.endsWith('-'), b = v ? s.slice(0, -1) : s, l = SOFT[b.at(-1)]; if (l) this.alt.set((v ? '-' : '') + b.slice(0, -1) + l, s); } }
  kazakh(w) {
    const { kk } = this.d;
    if (kk[w]) return kk[w];
    for (let i = w.length - 1; i >= 2; i--) {
      const h = w.slice(0, i), r = w.slice(i), n = kk[h] || kk[this.alt.get(h)];
      if (n && chain(r)) return n;
      const v = kk[h + '-'] || kk[this.alt.get('-' + h)], t = v && verbTail(r);
      if (t) return t.neg ? v + '+не' : v;
    }
    return null;
  }
  translate(text, lang) {
    const words = (text.toLowerCase().replace(/ё/g, 'е').match(/[\p{L}]+|\d+/gu) || []).slice(0, 40), out = [];
    const spell = w => { const c = [...w].flatMap(x => (LATIN[x] || (x === 'x' ? 'кс' : x)).split('')).filter(x => this.d.clips.has(x)); if (c.length) out.push({ word: w, clips: c, spelled: true }); };
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (/^\d+$/.test(w)) { out.push({ word: w, clips: number(+w.slice(0, 6)) }); continue; }
      if (lang === 'ru' && w === 'не' && this.d.ru[words[i + 1]]) { out.push({ word: words[++i], clips: this.d.ru[words[i]].split('+') }, { word: 'не', clips: ['не'] }); continue; }
      if (lang === 'kk' && w === 'мен' && i && !words.slice(i + 1).some(x => /(мын|мін|дым|дім|тым|тім)$/.test(x))) continue;
      if ((lang === 'ru' ? RU_SERVICE : KK_SERVICE).has(w)) continue;
      const hit = lang === 'ru' ? this.d.ru[w] : this.kazakh(w) || this.d.ru[w];
      if (hit) { const c = hit.split('+'); const l = out.at(-1); if (!(l && l.clips.join() === c.join())) out.push({ word: w, clips: c }); } else spell(w);
    }
    return out;
  }
}

/* ---------- player ---------- */

export class Player {
  constructor(data) { this.d = data; this.pose = new Float32Array(data.idle); this.steps = []; this.cur = null; this.idleFor = 9; this.speed = 1.35; }
  get busy() { return !!this.cur || this.steps.length > 0; }
  play(units) {
    this.steps = []; this.cur = null; this.from = new Float32Array(this.pose);
    for (const u of units) u.clips.forEach((k, i) => {
      let f = this.d.clips.get(k); if (!f) return;
      if (u.spelled) { const m = f.length / 2 | 0; f = f.slice(Math.max(0, m - 1), m + ('ёйцщъьғқңұө'.includes(k) ? 4 : 1)); }
      this.steps.push({ f, u, t: u.spelled ? (i ? .13 : .2) : .2 });
    });
  }
  step(dt) {
    while (dt > 1e-6) {
      if (!this.cur) {
        if (!this.steps.length) { this.rest(dt); return; }
        const s = this.steps.shift(); this.from = new Float32Array(this.pose);
        const a = this.from, b = s.f[0]; let far = 0;
        for (const w of [3, 72]) far = Math.max(far, Math.hypot(a[w] - b[w], a[w + 1] - b[w + 1], a[w + 2] - b[w + 2]));
        this.cur = { ...s, t: Math.max(s.t, far * .16), at: 0, frame: -1 }; this.idleFor = 0; this.onword?.(s.u);
      }
      const c = this.cur;
      if (c.frame < 0) {
        const take = Math.min(dt, c.t - c.at); c.at += take; dt -= take; this.blend(this.from, c.f[0], c.at / c.t);
        if (c.at >= c.t - 1e-6) c.frame = 0;
      } else {
        const last = c.f.length - 1, rate = 15 * this.speed, take = Math.min(dt, (last - c.frame) / rate); c.frame += take * rate; dt -= take;
        const i = Math.min(c.frame | 0, last), j = Math.min(i + 1, last), k = c.frame - i, a = c.f[i], b = c.f[j];
        for (let q = 0; q < DIMS; q++) this.pose[q] = a[q] + (b[q] - a[q]) * k;
        if (c.frame >= last - 1e-6) { this.cur = null; if (!this.steps.length) this.onword?.(null); }
      }
    }
  }
  blend(a, b, t) {
    const s = t * t * (3 - 2 * t);
    for (let q = 0; q < DIMS; q++) this.pose[q] = a[q] + (b[q] - a[q]) * s;
    for (const w of [3, 72]) { const l = Math.min(.14, Math.hypot(a[w] - b[w], a[w + 1] - b[w + 1]) * .16) * Math.sin(t * Math.PI); this.pose[w + 2] += l; this.pose[w - 1] += l / 2; }
  }
  rest(dt) {
    if (this.idleFor === 0) this.from = new Float32Array(this.pose);
    this.idleFor += dt; const t = (this.idleFor - .4) / .6;
    if (t > 0) this.blend(this.from || this.d.idle, this.d.idle, Math.min(1, t));
  }
}

/* ---------- figure ---------- */

function loft(rings, sides) {
  const p = [], n = [], idx = [];
  const pt = (r, k) => { const a = k / sides * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = r[4] || 2; return V(r[1] * Math.sign(c) * Math.abs(c) ** (2 / e), r[0], (r[3] || 0) + r[2] * Math.sign(s) * Math.abs(s) ** (2 / e)); };
  const g = rings.map(r => Array.from({ length: sides + 1 }, (_, k) => pt(r, k % sides)));
  rings.forEach((_, i) => { for (let k = 0; k <= sides; k++) {
    const v = g[i][k]; p.push(v.x, v.y, v.z);
    const du = g[i][(k + 1) % sides].clone().sub(g[i][(k + sides - 1) % sides]), dv = g[Math.min(i + 1, rings.length - 1)][k].clone().sub(g[Math.max(i - 1, 0)][k]);
    const m = dv.cross(du); if (m.lengthSq() < 1e-14) m.set(0, i ? 1 : -1, 0); m.normalize(); n.push(m.x, m.y, m.z);
  } });
  const w = sides + 1;
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) { const a = i * w + k; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); b.setIndex(idx); return b;
}
const UP = V(0, 1, 0), tmp = V();
class Bone {
  constructor(r0, r1, len, mat, parent) {
    const R = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; R.push([-r0 * Math.cos(a), Math.max(1e-4, r0 * Math.sin(a)), Math.max(1e-4, r0 * Math.sin(a))]); }
    for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2, r = Math.max(1e-4, r1 * Math.cos(a)); R.push([len + r1 * Math.sin(a), r, r]); }
    this.len = len; this.m = new T.Mesh(loft(R, 14), mat); this.m.castShadow = this.m.receiveShadow = true; parent.add(this.m);
  }
  place(a, b) { tmp.copy(b).sub(a); const l = Math.max(tmp.length(), 1e-5); this.m.position.copy(a); this.m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(l)); this.m.scale.set(1, l / this.len, 1); }
}

export class Figure {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, 1, 30); this.cam.position.set(0, -.43, 7.6);
    const mat = (c, rough) => new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });
    this.skin = mat(0xe6b091, .62); this.shirt = mat(0x1a2b45, .9); this.hair = mat(0x21170f, .5);
    const light = (c, i, x, y, z, sh) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); if (sh) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2.4, near: .5, far: 14 }); l.shadow.bias = -.002; l.shadow.normalBias = .03; l.shadow.radius = 4; } this.scene.add(l); };
    light(0xfff6ea, 2.5, -2.2, 3, 5, true); light(0xcce0ff, .9, 3.6, .8, 3.2); light(0xbfdbff, 1.5, 1.6, 2.4, -4); this.scene.add(new T.AmbientLight(0xf2f2ff, 1.25));
    this.body(); this.arms = [0, 1].map(() => this.arm()); this.clock = 0;
  }
  add(geo, m, pos, scale, parent) { const x = new T.Mesh(geo, m); if (pos) x.position.set(...pos); if (scale) x.scale.set(...scale); x.castShadow = x.receiveShadow = true; parent.add(x); return x; }
  body() {
    const { skin, shirt, hair } = this, S = this.scene, torso = this.torso = new T.Group(), head = this.head = new T.Group(); S.add(torso, head); torso.scale.set(1.17, 1.13, 1.17); torso.position.y = .03;
    this.add(loft([[-2.5, .43, .24, 0, 2.4], [-1.7, .42, .235, 0, 2.4], [-1.2, .41, .23, 0, 2.4], [-.75, .445, .245, .01, 2.4], [-.4, .455, .25, .01, 2.5], [-.15, .46, .225, 0, 2.4], [-.02, .45, .2, -.01, 2.2], [.045, .405, .18, -.015, 2.1], [.105, .315, .165, -.02], [.175, .212, .152, -.02], [.21, .175, .142, -.02], [.225, .16, .135, -.02]], 44), shirt, null, null, torso);
    const rib = this.add(new T.TorusGeometry(.152, .02, 12, 40), new T.MeshStandardMaterial({ color: 0x2b4566, roughness: .9 }), [0, .22, -.018], null, torso); rib.rotation.x = Math.PI / 2 + .12;
    this.add(loft([[.05, .142, .125, -.02], [.25, .126, .12, -.02], [.45, .122, .12, -.01], [.62, .12, .115, 0]], 26), skin, null, [1.2, 1, 1.2], S);
    head.scale.setScalar(1.39);
    this.add(loft([[-.262, .002, .002, .1], [-.256, .05, .05, .1], [-.235, .088, .09, .085], [-.19, .128, .135, .055, 2.1], [-.12, .163, .178, .025, 2.2], [-.03, .184, .205, .005, 2.2], [.06, .192, .215, 0, 2.2], [.14, .188, .212, -.005, 2.1], [.21, .165, .185, -.012], [.262, .118, .13, -.018], [.288, .06, .065, -.02], [.295, .002, .002, -.02]], 40), skin, null, null, head);
    this.add(loft([[-.1, .16, .12, -.105], [-.02, .196, .15, -.085], [.07, .207, .165, -.072, 2.1], [.135, .208, .195, -.045, 2.1], [.185, .203, .228, -.008, 2.1], [.235, .18, .218, -.004], [.285, .135, .165, -.012], [.318, .075, .095, -.02], [.328, .002, .002, -.02]], 40), hair, null, null, head);
    const sweep = this.add(new T.SphereGeometry(.1, 28, 20), hair, [.045, .215, .135], [1.45, .52, .82], head); sweep.rotation.set(.25, 0, -.2);
    const ball = r => new T.SphereGeometry(r, 24, 18), std = (c, r) => new T.MeshStandardMaterial({ color: c, roughness: r });
    this.lids = []; this.brows = [];
    for (const s of [-1, 1]) {
      this.add(ball(.045), skin, [s * .19, -.015, -.01], [.42, 1, .68], head);
      const eye = new T.Group(); eye.position.set(s * .077, .032, .172); head.add(eye);
      this.add(ball(.034), std(0xf7f7f7, .25), null, null, eye); this.add(ball(.0185), std(0x301c12, .2), [0, 0, .0235], [1, 1, .62], eye);
      this.add(ball(.004), new T.MeshBasicMaterial({ color: 0xffffff }), [.006, .008, .0345], null, eye);
      const lid = this.add(new T.SphereGeometry(.0375, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), skin, null, null, eye); this.lids.push(lid);
      const brow = this.add(new T.CapsuleGeometry(.0095, .067, 6, 12), hair, [s * .079, .118, .203], null, head); this.brows.push(brow);
    }
    this.add(loft([[-.052, .002, .002, .01], [-.046, .026, .024, .01], [-.03, .0285, .033, .006], [0, .018, .024, 0], [.055, .011, .012, -.006], [.07, .002, .002, -.01]], 18), skin, [0, -.028, .203], [1, 1.05, 1.1], head);
    this.lips = this.add(ball(.056), std(0xbd6b61, .5), [0, -.137, .176], null, head); this.mouth = this.add(ball(.044), std(0x3d1212, .8), [0, -.137, .184], null, head);
  }
  arm() {
    const b = (r0, r1, l, m) => new Bone(r0, r1, l, m, this.scene), { skin, shirt } = this;
    const len = [[.115, .085, .07], [.115, .068, .055], [.128, .078, .058], [.118, .074, .056], [.092, .055, .05]], rad = [[.041, .035, .031, .026], [.033, .029, .026, .0225], [.034, .03, .027, .023], [.032, .028, .025, .022], [.028, .025, .022, .0195]];
    return { upper: b(.146, .108, .95, shirt), fore: b(.108, .07, .86, shirt), cuff: b(.09, .097, .1, shirt),
      fingers: len.map((l, f) => l.map((x, j) => b(rad[f][j] * 1.2, rad[f][j + 1] * 1.2, x * 1.2, skin))),
      palm: [b(.062, .05, .126, skin), ...[.235, .23, .215, .2].map((l, i) => b(.062, [.048, .048, .046, .042][i], l * 1.2, skin))],
      web: [0, 1, 2].map(() => b(.045, .045, .092, skin)).concat(b(.051, .046, .12, skin), b(.055, .053, .168, skin)) };
  }
  apply(p, dt) {
    for (let s = 0; s < 2; s++) {
      const o = s * 69, A = this.arms[s], e = V(p[o], p[o + 1], p[o + 2]), w = V(p[o + 3], p[o + 4], p[o + 5]), sh = V(s ? .462 : -.462, -.065, -.01);
      A.upper.place(sh, e); A.fore.place(e, w); const d = e.clone().sub(w).normalize(); A.cuff.place(w.clone().addScaledVector(d, .11), w.clone().addScaledVector(d, .21));
      const h = Array.from({ length: 21 }, (_, i) => V(w.x + p[o + 6 + i * 3], w.y + p[o + 7 + i * 3], w.z + p[o + 8 + i * 3])), mid = (a, b, k) => a.clone().lerp(b, k);
      CHAINS.forEach((c, f) => { for (let j = 1; j < 4; j++) A.fingers[f][j - 1].place(h[c[j]], h[c[j + 1]]); });
      A.palm[0].place(h[0], h[1]); [5, 9, 13, 17].forEach((m, i) => A.palm[i + 1].place(h[0], h[m])); for (let i = 0; i < 3; i++) A.web[i].place(h[5 + i * 4], h[9 + i * 4]);
      A.web[3].place(h[1], mid(h[5], h[0], .5)); A.web[4].place(mid(h[0], h[5], 2 / 3), mid(h[0], h[17], 2 / 3));
    }
    const H = this.head; H.position.set(p[138], .687 + p[139] * .8, 0); H.rotation.set(-p[141] * .8, p[140], p[142]); this.torso.rotation.z = -p[138] * .12;
    const [open, up, down, smile, pucker, shut] = p.subarray(143, 149); this.clock += dt; const b = this.clock % 3.7, blink = Math.max(shut > .55 ? 1 : 0, b < .14 ? Math.sin(b / .14 * Math.PI) : 0);
    for (const l of this.lids) l.rotation.x = -1.15 + blink * 1.25;
    this.brows.forEach((x, i) => { x.position.y = .118 + up * .035 - down * .02; x.rotation.z = (i ? -1 : 1) * (.03 - down * .2 + up * .1) + Math.PI / 2; });
    this.mouth.scale.set(1 + smile * .35 - pucker * .45, (.16 + Math.min(open, .7) * 1.9) * .3, .44); this.lips.scale.set(1 + smile * .35 - pucker * .35, (.62 + Math.min(open, .7) * 1.35 + pucker * .4) * .3, .42);
  }
  resize(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  draw() { this.r.render(this.scene, this.cam); }
}
