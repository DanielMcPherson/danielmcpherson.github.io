// Fringe Club haircut judge. Plain JavaScript: no imports, no browser features, no
// randomness, and the input is never changed.
//
//   judgeHaircut({client, locks})            -> how well it was done, the same for everyone
//   tasteFor(mood, judgement, {client, locks}) -> how she feels about it: `likes` is whether
//     she wants a cut like this, however well it is done; `happiness` is both together
//
// The judge reads the haircut as a map of locks on her head. It looks at what shows:
// short hair hidden under long hair from above counts for less than the same patch
// in plain view. See tasks/HAIRCUT-FORMAT.md for the lock fields.

// ---- Thresholds. Lengths are in the game's units, angles in radians on her head. ----

// Shorter than this is clipper work: a buzz, stubble or skin.
const BARE = 26;
// Shaved locks this close together belong to one patch, so a wobbly border doesn't split it.
const LINK_RADIUS = 0.42;
// Edge locks, the hairline ring, are within this much (polar radians) of the lowest
// lock below them.
const EDGE_BAND = 0.14;
// Neighbors: up to this many locks within this angle of each other.
const NEIGHBORS = 8;
const NEIGHBOR_RADIUS = 0.38;
// Hair falling from above hides a spot when it passes within this angle of it...
const COVER_WIDTH = 0.2;
// ...and its end lands at least this far (in polar radians) below the spot.
const COVER_MARGIN = 0.3;
// This many locks over a spot hide it completely; fewer hide it partly.
const COVER_FULL = 2;
// A hidden flaw counts this much of a visible one. It shows when her hair is pinned up.
const HIDDEN_WEIGHT = 0.2;
// Length units per polar radian of drop down the head. Ends hang at polar + length / DROP.
const DROP = 118;
// A hair lock counts as stray when this share of its neighbors is bare...
const STRAY_SHARE = 0.7;
// ...and it is this much longer than them.
const STRAY_EXTRA = 30;
// Severity of stray locks rises with their count: 1 - exp(-STRAY_RATE * weighted count).
const STRAY_RATE = 0.55;
// A bare patch reaching the hairline along less than this much of it (radians of the
// ring around her face and nape), with hair on both sides, is a notch, not a shaved section.
const NOTCH_CONTACT = 1.4;
// Visible bare locks in a hole or notch for full severity.
const HOLE_FULL = 7;
// A lock's end further than this (polar radians) from its neighbors' ends is out of line.
const RAGGED_DEV = 0.45;
// Summed excess over RAGGED_DEV, in polar radians, for full severity.
const RAGGED_FULL = 6;
// In short hair, a difference in log length bigger than this is a patch or a tuft.
const PATCHY_DEV = 0.5;
// Summed excess over PATCHY_DEV for full severity.
const PATCHY_FULL = 5;
// Mirror pairs whose ends differ by more than this are lopsided...
const ASYM_DH = 0.5;
// ...and this share of lopsided pairs, with steps in the hem, reads as half finished.
const ASYM_SHARE = 0.2;
// Lopsided pairs that agree on which side is shorter at least this often mean one side
// was finished and the other not.
const ONE_SIDED = 0.7;
// At the back, pairs this close to the middle (x, on a unit head) show the step...
const STEP_ZONE = 0.25;
// ...a step bigger than this (polar radians, averaged) is a fault, full severity this much more.
const STEP_MIN = 0.15;
const STEP_FULL = 0.5;
// Dyed locks with fewer same-color neighbors than this share, and not part of a streak,
// look like random spots.
const DYE_COHERENT = 0.34;
// Dye matters less than cutting: its severity is scaled down by this.
const DYE_WEIGHT = 0.6;
// Dye severity rises with the random locks that show: 1 - exp(-count / DYE_SCALE).
const DYE_SCALE = 2.5;
// A reverse mohawk: the middle band (|x| below MIDDLE on a unit head) mostly shaved,
// both sides (|x| above SIDES) mostly long.
const MIDDLE = 0.2;
const SIDES = 0.45;
// The hem: going round her head in this many steps, the lowest hair end within HEM_WIDTH
// (radians) of each. A jump between places HEM_APART steps apart is uneven when it is
// bigger than HEM_JUMP (model units, her head is about 250 tall) and bigger than the
// same place had before the cut.
const HEM_STEPS = 72;
const HEM_WIDTH = 0.14;
const HEM_JUMP = 12;
const HEM_APART = 4;
// Beside her face the hem always jumps, from the fringe to the sides.
const HEM_FACE = 0.8;
// Where this share of the hair is shaved, the hem is a border and not a line of ends.
const HEM_SHAVED = 0.4;
// Uneven length summed around her head: ignored up to HEM_MIN, full severity HEM_FULL later.
// Careful cuts made with the game's tools stay under 75, careless ones start near 90.
const HEM_MIN = 55;
const HEM_FULL = 100;
// A bare lock with no hair hanging this far (polar radians) past it is below the hem: a
// short bob clipped level leaves a clean nape.
const BELOW_HEM = 0.2;
// Severity of the other problems added to the worst one, at this share.
const OTHERS_SHARE = 0.35;
// Verdicts by execution score.
const BOTCHED_BELOW = 0.4;
const CLEAN_ABOVE = 0.7;
// Problems below this severity aren't reported.
const REPORT_MIN = 0.12;

