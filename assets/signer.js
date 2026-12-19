// The signer from the Ishara app, rebuilt for the browser: same skeleton data, same dictionary rules, smaller vocabulary.
import * as T from './three.module.min.js';

const DIMS = 149;
const CHAINS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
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

const Q = (x = 0, y = 0, z = 0, w = 1) => new T.Quaternion(x, y, z, w), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const mul = (...q) => q.reduce((a, b) => a.clone().multiply(b)), spin = (axis, a) => Q().setFromAxisAngle(axis, a), mix = (a, b, t) => a.clone().slerp(b, t), act = (q, v) => v.clone().applyQuaternion(q);
/* Rotation whose y axis follows `along` and whose x axis leans to `across`. */
function frame(along, across) {
  const y = along.clone().normalize(), x = across.clone().addScaledVector(y, -across.dot(y));
  if (x.lengthSq() < 1e-10) x.copy(Math.abs(y.x) < .9 ? X : Z).addScaledVector(y, -(Math.abs(y.x) < .9 ? y.x : y.z));
  x.normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}
/* Share `t` of the twist around `axis` that leads from a to b. */
function twist(a, b, axis, t) {
  const d = mul(b, a.clone().invert()); let g = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
  if (g > Math.PI) g -= 2 * Math.PI; else if (g < -Math.PI) g += 2 * Math.PI;
  return mul(spin(axis, g * t), a);
}

