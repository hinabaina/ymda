// The signer from the Ishara app, rebuilt for the browser: same skeleton data, same dictionary rules, smaller vocabulary.
import * as T from './three.module.min.js';

// A picture in signs.bin: right then left arm (elbow 3, wrist 3, palm x y z w, 21 angles of the hand), then 11 numbers of the face.
const DIMS = 73;
const V = (x, y, z) => new T.Vector3(x, y, z), Q = (x = 0, y = 0, z = 0, w = 1) => new T.Quaternion(x, y, z, w);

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
  return { clips, idle: clips.get('_idle')[0], fps: meta.fps, ru: meta.ru, kk: meta.kk };
}

/* ---------- text to signs ---------- */

const set = s => new Set(s.split(' '));
const RU_SERVICE = set('а и но давай давайте же ли бы то в во на по к ко с со у от до из за при для о об про чтобы как так что ну вот через перед свой свое своя свои себя является был была было были будет есть-ли');
const KK_SERVICE = set('және пен бен да де та те үшін туралы дейін бойынша болып деп деген бірақ ал ақ ғой еді екен ма ме ба бе па пе өз өзі');
const PLURAL = 'лар лер дар дер тар тер'.split(' '), POSS = 'ымыз іміз мыз міз ыңыз іңіз ңыз ңіз сы сі ым ім ың ің ы і м ң'.split(' '),
  CASES = 'ның нің дың дің тың тің нда нде нан нен дан ден тан тен мен бен пен ға ге қа ке на не ны ні ды ді ты ті да де та те а е н'.split(' '),
  PRED = 'мын мін сың сің сыз сіз мыз міз быз біз пыз піз ғы гі қы кі'.split(' '),
  TENSE = 'атын етін йтын йтін ған ген қан кен мақ мек бақ бек пақ пек ып іп ар ер ды ді ты ті са се сын сін у а е й п р с'.split(' '),
  PERSON = 'мын мін сың сің сыз сіз мыз міз пыз піз ды ді ты ті м ң ңыз ңіз қ к'.split(' ');
const SLOTS = [PLURAL, POSS, CASES, PRED, PLURAL, POSS, CASES, PRED];
const chain = (r, i = 0) => !r || (i < SLOTS.length && (SLOTS[i].some(s => r.startsWith(s) && chain(r.slice(s.length), i + 1)) || chain(r, i + 1)));
const tail = r => !r || TENSE.some(t => r.startsWith(t) && (a => !a || PERSON.includes(a) || chain(a))(r.slice(t.length)));
/* жаз is "summer" and "write": a request or "I do" is about the verb. */
const ONLY_VERB = /^([ыі]?ң[ыі]з)?(шы|ші)?$|^[ае](м[ыі]н|с[ыі]ң|с[ыі]з|м[ыі]з|д[ыі])$/;
function verbTail(r) {
  // A request: кіріңіз, көмектесші, көмектесіңізші, қарашы, барайық.
  if (/^([ыі]?ң[ыі]з|йік|йық|ейік|айық)?(шы|ші)?$/.test(r)) return { neg: false };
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
  /* `from`: the shortest beginning to try. Pairs of words must match across the space. */
  kazakh(w, from = 2) {
    const { kk } = this.d;
    if (kk[w]) return kk[w];
    for (let i = w.length - 1; i >= from; i--) {
      const h = w.slice(0, i), r = w.slice(i), n = kk[h] || kk[this.alt.get(h)];
      if (n && kk[h + '-'] && r && ONLY_VERB.test(r)) return kk[h + '-'];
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
      const key = w + '-' + words[i + 1], two = i + 1 < words.length && (lang === 'ru' ? this.d.ru[key] : this.kazakh(key, w.length + 3));
      if (two) { out.push({ word: w + ' ' + words[++i], clips: two.split('+') }); continue; }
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

/* ---------- vectors ---------- */

const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), TURN = 2 * Math.PI;
const sub = (a, b) => a.clone().sub(b), add = (a, b) => a.clone().add(b), scale = (a, k) => a.clone().multiplyScalar(k), cross = (a, b) => a.clone().cross(b), unit = a => a.clone().normalize();
const act = (q, v) => v.clone().applyQuaternion(q), mul = (...q) => q.reduce((a, b) => a.clone().multiply(b)), inv = q => q.clone().invert(), spin = (axis, a) => Q().setFromAxisAngle(axis, a), mix = (a, b, t) => a.clone().slerp(b, t);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => a - TURN * Math.round(a / TURN), ease = u => { u = clamp(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10); };
/* Rotation whose y axis follows `along` and whose x axis leans to `across`. */
function frame(along, across) {
  const y = unit(along), x = across.clone().addScaledVector(y, -across.dot(y));
  if (x.lengthSq() < 1e-10) x.copy(cross(y, Math.abs(y.x) < .9 ? X : Z));
  x.normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, cross(x, y)));
}

/* ---------- the arm as a mechanism: HandModel.swift and Arm.swift of the app ---------- */