// ---- Geometry ----

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const median = list => {
  if (!list.length) return NaN;
  const s = [...list].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Where a lock sits, seen from her point of view.
function region(lock) {
  const side = Math.sin(lock.a), front = Math.cos(lock.a);
  if (lock.polar < 0.45) return 'crown';
  if (front > 0.6 && lock.polar < 1.2) return 'fringe';
  if (front < -0.5 && lock.polar > 1.3) return 'nape';
  if (front < -0.55) return 'back';
  return side > 0 ? 'left' : 'right';
}
const where = (locks, ids) => {
  const count = {};
  for (const i of ids) { const r = region(locks[i]); count[r] = (count[r] || 0) + 1; }
  const list = Object.entries(count).sort((a, b) => b[1] - a[1]);
  if (!list.length) return 'all';
  if (list.length >= 4 && list[0][1] < ids.length * 0.4) return 'all';
  return list[0][0];
};

function prepare(locks) {
  const n = locks.length;
  const L = locks.map(l => Math.max(0, l.length));
  const pos = locks.map(l => [Math.sin(l.a) * Math.sin(l.polar), Math.cos(l.polar), Math.cos(l.a) * Math.sin(l.polar)]);
  const H = locks.map((l, i) => l.polar + L[i] / DROP);
  const bare = L.map(v => v <= BARE);
  const fringeZone = locks.map(l => !!l.fringe || (Math.cos(l.a) > 0.6 && l.polar < 1.2 && l.polar > 0.3));
  // Angles between locks. Far pairs are only marked far, which is all the judge needs.
  const D = Array.from({ length: n }, () => new Float64Array(n));
  const FAR = Math.cos(0.7);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = pos[i][0] * pos[j][0] + pos[i][1] * pos[j][1] + pos[i][2] * pos[j][2];
    D[i][j] = D[j][i] = d < FAR ? 3 : Math.acos(Math.min(1, d));
  }
  const near = [];
  for (let i = 0; i < n; i++) {
    const list = [];
    for (let j = 0; j < n; j++) if (j !== i && D[i][j] < NEIGHBOR_RADIUS) list.push(j);
    list.sort((x, y) => D[i][x] - D[i][y]);
    near.push(list.slice(0, NEIGHBORS));
  }
  const ca = locks.map(l => Math.cos(l.a)), sa = locks.map(l => Math.sin(l.a)), sp = locks.map(l => Math.sin(l.polar));
  // The angle around her head between two locks, 0 to pi.
  const around = (i, j) => Math.acos(clamp(ca[i] * ca[j] + sa[i] * sa[j], -1, 1));
  // Edge locks: nothing planted below them nearby. They form the hairline ring.
  const edge = locks.map((l, i) => {
    for (let j = 0; j < n; j++)
      if (locks[j].polar > l.polar + EDGE_BAND && around(i, j) * sp[j] < 0.3) return false;
    return true;
  });
  // Unshaved locks planted above each lock that fall over it on their way down.
  const above = locks.map((l, i) => {
    const list = [];
    for (let j = 0; j < n; j++) {
      if (j === i || bare[j] || locks[j].polar >= l.polar - 0.04) continue;
      if (around(i, j) * sp[i] > COVER_WIDTH && D[i][j] > COVER_WIDTH) continue;
      list.push(j);
    }
    return list;
  });
  const covers = (i, endBelow) => {
    let count = 0;
    for (const j of above[i]) if (H[j] >= endBelow && ++count >= COVER_FULL) break;
    return count;
  };
  // How much of the lock's root area shows, 0 to 1.
  const visible = locks.map((l, i) => 1 - covers(i, l.polar + COVER_MARGIN) / COVER_FULL);
  // Whether the lock's end shows, or lies under longer hair from above.
  const endShows = locks.map((l, i) => !bare[i] && covers(i, H[i] + 0.15) < COVER_FULL);
  return { n, L, H, pos, bare, fringeZone, D, near, edge, visible, endShows };
}

