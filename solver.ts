/**
 * Generatorul de orar.
 *
 * Fiecare clasă are o grilă zi × oră. Pornim de la un orar plin și schimbăm
 * repetat lecții între ele, păstrând schimbările bune (călire simulată).
 * O schimbare care ar lăsa o fereastră elevilor este refuzată din start.
 *
 * Reguli obligatorii (HARD): un profesor nu e în două locuri, nu are ore când
 * nu poate veni, iar laboratoarele nu se suprapun.
 * Preferințe: puține zile la școală, fără zile cu o singură oră, puține
 * ferestre pentru profesori, materiile răspândite în săptămână.
 */
export interface SolverLesson {
  classIdx: number;
  /** Un profesor sau doi, când clasa este împărțită pe grupe. */
  teachers: number[];
  /** De câte laboratoare are nevoie lecția. */
  labs: number;
  /** Aceeași valoare pentru aceeași materie la aceeași clasă. */
  group: number;
  /** De câte ori poate apărea materia într-o zi. */
  maxPerDay: number;
}

export interface SolverInput {
  classCount: number;
  teacherCount: number;
  slots: number;
  labs: number;
  lessons: SolverLesson[];
  /** blocked[profesor] = lista de intervale (zi * slots + oră). */
  blocked: number[][];
}

export interface SolverResult {
  /** Intervalul (zi * slots + oră) al fiecărei lecții. */
  placement: number[];
  /** Câte reguli obligatorii au rămas încălcate. */
  hard: number;
  soft: number;
}

const DAY_COUNT = 5;
const HARD = 50;
const WEIGHT = {
  teacherDay: 6,
  singleHourDay: 14,
  gap: 2,
  longDay: 5,
  subjectRepeat: 5,
  subjectSplit: 4,
  unevenDay: 3,
};