const ARCH = [0, 0, 0, .10, .21]; // the edge of the palm folds in a little with the ring and the little finger
class Hand {
  constructor(right, wrist, finger, palm, hinge) {
    this.side = right ? 1 : -1; this.axes = frame(sub(finger[2][0], wrist), sub(finger[1][0], finger[4][0])); const back = inv(this.axes), j = finger.map(f => f.map(p => act(back, sub(p, wrist))));
    this.base = j.map(p => p[0]); this.root = palm.map(p => act(back, sub(p, wrist))); this.length = j.map(p => [0, 1, 2].map(k => p[k + 1].distanceTo(p[k])));
    this.rest = j.map((p, f) => { const d = sub(p[3], p[0]), s = Math.atan2(d.x, d.y), h = f ? V(Math.cos(s), -Math.sin(s), 0) : act(back, hinge); return [0, 1, 2].map(k => frame(sub(p[k + 1], p[k]), h)); });
  }
  /* Directions of the three bones of finger f and their hinge; a[o...] are the 21 angles of the hand. */
  directions(f, a, o) {
    const S = Math.sin, C = Math.cos, side = this.side;
    if (!f) {
      const [u, v, r] = [a[o], a[o + 1], a[o + 2]], d = V(C(v) * S(u), C(v) * C(u), S(v)), ac = V(C(u), -S(u), 0), out = V(-S(v) * S(u), -S(v) * C(u), C(v)), inward = scale(out, C(r)).addScaledVector(ac, S(r)), flip = v => { v.z *= side; return v; };
      return [[0, a[o + 3], a[o + 3] + a[o + 4]].map(b => flip(scale(d, C(b)).addScaledVector(inward, S(b)))), flip(scale(ac, C(r)).addScaledVector(out, -S(r)))];
    }
    const i = o + 1 + 4 * f, s = a[i]; let b = 0; return [[1, 2, 3].map(k => { b += a[i + k]; return V(S(s) * C(b), C(s) * C(b), S(b) * side); }), V(C(s), -S(s), 0)];
  }
  fold(f, a, o, hinge) { return spin(hinge, ARCH[f] * clamp(a[o + 2 + 4 * f] / (Math.PI / 2), 0, 1) * this.side); }
  /* Joints with the fingertips, in palm axes from the wrist. */
  joints(a, o) {
    return this.base.map((b, f) => { const [d, h] = this.directions(f, a, o); let at = f ? add(this.root[f], act(this.fold(f, a, o, h), sub(b, this.root[f]))) : b.clone(); return [at, ...d.map((x, k) => at = at.clone().addScaledVector(x, this.length[f][k]))]; });
  }
  /* Place and turn of the palm bones and of the finger bones. */
  bones(a, o) {
    const palm = [], fingers = this.base.map((b, f) => {
      const [d, h] = this.directions(f, a, o); let at = b.clone();
      if (f) { const q = this.fold(f, a, o, h); at = add(this.root[f], act(q, sub(b, this.root[f]))); palm.push([this.root[f], q]); }
      return d.map((x, k) => { const r = [at, mul(frame(x, h), inv(this.rest[f][k]))]; at = at.clone().addScaledVector(x, this.length[f][k]); return r; });
    });
    return { palm, fingers };
  }
}

/* The body in the numbers of its joints: for each arm elbow 3, wrist 3, turn of the forearm (0 = thumb up), bend of the wrist to the palm and to the thumb, 21 angles; then the face. */
const ARM = 30, HAND = 9, FACE = 60, SIZE = 71, at3 = (b, i) => V(b[i], b[i + 1], b[i + 2]), put = (b, i, v) => { b[i] = v.x; b[i + 1] = v.y; b[i + 2] = v.z; };
const LIMITS = [[1.55, 1.90], [1.20, 1.50], [.60, .85]]; // radians: free up to the first number, never beyond the second
const give = (x, [free, most]) => { const a = Math.abs(x), room = most - free; return a <= free ? x : Math.sign(x) * (free + room * Math.tanh((a - free) / room)); };
class Arm {
  constructor(right, chain, elbow, wrist, hand) {
    this.side = right ? -1 : 1; this.chain = chain; this.hand = hand; const u = sub(elbow, chain[2]), f = sub(wrist, elbow);
    this.upper = u.length(); this.fore = f.length(); this.ud = u.normalize(); this.fd = f.normalize(); const hinge = unit(cross(this.ud, Z)); this.ub = inv(frame(this.ud, hinge)); this.fb = inv(frame(this.fd, hinge));
    const x = act(hand.axes, X); this.across = x.addScaledVector(this.fd, -x.dot(this.fd)).normalize(); this.out = cross(this.across, this.fd);
  }
  /* The shoulder rises when the elbow goes above it, and comes forward with the hand. */
  lift(e, w) { return mul(spin(Z, this.side * Math.min(.34, Math.max(0, e.y + .45) * .34)), spin(Y, -this.side * Math.min(.12, Math.max(0, w.z - .3) * .2))); }
  shoulder(e, w) { const q = this.lift(e, w), [a, b, c] = this.chain; return add(a, act(q, sub(b, a))).add(act(mix(Q(), q, .6), sub(c, b))); }
  /* Two bones from the shoulder to the wrist, the elbow as close to `seen` as they allow. */
  reach(from, seen, target, swing = 0) {
    const way = sub(target, from), l = clamp(way.length(), Math.abs(this.upper - this.fore) + .1, (this.upper + this.fore) * .992); way.setLength(l);
    const u = scale(way, 1 / l), along = (this.upper ** 2 - this.fore ** 2 + l * l) / (2 * l), aside = Math.sqrt(Math.max(0, this.upper ** 2 - along ** 2)); let bend = sub(seen, from); bend.addScaledVector(u, -bend.dot(u));
    if (bend.length() < 1e-3) { bend.set(this.side * .4, -1, -.3); bend.addScaledVector(u, -bend.dot(u)); }
    bend.normalize(); if (swing) bend = scale(bend, Math.cos(swing)).addScaledVector(cross(u, bend), Math.sin(swing));
    const elbow = from.clone().addScaledVector(u, along).addScaledVector(bend, aside), wrist = add(from, way), up = unit(sub(elbow, from)), fore = unit(sub(wrist, elbow)), hinge = unit(cross(up, scale(bend, -1)).addScaledVector(cross(up, fore), .5));
    return { elbow, wrist, up, fore, upper: mul(frame(up, hinge), this.ub), lower: mul(frame(fore, hinge), this.fb) };
  }
  palm(b, t, f, d) { const v = scale(this.across, -this.side * f).addScaledVector(this.out, -d), a = v.length(); return mul(spin(b.fore, -this.side * t), b.lower, a > 1e-6 ? spin(v.divideScalar(a), a) : Q(), this.hand.axes); }
  joints(b, palm) {
    const d = mul(inv(b.lower), palm, inv(this.hand.axes)), t = 2 * Math.atan2(d.x * this.fd.x + d.y * this.fd.y + d.z * this.fd.z, d.w), w = mul(spin(this.fd, -t), d), k = w.w < 0 ? -1 : 1, v = V(w.x * k, w.y * k, w.z * k), s = v.length(); v.multiplyScalar(s > 1e-6 ? 2 * Math.atan2(s, w.w * k) / s : 0);
    return [-this.side * wrap(t), -this.side * v.dot(this.across), -v.dot(this.out)];
  }
  strain(b, j) {
    const over = (x, s) => (Math.max(0, x) / s) ** 2;
    return over(Math.abs(j[0]) - LIMITS[0][0], .2) + over(Math.abs(j[1]) - LIMITS[1][0], .25) + over(Math.abs(j[2]) - LIMITS[2][0], .2) + over(b.elbow.y - Math.max(-.1, b.wrist.y * .5 - .05), .15) + (b.elbow.z < .35 ? over(.42 - b.elbow.x * this.side, .1) : 0);
  }
}