// ---- Problem finders. Each returns problems: {kind, severity, where, locks, text} ----

function strays(locks, g) {
  const found = [];
  let weight = 0;
  for (let i = 0; i < g.n; i++) {
    if (g.bare[i] || !g.near[i].length) continue;
    const nb = g.near[i], bareNb = nb.filter(j => g.bare[j]);
    if (bareNb.length < STRAY_SHARE * nb.length) continue;
    const extra = g.L[i] - median(bareNb.map(j => g.L[j]));
    if (extra < STRAY_EXTRA) continue;
    found.push(i);
    weight += clamp(extra / 80);
  }
  if (!found.length) return [];
  const severity = 1 - Math.exp(-STRAY_RATE * weight);
  return [{ kind: 'stray', severity, where: where(locks, found), locks: found,
    text: found.length === 1 ? 'One long lock left behind' : `${found.length} long locks left behind` }];
}

function components(g, keep) {
  const seen = new Array(g.n).fill(false), out = [];
  for (let s = 0; s < g.n; s++) {
    if (seen[s] || !keep(s)) continue;
    const stack = [s], comp = [];
    seen[s] = true;
    while (stack.length) {
      const i = stack.pop();
      comp.push(i);
      for (let j = 0; j < g.n; j++) if (!seen[j] && keep(j) && g.D[i][j] < LINK_RADIUS) { seen[j] = true; stack.push(j); }
    }
    out.push(comp);
  }
  return out;
}