/* Same rules as HumanRig.swift in the app. */
class Rig {
  constructor(bones) {
    this.b = bones.map(b => ({ ...b, head: V(...b.head), tail: V(...b.tail) })); this.i = Object.fromEntries(bones.map((b, i) => [b.name, i]));
    this.place = this.b.map(b => b.head.clone()); this.turn = this.b.map(() => Q());
    const h = n => this.b[this.i[n]].head;
    this.arms = ['.R', '.L'].map(s => {
      const u = h('lowerarm01' + s).clone().sub(h('upperarm01' + s)), f = h('wrist' + s).clone().sub(h('lowerarm01' + s)), at = n => this.i[n + s];
      return { clav: at('clavicle'), sh: at('shoulder01'), u1: at('upperarm01'), u2: at('upperarm02'), f1: at('lowerarm01'), f2: at('lowerarm02'), w: at('wrist'), palm: [1, 2, 3, 4].map(k => at('metacarpal' + k)), fingers: [1, 2, 3, 4, 5].map(f => [1, 2, 3].map(j => at(`finger${f}-${j}`))),
        ul: u.length(), fl: f.length(), ud: u.normalize(), fd: f.normalize(), rest: frame(h('finger3-1' + s).clone().sub(h('wrist' + s)), h('finger2-1' + s).clone().sub(h('finger5-1' + s))) };
    });
  }
  follow(i, q) { const b = this.b[i], p = b.parent; this.place[i] = p < 0 ? b.head.clone() : act(this.turn[p], b.head.clone().sub(this.b[p].head)).add(this.place[p]); this.turn[i] = q; }
  apply(p, breath) {
    const still = Q(), at = n => this.i[n], sway = mul(spin(Z, -p[138] * .16), spin(X, -.012 * breath));
    ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((n, k) => this.follow(at(n), mix(still, sway, (k + 1) / 5)));
    const look = mul(spin(Z, p[142]), spin(Y, p[140]), spin(X, -p[141] * .8));
    ['neck01', 'neck02', 'neck03'].forEach((n, k) => this.follow(at(n), mix(sway, look, [.18, .4, .65][k])));
    this.follow(at('head'), look); this.follow(at('jaw'), look); for (const e of ['eye.R', 'eye.L']) this.follow(at(e), mix(look, still, .75));
    this.arms.forEach((a, s) => this.arm(a, p, s, sway));
  }
  arm(a, p, s, body) {
    const o = s * 69, side = s ? 1 : -1, P = i => V(p[o + i], p[o + i + 1], p[o + i + 2]), hand = i => P(6 + i * 3), seenElbow = P(0), b = this.b;
    const palm = mul(frame(hand(9).sub(hand(0)), hand(5).sub(hand(17))), a.rest.clone().invert()), fingers = [], gap = V(0, 0, 0);
    a.fingers.forEach((js, f) => {
      let q = palm.clone(); const row = [], tip = act(palm, b[js[0]].head.clone().sub(b[a.w].head));
      js.forEach((n, j) => {
        const rest = (j < 2 ? b[js[j + 1]].head : b[n].tail).clone().sub(b[n].head), seen = hand(CHAINS[f][j + 1]).sub(hand(CHAINS[f][j]));
        if (seen.length() > 1e-5) { const from = act(q, rest).normalize(), to = seen.normalize(); if (from.dot(to) > -.98) q = mul(Q().setFromUnitVectors(from, to), q); }
        row.push(q); tip.add(act(q, rest));
      });
      fingers.push(row); if (f === 1 || f === 2) gap.add(hand(CHAINS[f][3]).sub(tip).multiplyScalar(.5));
    });
    if (gap.length() > .14) gap.setLength(.14);
    const seenWrist = P(3).add(gap), rise = Math.max(0, seenElbow.y + .45), fwd = Math.max(0, seenWrist.z - .3), lift = mul(spin(Z, side * Math.min(.34, rise * .34)), spin(Y, -side * Math.min(.12, fwd * .2)));
    this.follow(a.clav, mul(lift, body)); this.follow(a.sh, mix(body, mul(lift, body), .6)); this.follow(a.u1, body);
    const origin = this.place[a.u1], reach = seenWrist.clone().sub(origin), l = Math.min(Math.max(reach.length(), Math.abs(a.ul - a.fl) + .1), (a.ul + a.fl) * .992); reach.setLength(l);
    const u = reach.clone().divideScalar(l), along = (a.ul ** 2 - a.fl ** 2 + l * l) / (2 * l), out = Math.sqrt(Math.max(0, a.ul ** 2 - along ** 2)), bend = seenElbow.sub(origin); bend.addScaledVector(u, -bend.dot(u));
    if (bend.length() < 1e-3) { bend.set(side * .4, -1, -.3); bend.addScaledVector(u, -bend.dot(u)); } bend.normalize();
    const elbow = origin.clone().addScaledVector(u, along).addScaledVector(bend, out), wrist = origin.clone().add(reach), up = elbow.clone().sub(origin).normalize(), fore = wrist.clone().sub(elbow).normalize();
    const rest = a.ud.clone().cross(Z).normalize(), hinge = up.clone().cross(bend.clone().negate()).addScaledVector(up.clone().cross(fore), .5).normalize();
    const upper = mul(frame(up, hinge), frame(a.ud, rest).invert()), lower = mul(frame(fore, hinge), frame(a.fd, rest).invert()), swing = mul(Q().setFromUnitVectors(act(body, a.ud).normalize(), up), body);
    this.turn[a.u1] = twist(swing, upper, up, .45); this.follow(a.u2, upper);
    this.place[a.f1] = elbow; this.turn[a.f1] = twist(lower, palm, fore, .22);
    this.place[a.f2] = elbow.clone().addScaledVector(fore, b[a.f2].head.distanceTo(b[a.f1].head)); this.turn[a.f2] = twist(lower, palm, fore, .68);
    this.place[a.w] = wrist; this.turn[a.w] = palm; for (const m of a.palm) this.follow(m, palm);
    a.fingers.forEach((js, f) => js.forEach((n, j) => this.follow(n, fingers[f][j])));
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
    light(0xfff6ea, 2.5, -2.4, 2.6, 5, true); light(0xd6e8ff, .6, 3.6, .8, 3.2); light(0xdbebff, 1.5, 1.8, 2.4, -4);
    this.rig = new Rig(meta.bones); this.nodes = this.rig.b.map(b => { const n = new T.Bone(); n.position.copy(b.head); this.scene.add(n); return n; });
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
    const b = this.clock % 3.9, blink = Math.max(p[148] > .55 ? 1 : 0, b < .16 ? Math.sin(b / .16 * Math.PI) : 0);
    const want = { jaw: Math.max(0, Math.min(p[143], .7) - .12) * .6, browUp: Math.max(0, Math.min(1, p[144]) - .15), browDown: p[145] * .7, smile: Math.min(.7, .16 + p[146] * .45), pucker: p[147] * .6, blink: Math.max(.1, blink) }, s = Math.min(1, dt * 14);
    for (const k in want) this.shown[k] = k === 'blink' || !(k in this.shown) ? want[k] : this.shown[k] + (want[k] - this.shown[k]) * s;
    for (const [m, names] of this.faces) names.forEach((n, i) => { m.morphTargetInfluences[i] = this.shown[n] || 0; });
  }
  resize(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  draw() { this.r.render(this.scene, this.cam); }
}