/* The figure as the player knows it: arms, thickness of the hands, relief of the body. */
export class Body {
  constructor(meta) {
    const B = Object.fromEntries(meta.bones.map(b => [b.name, { head: V(...b.head), tail: V(...b.tail) }])), hinge = meta.thumbHinge;
    this.arms = ['.R', '.L'].map(s => {
      const h = n => B[n + s].head, right = s === '.R', w = h('wrist'), finger = [1, 2, 3, 4, 5].map(f => [...[1, 2, 3].map(k => h(`finger${f}-${k}`)), B[`finger${f}-3${s}`].tail]);
      return new Arm(right, [h('clavicle'), h('shoulder01'), h('upperarm01')], h('lowerarm01'), w, new Hand(right, w, finger, [h('finger1-1'), ...[1, 2, 3, 4].map(k => h('metacarpal' + k))], V(right ? hinge[0] : -hinge[0], hinge[1], hinge[2])));
    });
    this.r = [...(meta.handRadius || [[.050, .034, .028], [.032, .028, .024], [.033, .029, .024], [.031, .027, .023], [.027, .023, .020]]).flat(), ...(meta.palmRadius || [.036, .036, .036, .034])]; this.front = meta.front;
  }
  /* Recorded pictures in the numbers of the joints. The elbow moves only when the arm would hurt; what is still too much the hand gives way. */
  read(poses) {
    const out = poses.map(p => { const b = new Float64Array(SIZE); b.set(p.subarray(62, 73), FACE); return b; });
    this.arms.forEach((arm, s) => {
      const o = s * 31, P = poses.map(p => ({ e: at3(p, o), w: at3(p, o + 3), q: Q(p[o + 6], p[o + 7], p[o + 8], p[o + 9]).normalize() })), from = P.map(p => arm.shoulder(p.e, p.w));
      const attempt = swing => { let strain = swing * swing * 4 * P.length; const a = P.map((p, i) => { const b = arm.reach(from[i], p.e, p.w, swing), j = arm.joints(b, p.q); strain += arm.strain(b, j); return [b, j]; }); return { a, strain }; };
      let best = attempt(0); if (best.strain > .02 * P.length) for (let k = -7; k <= 7; k++) if (k) { const x = attempt(k * .15); if (x.strain < best.strain) best = x; }
      for (let i = 1; i < P.length; i++) best.a[i][1][0] = best.a[i - 1][1][0] + wrap(best.a[i][1][0] - best.a[i - 1][1][0]);
      const turns = Math.round(best.a.reduce((n, x) => n + x[1][0], 0) / P.length / TURN) * TURN;
      best.a.forEach(([b, j], i) => { const t = out[i], k = s * ARM; put(t, k, b.elbow); put(t, k + 3, b.wrist); t[k + 6] = give(j[0] - turns, LIMITS[0]); t[k + 7] = give(j[1], LIMITS[1]); t[k + 8] = give(j[2], LIMITS[2]); t.set(poses[i].subarray(o + 10, o + 31), k + HAND); });
    });
    return out;
  }
  bent(b, s) { const o = s * ARM, e = at3(b, o), w = at3(b, o + 3), a = this.arms[s]; return a.reach(a.shoulder(e, w), e, w); }
  /* The hand of arm s as nineteen bones with flesh: [start, end, radius]; thumb first, the palm at the end. */
  flesh(b, s) {
    const o = s * ARM, a = this.arms[s], c = this.bent(b, s), q = a.palm(c, b[o + 6], b[o + 7], b[o + 8]), at = p => act(q, p).add(c.wrist), j = a.hand.joints(b, o + HAND).map(f => f.map(at)), out = [];
    j.forEach((f, i) => { for (let k = 0; k < 3; k++) out.push([f[k], f[k + 1], this.r[i * 3 + k]]); }); for (let f = 1; f < 5; f++) out.push([at(a.hand.root[f]), j[f][0], this.r[14 + f]]);
    return out;
  }
  /* The loose sleeve around the forearm and the lower half of the upper arm. */
  sleeve(b, s) {
    const c = this.bent(b, s), d = unit(sub(c.elbow, c.wrist)), up = sub(this.arms[s].shoulder(c.elbow, c.wrist), c.elbow), on = (v, w, k) => v.clone().addScaledVector(w, k);
    return [...[[.03, .30, .076], [.30, .58, .097], [.58, .83, .115]].map(([a, e, r]) => [on(c.wrist, d, a), on(c.wrist, d, e), r]), [on(c.elbow, up, .05), on(c.elbow, up, .55), .15]];
  }
  relief(x, y) {
    const g = this.front; if (!g) return -1; const u = (x - g.x0) / g.step, v = (y - g.y0) / g.step, i = Math.floor(u), j = Math.floor(v), n = g.columns; if (i < 0 || j < 0 || i + 1 >= n || j + 1 >= g.z.length / n) return -1;
    const a = u - i, b = v - j, c = [g.z[j * n + i], g.z[j * n + i + 1], g.z[(j + 1) * n + i], g.z[(j + 1) * n + i + 1]].map(z => z / 1000); return c.some(z => z <= -1) ? -1 : (c[0] * (1 - a) + c[1] * a) * (1 - b) + (c[2] * (1 - a) + c[3] * a) * b;
  }
}