// The hairline ring: the edge locks, in order around her head. A bare patch that
// meets the ring only in a short stretch, with hair on both sides, is a notch.
function edgeContact(locks, g, comp) {
  const ring = [];
  for (let i = 0; i < g.n; i++) if (g.edge[i]) ring.push(i);
  ring.sort((x, y) => ((locks[x].a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - ((locks[y].a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
  const inComp = new Set(comp);
  const runs = [];
  let run = null;
  for (let k = 0; k < ring.length * 2; k++) {
    const i = ring[k % ring.length];
    if (inComp.has(i)) {
      if (!run) run = { start: k, ids: [] };
      run.ids.push(i);
    } else if (run) { if (run.start < ring.length) runs.push(run); run = null; }
    if (k >= ring.length && !run) break;
  }
  if (run && run.ids.length >= ring.length) return { all: true, runs: [] };
  const spans = runs.map(r => {
    const first = locks[r.ids[0]].a, last = locks[r.ids[r.ids.length - 1]].a;
    return { span: Math.abs(wrap(last - first)) + 0.2, ids: r.ids };
  });
  return { all: false, runs: spans };
}

function holes(locks, g, solidHair) {
  const problems = [];
  // Patches: bare locks, and in long hair also locks cut far shorter than the hair round them.
  const isShort = g.L.map((v, i) => g.bare[i] || (v < 60 && solidHair > 0.5 &&
    median(g.near[i].map(j => g.L[j])) > 2.5 * v + 40));
  for (const comp of components(g, i => isShort[i])) {
    const total = comp.length;
    if (total >= g.n * 0.85) continue; // shaved or buzzed all over
    // Hair right next to the patch.
    const rim = new Set();
    const member = new Set(comp);
    for (const i of comp) for (const j of g.near[i]) if (!g.bare[j] && !member.has(j)) rim.add(j);
    if (rim.size < 2) continue;
    const under = comp.filter(i => !locks.some((l, j) => !g.bare[j] && g.D[i][j] < 0.6 && g.H[j] > locks[i].polar + BELOW_HEM)).length;
    if (under >= 0.7 * total) continue;
    const contact = edgeContact(locks, g, comp);
    const shown = comp.reduce((s, i) => s + g.visible[i], 0);
    const hidden = total - shown;
    const top = Math.min(...comp.map(i => locks[i].polar));
    let kind = null, text = '';
    const reachesEdge = contact.all || contact.runs.length > 0;
    if (!reachesEdge) { kind = 'hole'; text = 'A shaved patch with long hair all round it'; }
    else if (!contact.all) {
      const narrow = contact.runs.filter(r => r.span < NOTCH_CONTACT);
      const wide = contact.runs.filter(r => r.span >= NOTCH_CONTACT);
      const front = narrow.some(r => r.ids.some(i => Math.cos(locks[i].a) > 0.7));
      const back = narrow.some(r => r.ids.some(i => Math.cos(locks[i].a) < -0.7));
      // A side shave, a mohawk's sides and an undercut meet the hairline broadly.
      if (!wide.length && narrow.length) {
        if (front && back && top < 0.3) { kind = 'reverse-mohawk'; text = 'A strip shaved down the middle with long hair both sides'; }
        else if (top < 1.0 || total > 4) { kind = 'hole'; text = front ? 'A bald gap at the front hairline with long hair round it' : 'A shaved notch with long hair round it'; }
      }
    }
    if (!kind) continue;
    const amount = (shown + HIDDEN_WEIGHT * hidden) / HOLE_FULL;
    const severity = clamp(total === 1 ? amount * 0.6 : amount);
    const visibleText = shown < total * 0.3 ? ', hidden under her hair until it is pinned up' : '';
    problems.push({ kind, severity, where: where(locks, comp), locks: comp, text: text + visibleText });
  }
  return problems;
}

// A shaved strip from front to back with long hair on both sides. Often found as two
// patches, one meeting the front hairline and one the nape: join them and name it.
function reverseMohawk(locks, g, found) {
  const share = test => { let hit = 0, all = 0; for (let i = 0; i < g.n; i++) { const r = test(i); if (r !== null) { all++; if (r) hit++; } } return all ? hit / all : 0; };
  const x = i => g.pos[i][0];
  const middle = share(i => Math.abs(x(i)) < MIDDLE ? g.bare[i] : null);
  const left = share(i => x(i) > SIDES ? !g.bare[i] : null), right = share(i => x(i) < -SIDES ? !g.bare[i] : null);
  // It runs all the way: shaved where the middle meets the front hairline and the nape.
  const ends = sign => share(i => g.edge[i] && Math.abs(x(i)) < MIDDLE && sign * g.pos[i][2] > 0 ? g.bare[i] : null);
  if (middle < 0.6 || left < 0.6 || right < 0.6 || ends(1) < 0.5 || ends(-1) < 0.5) return found;
  const strip = found.filter(p => p.kind === 'hole' && p.locks.some(i => Math.abs(x(i)) < MIDDLE));
  if (!strip.length) return found;
  const ids = [...new Set(strip.flatMap(p => p.locks))];
  const merged = { kind: 'reverse-mohawk', severity: Math.max(...strip.map(p => p.severity)), where: 'crown', locks: ids,
    text: 'A strip shaved down the middle with long hair on both sides' };
  return [merged, ...found.filter(p => !strip.includes(p))];
}

// Ends out of line with their neighbors: chunks, steps and ragged hems.
function ragged(locks, g) {
  const out = [];
  let excess = 0;
  const devs = new Array(g.n).fill(0);
  for (let i = 0; i < g.n; i++) {
    if (!g.endShows[i] || g.L[i] < 40) continue;
    const nb = g.near[i].filter(j => g.endShows[j] && g.L[j] >= 40 && g.fringeZone[j] === g.fringeZone[i]);
    if (nb.length < 3) continue;
    const dev = g.H[i] - median(nb.map(j => g.H[j]));
    devs[i] = dev;
    const over = Math.abs(dev) - RAGGED_DEV;
    if (over > 0) { out.push(i); excess += over * (0.4 + 0.6 * g.visible[i]); }
  }
  return { ids: out, severity: clamp(excess / RAGGED_FULL), devs };
}

// Uneven hem, from where the hair really ends (`end`, `startEnd`; see HAIRCUT-FORMAT.md).
// Comparing with the starting cut leaves out what was layered or angled to begin with.
function hem(locks, g) {
  if (!locks.every(l => l.end && l.startEnd)) return null;
  const at = b => b * 2 * Math.PI / HEM_STEPS;
  const now = [], start = [], shaved = [], ids = [];
  for (let b = 0; b < HEM_STEPS; b++) {
    let low = null, lowWas = null, lowest = -1, count = 0, short = 0;
    locks.forEach((l, i) => {
      if (l.polar >= 0.6 && Math.abs(wrap(l.a - at(b))) < 0.2) { count++; if (g.bare[i]) short++; }
      if (l.polar < 0.35) return;
      const falls = e => Math.hypot(e[0], e[2]) >= 25 && Math.abs(wrap(Math.atan2(e[0], e[2]) - at(b))) <= HEM_WIDTH;
      if (!g.bare[i] && falls(l.end) && (low === null || l.end[1] > low)) { low = l.end[1]; lowest = i; }
      if (falls(l.startEnd) && (lowWas === null || l.startEnd[1] > lowWas)) lowWas = l.startEnd[1];
    });
    now.push(low); start.push(lowWas); ids.push(lowest); shaved.push(count ? short / count : 0);
  }
  let sum = 0;
  const uneven = new Set();
  for (let b = 0; b < HEM_STEPS; b++) {
    const c = (b + HEM_APART) % HEM_STEPS;
    if (Math.min(Math.abs(wrap(at(b))), Math.abs(wrap(at(c)))) < HEM_FACE || now[b] === null || now[c] === null) continue;
    if (Math.max(shaved[b], shaved[c]) >= HEM_SHAVED) continue;
    const was = start[b] === null || start[c] === null ? 0 : Math.abs(start[b] - start[c]);
    const extra = Math.abs(now[b] - now[c]) - Math.max(HEM_JUMP, was + HEM_JUMP / 2);
    if (extra > 0) { sum += extra; uneven.add(ids[b]).add(ids[c]); }
  }
  return { severity: clamp((sum - HEM_MIN) / HEM_FULL), ids: [...uneven], sum };
}

// In short hair: bare spots in a buzz and tufts sticking out of it.
function patchy(locks, g) {
  const out = [];
  let excess = 0;
  const P = g.L.map(v => Math.log(1 + v / 8));
  for (let i = 0; i < g.n; i++) {
    if (g.L[i] > 60) continue;
    const nb = g.near[i].filter(j => g.L[j] <= 60);
    if (nb.length < 4) continue;
    const dev = P[i] - median(nb.map(j => P[j]));
    const over = Math.abs(dev) - PATCHY_DEV;
    if (over > 0) { out.push(i); excess += over * (0.3 + 0.7 * g.visible[i]); }
  }
  if (!out.length) return [];
  return [{ kind: 'patchy', severity: clamp(excess / PATCHY_FULL), where: where(locks, out), locks: out,
    text: 'Short hair at uneven lengths, with bare spots or tufts' }];
}

// Mirror image: each lock on her left against the one nearest its reflection on her right.
// Returns the share of lopsided pairs, and the step at the back where the two sides meet:
// the average signed difference of pairs close to the middle. A natural cut varies at
// random and averages out; one side cut shorter shows up as a step. An angled bob
// changes gradually, so it is level in the middle.
function asymmetry(locks, g) {
  let pairs = 0, lopsided = 0, signs = 0, stepSum = 0, stepCount = 0;
  const ids = [], stepIds = [];
  for (let i = 0; i < g.n; i++) {
    const [x, y, z] = g.pos[i];
    if (x < 0.03) continue;
    let best = -1, bd = 0.2;
    for (let j = 0; j < g.n; j++) {
      const q = g.pos[j];
      const d = Math.hypot(q[0] + x, q[1] - y, q[2] - z);
      if (d < bd) { bd = d; best = j; }
    }
    if (best < 0 || best === i || g.bare[i] || g.bare[best]) continue; // a shaved side is judged as a shave
    if (!g.endShows[i] || !g.endShows[best] || g.fringeZone[i] || g.fringeZone[best]) continue;
    const dH = g.H[i] - g.H[best];
    if (x < STEP_ZONE && z < -0.2) { stepSum += dH; stepCount++; stepIds.push(i, best); }
    if (x < 0.15) continue;
    pairs++;
    if (Math.abs(dH) > ASYM_DH) { lopsided++; signs += Math.sign(dH); ids.push(i, best); }
  }
  // One side shorter all along: the signs agree. Random chunks disagree.
  const oneSided = lopsided ? Math.abs(signs) / lopsided : 0;
  return { share: pairs ? lopsided / pairs : 0, oneSided, ids, step: stepCount >= 3 ? Math.abs(stepSum / stepCount) : 0, stepIds };
}

function dye(locks, g) {
  const dyed = locks.map(l => !!l.dyed);
  const count = dyed.filter(Boolean).length;
  if (!count) return [];
  const random = [];
  for (let i = 0; i < g.n; i++) {
    if (!dyed[i] || g.bare[i]) continue;
    const same = g.near[i].filter(j => dyed[j] && locks[j].color === locks[i].color);
    if (same.length >= DYE_COHERENT * g.near[i].length) continue;
    // A streak: same color right above or below it, along the line from the crown.
    const streak = locks.some((l, j) => j !== i && dyed[j] && l.color === locks[i].color && g.D[i][j] < 0.5 &&
      Math.abs(wrap(l.a - locks[i].a)) * Math.sin((l.polar + locks[i].polar) / 2) < 0.35 * Math.abs(l.polar - locks[i].polar) + 0.03);
    if (streak) continue;
    random.push(i);
  }
  if (!random.length) return [];
  // A dyed lock shows along its length even where its root is covered.
  const shown = random.reduce((s, i) => s + (0.8 + 0.2 * g.visible[i]), 0);
  const colors = new Set(random.map(i => locks[i].color)).size;
  const severity = DYE_WEIGHT * (1 - Math.exp(-shown * (colors > 1 ? 1.25 : 1) / DYE_SCALE));
  return [{ kind: 'dye', severity, where: where(locks, random), locks: random,
    text: colors > 1 ? 'Dye in random spots, in several colors' : 'Dye in random spots' }];
}

// ---- What it reads as ----

function styleOf(locks, g, removed) {
  const n = g.n, style = [];
  const share = f => locks.filter(f).length / n;
  const bareShare = g.bare.filter(Boolean).length / n;
  const x = i => g.pos[i][0];
  const sideBare = s => { let b = 0, t = 0; for (let i = 0; i < n; i++) if (s * x(i) > 0.35) { t++; if (g.bare[i]) b++; } return t ? b / t : 0; };
  const left = sideBare(1), right = sideBare(-1);
  const top = (() => { let b = 0, t = 0; for (let i = 0; i < n; i++) if (Math.abs(x(i)) < 0.2 && locks[i].polar < 0.9) { t++; if (!g.bare[i]) b++; } return t ? b / t : 0; })();
  if (share(l => l.length <= 3) > 0.9) style.push('bald');
  else if (bareShare > 0.9) style.push('buzzcut');
  else {
    if (left > 0.7 && right > 0.7 && top > 0.7) style.push('mohawk');
    else if ((left > 0.7) !== (right > 0.7)) style.push('side-shave');
    const low = locks.map((l, i) => i).filter(i => locks[i].polar > 1.25);
    const lowBare = low.filter(i => g.L[i] <= 45).length / Math.max(1, low.length);
    if (lowBare > 0.7 && !style.includes('mohawk')) style.push('undercut');
    const hem = median(locks.map((l, i) => i).filter(i => !g.bare[i] && locks[i].polar > 0.9).map(i => g.H[i]));
    const longest = Math.max(...g.L);
    if (longest < 130 && !style.includes('undercut')) style.push('pixie');
    else if (hem > 2.9) style.push('long');
    else if (hem > 2.15) style.push('bob');
    else if (hem > 0) style.push('short');
  }
  if (locks.some(l => l.fringe)) style.push('fringe');
  const dyedShare = share(l => l.dyed);
  if (dyedShare > 0.8) style.push('dyed');
  else if (dyedShare > 0.03) style.push('color');
  return style;
}

// ---- The judge ----

export function judgeHaircut({ client, locks }) {
  const g = prepare(locks);
  const solidHair = g.bare.filter(b => !b).length / g.n;
  const problems = [];
  problems.push(...strays(locks, g));
  problems.push(...reverseMohawk(locks, g, holes(locks, g, solidHair)));
  problems.push(...patchy(locks, g));
  const r = ragged(locks, g), line = hem(locks, g);
  if (line && line.severity > r.severity) { r.severity = line.severity; r.ids = line.ids; }
  const asym = asymmetry(locks, g);
  const step = clamp((asym.step - STEP_MIN) / STEP_FULL);
  const half = asym.share > ASYM_SHARE && asym.oneSided > ONE_SIDED;
  // A step that comes with ragged ends everywhere is part of the raggedness.
  if (step > REPORT_MIN && (half || r.severity <= REPORT_MIN)) {
    problems.push({ kind: half ? 'half-finished' : 'lopsided', severity: half ? Math.max(step, r.severity) : step,
      where: 'back', locks: half ? asym.ids : asym.stepIds,
      text: half ? 'One side cut and the other not, with a step between them' : 'One side shorter than the other, with a step at the back' });
  }
  if (r.severity > REPORT_MIN && !problems.some(p => p.kind === 'half-finished'))
    problems.push({ kind: 'ragged', severity: r.severity, where: where(locks, r.ids), locks: r.ids,
      text: 'Ends landing at different heights, with no line' });
  problems.push(...dye(locks, g));
  const kept = problems.filter(p => p.severity >= REPORT_MIN)
    .map(p => ({ ...p, severity: Math.round(p.severity * 100) / 100 }))
    .sort((a, b) => b.severity - a.severity);
  const worst = kept[0]?.severity ?? 0;
  const others = kept.slice(1).reduce((s, p) => s + p.severity, 0);
  const execution = Math.round(clamp(1 - worst - OTHERS_SHARE * others) * 100) / 100;
  const verdict = execution < BOTCHED_BELOW ? 'botched' : execution <= CLEAN_ABOVE ? 'soso' : 'clean';
  let full = 0, cut = 0;
  for (const l of locks) { const f = Math.max(l.fullLength ?? l.length, l.length); full += f; cut += f - l.length; }
  const removed = Math.round((full ? cut / full : 0) * 100) / 100;
  return { execution, verdict, problems: verdict === 'clean' ? kept.filter(p => p.severity > 0.3) : kept,
    style: styleOf(locks, g, removed), removed };
}

// ---- Taste ----

const BOLD_STYLES = ['side-shave', 'mohawk', 'undercut', 'buzzcut', 'bald', 'pixie'];

const NOT_A_STYLE = ['hole', 'reverse-mohawk', 'patchy', 'stray', 'half-finished', 'ragged'];

export function tasteFor(mood, judgement, { client, locks }) {
  const { execution, verdict, style, removed } = judgement;
  const n = locks.length || 1;
  const bareShare = locks.filter(l => l.length <= BARE).length / n;
  const dyedShare = locks.filter(l => l.dyed).length / n;
  // Colored hair that was cut off: what a color lover mourns.
  let dyedFull = 0, dyedCut = 0;
  for (const l of locks) if (l.dyed || l.roots) { const f = Math.max(l.fullLength ?? l.length, l.length); dyedFull += f; dyedCut += f - l.length; }
  const dyedLost = dyedFull ? dyedCut / dyedFull : 0;
  const bold = clamp(removed * 1.2 + (style.some(s => BOLD_STYLES.includes(s)) ? 0.45 : 0) + dyedShare * 0.4);
  const shaved = style.includes('bald') || style.includes('buzzcut');
  let h, why;
  switch (mood) {
    case 'hana': h = 0.55 + 0.4 * bold; why = bold > 0.4 ? 'She giggles at such a bold change' : 'She finds it interesting'; break;
    case 'sara': h = 0.92 - 1.1 * removed - 0.55 * (bold > 0.45 ? 1 : 0) - 0.3 * dyedShare; why = h > 0.6 ? 'A small, tidy change' : 'Far more came off than she wanted'; break;
    case 'jols': h = 0.25 + 0.8 * bold; why = bold > 0.45 ? 'Bold and edgy, just what she wanted' : 'Too safe for her'; break;
    case 'sona': h = 0.5 + 0.45 * dyedShare - 0.9 * dyedLost - 0.25 * removed; why = dyedLost > 0.2 ? 'Her colored hair is gone' : dyedShare > 0.1 ? 'She loves the color' : 'Nice, but she misses some color'; break;
    case 'warm': h = 0.62 + 0.33 * bold; why = bold > 0.4 ? 'She dreaded such a change, but it can win her over' : 'Nothing here to be afraid of'; break;
    case 'regret': h = 0.88 - 1.6 * removed - 0.9 * bareShare - 0.3 * (bold > 0.45 ? 1 : 0); why = h > 0.6 ? 'Only a trim, she is relieved' : bareShare > 0.1 ? 'She never wanted the clippers near her' : 'She only wanted a trim'; break;
    case 'blush': h = 0.25 + 0.75 * removed + 0.45 * bareShare + (shaved ? 0.2 : 0); why = h > 0.6 ? 'So much came off, and she is secretly thrilled' : 'She hoped for more to come off'; break;
    default: h = 0.5; why = 'She has no strong feelings';
  }
  // A hole, tufts or a shaved middle isn't a style anyone asks for, however bold.
  const wreck = Math.max(0, ...judgement.problems.filter(p => NOT_A_STYLE.includes(p.kind)).map(p => p.severity));
  const most = 1 - 0.85 * clamp((wreck - 0.3) / 0.4);
  if (h > most) { h = most; why = mood === 'jols' || mood === 'blush' ? 'She likes bold, but this isn’t a style' : 'This isn’t a style she’d ask for'; }
  const likes = clamp(h), likesReason = why;
  // Nobody likes a botched cut. A complete buzz or shave is never called botched.
  if (execution < CLEAN_ABOVE) {
    h *= 0.25 + 0.75 * clamp((execution - BOTCHED_BELOW) / (CLEAN_ABOVE - BOTCHED_BELOW));
    why = verdict === 'botched' ? 'It looks botched, and she can tell' : why + ', but it looks a bit off';
  }
  const round = v => Math.round(clamp(v) * 100) / 100;
  return { likes: round(likes), likesReason, happiness: round(h), reason: why };
}

// For tests and tuning.
export const _internals = { prepare, asymmetry, ragged, hem };