function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function solve(
  input: SolverInput,
  options: {
    seconds: number;
    seed?: number;
    onProgress?: (progress: number, hard: number) => void;
  },
): SolverResult {
  const { classCount, teacherCount, slots, labs, lessons } = input;
  const periods = DAY_COUNT * slots;
  const rand = random(options.seed ?? 1);
  const pick = (n: number) => Math.floor(rand() * n);

  const grid = new Int32Array(classCount * periods).fill(-1);
  const occupied = new Uint8Array(teacherCount * periods);
  const blocked = new Uint8Array(teacherCount * periods);
  const labUse = new Int32Array(periods);
  const hoursOfClass = new Int32Array(classCount);
  const hoursOfTeacher = new Int32Array(teacherCount);

  input.blocked.forEach((list, t) => list.forEach((p) => (blocked[t * periods + p] = 1)));

  // Punctul de plecare: lecțiile fiecărei clase, amestecate și împărțite egal pe zile.
  for (let c = 0; c < classCount; c++) {
    const own = lessons.flatMap((l, i) => (l.classIdx === c ? [i] : []));
    for (let i = own.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [own[i], own[j]] = [own[j]!, own[i]!];
    }
    if (own.length > periods)
      throw new Error("O clasă are mai multe ore decât încap în săptămână.");
    hoursOfClass[c] = own.length;
    own.forEach((lesson, i) => {
      const day = i % DAY_COUNT;
      const p = day * slots + Math.floor(i / DAY_COUNT);
      grid[c * periods + p] = lesson;
      const l = lessons[lesson]!;
      for (const t of l.teachers) {
        occupied[t * periods + p]!++;
        hoursOfTeacher[t]!++;
      }
      labUse[p]! += l.labs;
    });
  }

  const teacherHard = (t: number) => {
    let hard = 0;
    for (let i = t * periods, end = i + periods; i < end; i++) {
      const n = occupied[i]!;
      if (n > 1) hard += n - 1;
      if (n > 0 && blocked[i]) hard += 1;
    }
    return hard;
  };

  const teacherCost = (t: number) => {
    let cost = teacherHard(t) * HARD;
    for (let d = 0; d < DAY_COUNT; d++) {
      let first = -1;
      let last = -1;
      let busy = 0;
      for (let s = 0; s < slots; s++) {
        if (occupied[t * periods + d * slots + s]) {
          if (first < 0) first = s;
          last = s;
          busy++;
        }
      }
      if (!busy) continue;
      cost += WEIGHT.teacherDay + (last - first + 1 - busy) * WEIGHT.gap;
      if (busy === 1 && hoursOfTeacher[t]! > 1) cost += WEIGHT.singleHourDay;
      if (busy > 6) cost += WEIGHT.longDay;
    }
    return cost;
  };

  const classDayCost = (c: number, d: number) => {
    const base = c * periods + d * slots;
    let cost = 0;
    let length = 0;
    for (let s = 0; s < slots; s++) {
      const a = grid[base + s]!;
      if (a < 0) continue;
      length++;
      const lesson = lessons[a]!;
      let before = 0;
      let lastSeen = -1;
      for (let q = 0; q < s; q++) {
        const b = grid[base + q]!;
        if (b >= 0 && lessons[b]!.group === lesson.group) {
          before++;
          lastSeen = q;
        }
      }
      if (before >= lesson.maxPerDay) cost += WEIGHT.subjectRepeat;
      if (before >= 2) cost += WEIGHT.subjectRepeat * 4;
      if (before > 0 && lastSeen !== s - 1) cost += WEIGHT.subjectSplit;
    }
    const average = hoursOfClass[c]! / DAY_COUNT;
    cost += Math.max(0, length - Math.ceil(average)) * WEIGHT.unevenDay;
    cost += Math.max(0, Math.floor(average) - length) * WEIGHT.unevenDay;
    return cost;
  };

  const labCost = (p: number) => Math.max(0, labUse[p]! - labs) * HARD;

  /** Ziua clasei începe la prima oră și nu are goluri. */
  const dayIsCompact = (c: number, d: number) => {
    const base = c * periods + d * slots;
    let first = -1;
    let last = -1;
    let count = 0;
    for (let s = 0; s < slots; s++) {
      if (grid[base + s]! >= 0) {
        if (first < 0) first = s;
        last = s;
        count++;
      }
    }
    if (count === 0) return hoursOfClass[c]! < DAY_COUNT;
    return last - first + 1 === count && first === 0;
  };

  const move = (l: SolverLesson, from: number, to: number) => {
    for (const t of l.teachers) {
      occupied[t * periods + from]!--;
      occupied[t * periods + to]!++;
    }
    labUse[from]! -= l.labs;
    labUse[to]! += l.labs;
  };

  const swap = (c: number, p1: number, p2: number) => {
    const i1 = c * periods + p1;
    const i2 = c * periods + p2;
    const a = grid[i1]!;
    const b = grid[i2]!;
    grid[i1] = b;
    grid[i2] = a;
    if (a >= 0) move(lessons[a]!, p1, p2);
    if (b >= 0) move(lessons[b]!, p2, p1);
  };

  const chain: number[] = [];
  const inChain = new Uint8Array(classCount);
  const touched: number[] = [];
  const isTouched = new Uint8Array(teacherCount);

  const NOBODY: number[] = [];
  const teachersOf = (lesson: number) => (lesson < 0 ? NOBODY : lessons[lesson]!.teachers);

  /** Adaugă la schimbare și clasele la care profesorul mutat are deja oră. */
  const extendChain = (p1: number, p2: number) => {
    for (let i = 0; i < chain.length; i++) {
      const c = chain[i]!;
      const a = grid[c * periods + p1]!;
      const b = grid[c * periods + p2]!;
      const ta = teachersOf(a);
      const tb = teachersOf(b);
      const checkA = ta.some((t) => !tb.includes(t) && occupied[t * periods + p2]! > 0);
      const checkB = tb.some((t) => !ta.includes(t) && occupied[t * periods + p1]! > 0);
      if (!checkA && !checkB) continue;
      for (let o = 0; o < classCount; o++) {
        if (inChain[o]) continue;
        const x = grid[o * periods + p2]!;
        const y = grid[o * periods + p1]!;
        if (
          (checkA && teachersOf(x).some((t) => ta.includes(t))) ||
          (checkB && teachersOf(y).some((t) => tb.includes(t)))
        ) {
          inChain[o] = 1;
          chain.push(o);
        }
      }
    }
  };

  const localCost = (p1: number, p2: number, d1: number, d2: number) => {
    let cost = labCost(p1) + labCost(p2);
    for (const t of touched) cost += teacherCost(t);
    for (const c of chain) {
      cost += classDayCost(c, d1);
      if (d2 !== d1) cost += classDayCost(c, d2);
    }
    return cost;
  };

  const countHard = () => {
    let hard = 0;
    for (let t = 0; t < teacherCount; t++) hard += teacherHard(t);
    for (let p = 0; p < periods; p++) hard += labCost(p) / HARD;
    return hard;
  };

  let total = 0;
  for (let t = 0; t < teacherCount; t++) total += teacherCost(t);
  for (let p = 0; p < periods; p++) total += labCost(p);
  for (let c = 0; c < classCount; c++)
    for (let d = 0; d < DAY_COUNT; d++) total += classDayCost(c, d);

  let best = total;
  let bestGrid = grid.slice();

  const started = performance.now();
  const budget = options.seconds * 1000;
  const T_START = 25;
  const T_END = 0.4;
  let temperature = T_START;
  let lastReport = 0;

  for (let step = 0; ; step++) {
    if ((step & 255) === 0) {
      const elapsed = performance.now() - started;
      if (elapsed >= budget) break;
      temperature = T_START * Math.pow(T_END / T_START, elapsed / budget);
      if (elapsed - lastReport > 200) {
        lastReport = elapsed;
        options.onProgress?.(elapsed / budget, countHard());
      }
    }

    const c = pick(classCount);
    const p1 = pick(periods);
    const p2 = pick(periods);
    const a = grid[c * periods + p1]!;
    const b = grid[c * periods + p2]!;
    if (p1 === p2 || a === b) continue;

    chain.length = 0;
    chain.push(c);
    inChain[c] = 1;
    if (rand() < 0.5) extendChain(p1, p2);
    for (const x of chain) inChain[x] = 0;

    touched.length = 0;
    for (const x of chain) {
      for (const p of [p1, p2]) {
        for (const t of teachersOf(grid[x * periods + p]!)) {
          if (isTouched[t]) continue;
          isTouched[t] = 1;
          touched.push(t);
        }
      }
    }
    for (const t of touched) isTouched[t] = 0;

    const d1 = Math.floor(p1 / slots);
    const d2 = Math.floor(p2 / slots);
    const before = localCost(p1, p2, d1, d2);
    for (const x of chain) swap(x, p1, p2);

    let accepted = true;
    for (const x of chain) {
      const oneEmpty = grid[x * periods + p1]! < 0 || grid[x * periods + p2]! < 0;
      if (oneEmpty && !(dayIsCompact(x, d1) && dayIsCompact(x, d2))) {
        accepted = false;
        break;
      }
    }
    if (accepted) {
      const delta = localCost(p1, p2, d1, d2) - before;
      if (delta <= 0 || rand() < Math.exp(-delta / temperature)) {
        total += delta;
        if (total < best) {
          best = total;
          bestGrid = grid.slice();
        }
      } else {
        accepted = false;
      }
    }
    if (!accepted) for (const x of chain) swap(x, p1, p2);
  }

  // Revenim la cel mai bun orar găsit și îl măsurăm din nou.
  grid.set(bestGrid);
  occupied.fill(0);
  labUse.fill(0);
  const placement = new Array<number>(lessons.length).fill(-1);
  for (let c = 0; c < classCount; c++) {
    for (let p = 0; p < periods; p++) {
      const lesson = grid[c * periods + p]!;
      if (lesson < 0) continue;
      placement[lesson] = p;
      const l = lessons[lesson]!;
      for (const t of l.teachers) occupied[t * periods + p]!++;
      labUse[p]! += l.labs;
    }
  }
  const hard = countHard();
  return { placement, hard, soft: best - hard * HARD };
}