/* ---------- contacts: Contact.swift ---------- */

/* Places on two segments that are closest to each other; `flat`: as the viewer sees them. */
function closest([p, p2], [q, q2], flat) {
  const u = sub(p2, p), v = sub(q2, q), w = sub(p, q), k = flat ? 0 : 1, dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z * k, a = dot(u, u), e = dot(v, v), f = dot(v, w), c = dot(u, w), b = dot(u, v), d = a * e - b * b;
  let s = d > 1e-9 ? clamp((b * f - c * e) / d, 0, 1) : flat ? .5 : 0; const t = clamp((b * s + f) / Math.max(e, 1e-9), 0, 1); s = a > 1e-9 ? clamp((b * t - c) / a, 0, 1) : flat ? .5 : 0;
  return p.clone().addScaledVector(u, s).sub(q.clone().addScaledVector(v, t));
}
function toPass(front, back) {
  let most = 0;
  for (const p of front) for (const q of back) {
    const r = p[2] + q[2] - .01, near = r + (p[0].distanceTo(p[1]) + q[0].distanceTo(q[1])) / 2, m = add(p[0], p[1]).sub(q[0]).sub(q[1]).multiplyScalar(.5); if (m.x * m.x + m.y * m.y > near * near || m.z > near) continue;
    const d = closest(p, q, true), side = d.x * d.x + d.y * d.y; if (side < r * r) most = Math.max(most, Math.sqrt(r * r - side) - d.z);
  }
  return most;
}
const toClear = (body, hand) => hand.reduce((m, [a, b, r]) => Math.max(m, body.relief(b.x, b.y) + r - .01 - b.z, body.relief(a.x, a.y) + r - .01 - a.z), 0);
function thumbDepth(h) { let d = 0; for (const t of [1, 2]) for (let f = 3; f < 15; f++) d = Math.max(d, h[t][2] + h[f][2] - .008 - closest(h[t], h[f]).length()); return d; }

/* The way between two signs, looked through in advance: where something would pass through something, the hand makes a small detour. */
const STEPS = 14;
class Detour {
  constructor(time, body, at) {
    this.time = time > .02 ? time : 0; if (!this.time) return; const N = [...Array(STEPS + 1).keys()], path = N.map(k => at(time * k / STEPS)), hands = path.map(b => [0, 1].map(s => body.flesh(b, s)));
    this.raise = [0, 1].map(s => hands.map(h => toClear(body, h[s])));
    const arms = path.map((b, k) => [0, 1].map(s => { const z = this.raise[s][k], h = [...hands[k][s], ...body.sleeve(b, s)]; return z > 0 ? h.map(([a, b, r]) => [V(a.x, a.y, a.z + z), V(b.x, b.y, b.z + z), r]) : h; }));
    // How far the one or the other arm would have to come forward to be in front. Where they meet at an end of the way, the one that needs less is in front there; arms that change places part first.
    const need = [0, 1].map(f => arms.map(a => toPass(a[f], a[1 - f]))), front = k => Math.max(need[0][k], need[1][k]) < .005 ? null : need[0][k] <= need[1][k] ? 0 : 1, first = front(0) ?? front(STEPS) ?? 0, last = front(STEPS) ?? first;
    const cost = c => N.reduce((z, k) => z + need[k < c ? first : last][k] ** 2, 0), change = first === last ? 0 : N.slice(1).reduce((m, c) => cost(c) < cost(m) ? c : m, 1);
    for (const k of N) { const f = k < change ? first : last; this.raise[f][k] += need[f][k]; }
    this.thumb = [0, 1].map(s => {
      const deep = N.filter(k => thumbDepth(hands[k][s]) > .004); if (!deep.length) return null; let best = { worst: Infinity };
      for (const way of [[0, 1], [1, 0], [.7, .7]]) {
        const more = N.map(() => 0); let worst = 0;
        for (const k of deep) { const b = path[k].slice(), o = s * ARM + HAND; let x = 0; do { x += .12; for (const i of [0, 1]) b[o + i] = path[k][o + i] + way[i] * x; } while (x < .8 && thumbDepth(body.flesh(b, s)) > .004); more[k] = x; worst = Math.max(worst, x); }
        if (worst < best.worst) best = { way, more, worst };
      }
      return best;
    });
    // It begins before it is needed and ends after. Both ends of the way are as recorded.
    const soft = x => { let y = x.map((_, i) => Math.max(x[Math.max(0, i - 1)], x[i], x[Math.min(STEPS, i + 1)])); for (let k = 0; k < 2; k++) y = y.map((_, i) => (y[Math.max(0, i - 1)] + 2 * y[i] + y[Math.min(STEPS, i + 1)]) / 4); return y.map((v, i) => v * ease(Math.min(i, STEPS - i) / 3)); };
    this.raise = this.raise.map(x => soft(x.map(v => Math.min(v, .45)))); for (const t of this.thumb) if (t) t.more = soft(t.more);
  }
  active(s, t) { if (!this.time || t >= this.time) return false; const i = Math.min(STEPS - 1, t / this.time * STEPS | 0), m = this.thumb[s]?.more; return Math.max(this.raise[s][i], this.raise[s][i + 1]) > .002 || !!m && Math.max(m[i], m[i + 1]) > .01; }
  apply(b, t) {
    if (!this.time || t >= this.time) return; const x = t / this.time * STEPS, i = clamp(x | 0, 0, STEPS - 1), u = x - i, w = [(1 - u) ** 3, 3 * u ** 3 - 6 * u * u + 4, 3 * u * (1 + u - u * u) + 1, u ** 3], at = p => w.reduce((n, k, j) => n + k * p[clamp(i - 1 + j, 0, STEPS)], 0) / 6;
    for (const s of [0, 1]) { const o = s * ARM, r = at(this.raise[s]), h = this.thumb[s]; b[o + 5] += r; b[o + 2] += r * .5; if (h) { const m = at(h.more); b[o + HAND] += h.way[0] * m; b[o + HAND + 1] += h.way[1] * m; } }
  }
}

/* ---------- movement: Motion.swift ---------- */

/* How people move: the fastest a part goes, the hardest it is pushed, time of an unhurried way. */
const PACE = { hand: [8, 95, .16, .14], palm: [13, 170, .13, .085], finger: [12, 230, .12, .085] }, timeFor = ([speed, push, start, more], way) => Math.max(start + more * way, 1.875 * way / speed, Math.sqrt(5.77 * way / push));
const ANGLES = [0, 1, 2, 3, 4].map(f => f ? [1 + 4 * f, 5 + 4 * f] : [0, 5]), most = (a, b, i, j) => { let m = 0; for (; i < j; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
const change = (a, b, s) => { const o = s * ARM; return { hand: Math.hypot(a[o + 3] - b[o + 3], a[o + 4] - b[o + 4], a[o + 5] - b[o + 5]), palm: most(a, b, o + 6, o + 9), fingers: Math.max(...ANGLES.map(([i, j]) => most(a, b, o + HAND + i, o + HAND + j))) }; };

class Phrase {
  constructor(frames, idle, fps) {
    this.f = frames; const n = frames.length; this.rests = frames.every(b => Math.hypot(b[ARM + 3] - idle[ARM + 3], b[ARM + 4] - idle[ARM + 4], b[ARM + 5] - idle[ARM + 5]) < .03);
    // How hard the body works from one picture to the next: 1 = as fast as people move when the recording runs at its own speed.
    const work = i => Math.max(...[0, 1].map(s => { const a = frames[Math.max(0, i - 1)], b = frames[i], c = frames[i + 1], d = change(b, c, s), o = s * ARM, bend = k => (a[k] - 2 * b[k] + c[k]) * fps * fps; let fingers = 0; for (let k = o + HAND; k < o + ARM; k++) fingers = Math.max(fingers, Math.abs(bend(k))); return Math.max(Math.max(d.hand / PACE.hand[0], d.palm / PACE.palm[0], d.fingers / PACE.finger[0]) * fps, Math.sqrt(Math.max(Math.hypot(bend(o + 3), bend(o + 4), bend(o + 5)) / PACE.hand[1], fingers / PACE.finger[1]))); }));
    const raw = n > 1 ? frames.slice(1).map((_, i) => work(i)) : [0], at = (x, i) => x[clamp(i, 0, x.length - 1)], wide = raw.map((_, i) => Math.max(at(raw, i - 1), raw[i], at(raw, i + 1))); this.e = wide.map((_, i) => (at(wide, i - 1) + 2 * wide[i] + at(wide, i + 1)) / 4);
  }
  get last() { return this.f.length - 1; }
  /* Between recorded pictures the body follows a smooth curve through them. */
  at(x) {
    const last = this.last; x = clamp(x, 0, last); const i = Math.min(x | 0, Math.max(0, last - 1)), t = x - i; if (!last || t < 1e-6) return this.f[i].slice();
    const [a, b, c, d] = [this.f[Math.max(0, i - 1)], this.f[i], this.f[i + 1], this.f[Math.min(last, i + 2)]], wa = t * (-.5 + t * (1 - .5 * t)), wb = 1 + t * t * (1.5 * t - 2.5), wc = t * (.5 + t * (2 - 1.5 * t)), wd = t * t * (.5 * t - .5), o = new Float64Array(SIZE);
    for (let k = 0; k < SIZE; k++) o[k] = a[k] * wa + b[k] * wb + c[k] * wc + d[k] * wd; return o;
  }
  effort(x) { const i = clamp(x | 0, 0, this.e.length - 1), j = Math.min(i + 1, this.e.length - 1); return this.e[i] + (this.e[j] - this.e[i]) * clamp(x - i, 0, 1); }
}

/* The way of one arm to the next sign. The arm, the palm, the thumb and every finger set off and arrive in their own time. */
class Travel {
  constructor(s, from, a, b) {
    this.s = s; this.from = from; this.wait = 0; const c = change(a, b, s), o = s * ARM + HAND, hand = timeFor(PACE.hand, c.hand), palm = timeFor(PACE.palm, c.palm), fingers = timeFor(PACE.finger, c.fingers);
    let closing = 0; for (let f = 1; f < 5; f++) { const i = o + 1 + 4 * f; closing += (b[i + 1] - a[i + 1] + b[i + 2] - a[i + 2]) / 4; } closing = clamp(closing, -1, 1);
    // A fist closes from the little finger, a hand opens from the index finger; the thumb leaves first and lies down last.
    const wave = .04 * Math.abs(closing), late = .05 * Math.abs(closing), all = this.time = Math.max(hand, palm, fingers + Math.max(wave, late)), win = (need, from) => [from / all, Math.min(1, (from + Math.max(need, all * .75 - from)) / all)];
    this.w = [[0, .95], [0, 1], win(palm, 0), win(fingers, closing > 0 ? late : 0), ...[1, 2, 3, 4].map(f => win(fingers, wave * (closing > 0 ? 4 - f : f - 1) / 3))];
  }
  apply(b, t) {
    const a = this.from(t), x = Math.max(0, t - this.wait) / (this.time - this.wait), o = this.s * ARM, go = (i, j, [p, q]) => { const w = 1 - ease((x - p) / (q - p)); for (; i < j; i++) b[o + i] += (a[o + i] - b[o + i]) * w; };
    go(0, 3, this.w[0]); go(3, 6, this.w[1]); go(6, 9, this.w[2]); ANGLES.forEach(([i, j], f) => go(HAND + i, HAND + j, this.w[3 + f]));
    // Hands move in arcs: a long way goes a little towards the viewer.
    const hill = Math.min(.10, Math.hypot(a[o + 3] - b[o + 3], a[o + 4] - b[o + 4]) * .12) * 16 * x * x * (1 - x) * (1 - x); b[o + 5] += hill; b[o + 2] += hill * .5;
  }
}

/* Every joint follows the wanted picture like a mass on a damped spring, so speed never changes in a jump. */
const FORCE = Array.from({ length: SIZE }, (_, i) => i >= FACE ? (i < FACE + 5 ? 11 : 20) : i % ARM < 3 ? 21 : i % ARM < 6 ? 24 : i % ARM < HAND ? 25.5 : 28);
class Muscles {
  constructor(b) { this.b = b.slice(); this.v = new Float64Array(SIZE); this.firm = 1; }
  follow(t, speed, dt) {
    const near = Math.hypot(t[3] - t[ARM + 3], t[4] - t[ARM + 4], t[5] - t[ARM + 5]); this.firm += (1 + clamp((.85 - near) / .35, 0, 1) - this.firm) * Math.min(1, dt * 10); // hands that work together are more precise
    for (let i = 0; i < SIZE; i++) { const arms = i < FACE, w = FORCE[i] * (arms ? this.firm : 1), e = Math.exp(-w * dt), aim = arms ? t[i] + speed[i] * .8 / w : t[i], d = this.b[i] - aim, k = this.v[i] + d * w; this.b[i] = aim + (d + k * dt) * e; this.v[i] = (this.v[i] - k * w * dt) * e; }
  }
}

/* ---------- player: SignPlayer.swift, for a written text that has time ---------- */

export class Player {
  constructor(data, body) {
    this.d = data; this.body = body; this.speed = 1.2; const idle = body.read([data.idle])[0]; this.rest = new Phrase([idle], idle, data.fps); this.p = this.rest; this.phase = this.stayed = 0; this.ways = [null, null]; this.since = [0, 0]; this.detour = new Detour(0); this.gone = 0;
    this.wanted = idle.slice(); this.v = new Float64Array(SIZE); this.m = new Muscles(idle); this.pose = this.m.b; this.steps = []; this.cur = null; this.idleFor = 9; this.cache = new Map();
  }
  get busy() { return !!this.cur || this.steps.length > 0; }
  phrase(id, make) { if (!this.cache.has(id)) this.cache.set(id, new Phrase(make(), this.rest.f[0], this.d.fps)); return this.cache.get(id); }
  play(units) {
    this.steps = []; this.idleFor = 0; if (this.cur) { this.cur = null; this.go(this.rest, true); this.look(); }
    for (const u of units) {
      const clips = u.clips.filter(k => this.d.clips.has(k));
      clips.forEach((k, i) => {
        const raw = this.d.clips.get(k), pace = Math.max(1, raw.length / this.d.fps * .75), twice = i > 0 && clips[i - 1] === k && clips[i - 2] !== k;
        this.steps.push(u.spelled ? { u, p: this.phrase((twice ? '2' : '1') + k, () => this.letter(raw, twice)), speed: 1.25, hold: .045, over: 0 } : { u, p: this.phrase(k, () => this.body.read(raw)), speed: this.speed * pace, hold: 0, over: Math.min(.14, raw.length / this.d.fps / pace / this.speed * .22) });
      });
    }
  }
  /* A letter that stands still is one picture. The second of two equal letters slides aside, otherwise nobody would see that there are two. */
  letter(raw, twice) {
    let b = this.body.read(raw), way = 0; for (let i = 1; i < b.length; i++) { const c = change(b[i - 1], b[i], 0); way += c.hand * 5 + c.palm + c.fingers; }
    if (way < .15) b = [b[b.length / 2 | 0]]; if (twice) for (const x of b) { x[0] -= .05; x[3] -= .07; } return b;
  }
  step(dt) {
    while (dt > 1e-6) { const h = Math.min(dt, 1 / 120); dt -= h; this.move(h); const t = this.target(); for (let i = 0; i < SIZE; i++) this.v[i] = (t[i] - this.wanted[i]) / h; this.wanted = t; this.m.follow(t, this.v, h); }
  }
  target() { const b = this.p.at(this.phase); if (this.p.rests) b.set(this.rest.f[0].subarray(ARM, FACE), ARM); this.ways.forEach((w, s) => w?.apply(b, this.since[s])); this.detour.apply(b, this.gone); return b; }
  look() {
    const left = this.ways.map((w, s) => w ? w.time - this.since[s] : 0), rate = this.cur ? this.rate(this.cur) : 0, { p, phase, rest } = this, last = p.last; this.gone = 0;
    this.detour = new Detour(Math.max(...left), this.body, t => { const b = p.at(Math.min(last, phase + rate * Math.max(0, t - left[0]))); if (p.rests) b.set(rest.f[0].subarray(ARM, FACE), ARM); this.ways.forEach((w, s) => { if (t < left[s]) w.apply(b, this.since[s] + t); }); return b; });
  }
  move(h) {
    this.gone += h; for (const s of [0, 1]) if (this.ways[s]) { this.since[s] += h; if (this.since[s] >= this.ways[s].time) this.ways[s] = null; }
    const c = this.cur;
    if (!c) { if (this.steps.length) return this.begin(this.steps.shift()); if (this.idleFor <= .3 && this.idleFor + h > .3 && this.p !== this.rest) { this.go(this.rest); this.look(); } this.idleFor += h; return; }
    const left = this.ways[0] ? this.ways[0].time - this.since[0] : 0; if (left > c.over) return; // the new sign comes alive before the hand has fully arrived
    const last = c.p.last, rate = this.rate(c); this.phase = Math.min(last, this.phase + rate * h * (left > 0 ? 1 - left / c.over : 1)); if (left > 0) return;
    if (this.phase >= last) this.stayed += h; if ((last - this.phase) / rate > c.over || this.stayed < c.hold) return;
    if (this.steps.length) this.begin(this.steps.shift()); else if (this.phase >= last) { this.cur = null; this.idleFor = 0; this.word = null; this.onword?.(null); }
  }
  /* Recorded pictures per second: a hand that already moves fast is not driven further. */
  rate(c) { const f = this.d.fps; return Math.min(f * c.speed, Math.max(f * 29 / 30, f * 1.1 / Math.max(1e-3, c.p.effort(this.phase)))); }
  go(next, glide) {
    const now = this.wanted, old = this.p, at = this.phase, r = this.cur ? this.rate(this.cur) : 0, v = this.v.slice(), rest = old.last - at, onward = t => old.at(rest > 1e-3 ? at + rest * (1 - Math.exp(-r * t / rest)) : at), runout = t => { const k = .07 * (1 - Math.exp(-t / .07)); return now.map((x, i) => x + v[i] * k); };
    this.p = next; this.phase = this.stayed = 0; const goal = next.at(0), fresh = [null, null]; if (next.rests) goal.set(this.rest.f[0].subarray(ARM, FACE), ARM);
    for (const s of [0, 1]) { if (s && next.rests && old.rests && !glide) continue; fresh[s] = new Travel(s, glide || this.ways[s] || this.detour.active(s, this.gone) ? runout : onward, now, goal); }
    // Both hands of a sign arrive together; a hand with nothing to say sinks slowly.
    const both = Math.max(fresh[0].time, next.rests ? 0 : fresh[1].time), down = next === this.rest;
    fresh.forEach((w, s) => { if (w) { this.ways[s] = w; w.time = s && next.rests || down ? Math.max(.8, w.time * 1.6) : both; this.since[s] = 0; } });
    // At rest one hand lies on the other: the upper one leaves first and comes back last.
    if (!glide && fresh[0] && fresh[1] && (old === this.rest || down)) { const w = fresh[down ? 0 : 1]; w.wait = down ? .25 : .10; w.time += w.wait; }
  }
  begin(s) { this.go(s.p); this.cur = s; this.idleFor = 0; this.look(); if (this.word !== s.u) { this.word = s.u; this.onword?.(s.u); } }
}

/* ---------- figure ---------- */

/* Same rules as HumanRig.swift in the app. */
class Rig {
  constructor(meta, body) {
    this.body = body; this.b = meta.bones.map(b => ({ ...b, head: V(...b.head), tail: V(...b.tail) })); this.i = Object.fromEntries(meta.bones.map((b, i) => [b.name, i])); this.place = this.b.map(b => b.head.clone()); this.turn = this.b.map(() => Q());
    this.limbs = ['.R', '.L'].map(s => { const at = n => this.i[n + s]; return { clav: at('clavicle'), sh: at('shoulder01'), u1: at('upperarm01'), u2: at('upperarm02'), f1: at('lowerarm01'), f2: at('lowerarm02'), w: at('wrist'), palm: [1, 2, 3, 4].map(k => at('metacarpal' + k)), fingers: [1, 2, 3, 4, 5].map(f => [1, 2, 3].map(j => at(`finger${f}-${j}`))) }; });
  }
  follow(i, q) { const b = this.b[i], p = b.parent; this.place[i] = p < 0 ? b.head.clone() : act(this.turn[p], sub(b.head, this.b[p].head)).add(this.place[p]); this.turn[i] = q; }
  apply(p, breath) {
    const still = Q(), at = n => this.i[n], f = p.subarray(FACE), sway = mul(spin(Z, -f[0] * .16), spin(X, -.012 * breath));
    ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((n, k) => this.follow(at(n), mix(still, sway, (k + 1) / 5)));
    const look = mul(spin(Z, f[4]), spin(Y, f[2]), spin(X, -f[3] * .8));
    ['neck01', 'neck02', 'neck03'].forEach((n, k) => this.follow(at(n), mix(sway, look, [.18, .4, .65][k])));
    this.follow(at('head'), look); this.follow(at('jaw'), look); for (const e of ['eye.R', 'eye.L']) this.follow(at(e), mix(look, still, .75));
    this.limbs.forEach((l, s) => this.arm(l, this.body.arms[s], p, s, sway));
  }
  arm(l, arm, p, s, body) {
    const o = s * ARM, c = this.body.bent(p, s), palm = arm.palm(c, p[o + 6], p[o + 7], p[o + 8]), lift = arm.lift(c.elbow, c.wrist);
    this.follow(l.clav, mul(lift, body)); this.follow(l.sh, mix(body, mul(lift, body), .6)); this.follow(l.u1, body);
    // The upper arm rolls towards the elbow and the forearm towards the palm little by little: a sleeve is not a screw.
    const b = arm.reach(this.place[l.u1], c.elbow, c.wrist), back = inv(arm.hand.axes), swing = mul(Q().setFromUnitVectors(unit(act(body, arm.ud)), b.up), body), d = mul(b.upper, inv(swing)), roll = wrap(2 * Math.atan2(d.x * b.up.x + d.y * b.up.y + d.z * b.up.z, d.w)), twist = -arm.side * arm.joints(b, palm)[0];
    this.turn[l.u1] = mul(spin(b.up, roll * .45), swing); this.follow(l.u2, b.upper); this.place[l.f1] = b.elbow; this.turn[l.f1] = mul(spin(b.fore, twist * .22), b.lower);
    this.place[l.f2] = b.elbow.clone().addScaledVector(b.fore, this.b[l.f2].head.distanceTo(this.b[l.f1].head)); this.turn[l.f2] = mul(spin(b.fore, twist * .68), b.lower); this.place[l.w] = b.wrist; this.turn[l.w] = mul(palm, back);
    const h = arm.hand.bones(p, o + HAND), set = (i, [at, q]) => { this.place[i] = act(palm, at).add(b.wrist); this.turn[i] = mul(palm, q, back); }; l.palm.forEach((i, k) => set(i, h.palm[k])); l.fingers.forEach((f, k) => f.forEach((i, j) => set(i, h.fingers[k][j])));
  }
}

function studio(renderer) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), im = g.createImageData(256, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const v = y / 128, u = x / 256, l = .86 - .62 * v + Math.exp(-(((u - .36) / .07) ** 2) - ((v - .36) / .16) ** 2) * .55 + Math.exp(-(((u - .68) / .1) ** 2) - ((v - .42) / .2) ** 2) * .2, k = (y * 256 + x) * 4; im.data.set([l * 252, l * 250, l * 250, 255], k); }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace;
  const p = new T.PMREMGenerator(renderer), e = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); return e;
}

export class Figure {
  static async load(canvas, base) {
    const [meta, bin] = await Promise.all([fetch(base + 'signer.json').then(r => r.json()), fetch(base + 'signer.bin').then(r => r.arrayBuffer())]);
    const loader = new T.TextureLoader(), maps = await Promise.all(meta.parts.map(p => p.texture ? loader.loadAsync(base + p.texture.replace(/\.\w+$/, '.webp')) : null));
    return new Figure(canvas, meta, bin, maps);
  }
  constructor(canvas, meta, bin, maps) {
    this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.scene.environment = studio(this.r); this.scene.environmentIntensity = .95;
    this.cam = new T.PerspectiveCamera(25, 1, 1, 30); this.cam.position.set(0, -.33, 7.6);
    const light = (c, i, x, y, z, sh) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); if (sh) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2.4, near: .5, far: 14 }); l.shadow.bias = -.002; l.shadow.normalBias = .02; l.shadow.radius = 4; } this.scene.add(l); };
    light(0xfff6ea, 2.5, -2.4, 2.6, 5, true); light(0xd6e8ff, .6, 3.6, .8, 3.2); light(0xdbebff, 1.5, 1.8, 2.4, -4, true); // without a shadow the last one would shine through the hands
    this.body = new Body(meta); this.rig = new Rig(meta, this.body); this.nodes = this.rig.b.map(b => { const n = new T.Bone(); n.position.copy(b.head); this.scene.add(n); return n; });
    const inverse = this.rig.b.map(b => new T.Matrix4().makeTranslation(-b.head.x, -b.head.y, -b.head.z)), skeleton = new T.Skeleton(this.nodes, inverse);
    this.faces = []; this.shown = {}; this.clock = 1;
    meta.parts.forEach((p, k) => {
      const n = p.vertices, F = (o, c) => new T.BufferAttribute(new Float32Array(bin.slice(o, o + n * c * 4)), c), g = new T.BufferGeometry();
      g.setAttribute('position', F(p.offset, 3)); g.setAttribute('normal', F(p.offset + n * 12, 3)); g.setAttribute('uv', F(p.offset + n * 24, 2));
      g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(bin.slice(p.offset + n * 32, p.offset + n * 40)), 4)); g.setAttribute('skinWeight', F(p.offset + n * 40, 4));
      g.setIndex(new T.BufferAttribute(new Uint32Array(bin.slice(p.index, p.index + p.triangles * 12)), 1));
      const t = maps[k]; if (t) { t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; }
      const m = new T.MeshStandardMaterial({ map: t, metalness: 0, roughness: { body: .56, eyes: .12, teeth: .35, hair: .68, top: .92 }[p.name] ?? .8 });
      if (p.name === 'eyes') m.alphaTest = .4; // the clear cornea must not hide the iris
      if (p.name === 'hair') { m.alphaTest = .5; m.side = T.DoubleSide; } else if (p.name === 'brows' || p.name === 'lashes') { m.transparent = true; m.alphaTest = .08; m.depthWrite = false; m.side = T.DoubleSide; }
      if (p.shapes.length) { g.morphTargetsRelative = true; g.morphAttributes.position = p.shapes.map(([, o]) => F(o, 3)); }
      const mesh = new T.SkinnedMesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = !['brows', 'lashes'].includes(p.name); mesh.bind(skeleton, new T.Matrix4()); this.scene.add(mesh);
      if (p.shapes.length) this.faces.push([mesh, p.shapes.map(x => x[0])]);
    });
  }
  apply(p, dt) {
    this.clock += dt; this.rig.apply(p, Math.sin(this.clock * 1.5)); this.nodes.forEach((n, i) => { n.position.copy(this.rig.place[i]); n.quaternion.copy(this.rig.turn[i]); });
    const f = p.subarray(FACE), b = this.clock % 3.9, blink = Math.max(f[10] > .55 ? 1 : 0, b < .16 ? Math.sin(b / .16 * Math.PI) : 0);
    const want = { jaw: Math.max(0, Math.min(f[5], .7) - .12) * .6, browUp: Math.max(0, Math.min(1, f[6]) - .15), browDown: f[7] * .7, smile: Math.min(.7, .16 + f[8] * .45), pucker: f[9] * .6, blink: Math.max(.1, blink) }, s = Math.min(1, dt * 14);
    for (const k in want) this.shown[k] = k === 'blink' || !(k in this.shown) ? want[k] : this.shown[k] + (want[k] - this.shown[k]) * s;
    for (const [m, names] of this.faces) names.forEach((n, i) => { m.morphTargetInfluences[i] = this.shown[n] || 0; });
  }
  resize(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  draw() { this.r.render(this.scene, this.cam); }
}
