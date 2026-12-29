import type { SolverInput, SolverLesson } from "./solver";
import {
  DAYS,
  HOMEROOM,
  className,
  isLabSubject,
  classHours,
  plural,
  teacherHours,
  type AppData,
  type Entry,
  type Timetable,
} from "./types";

export interface Issue {
  level: "error" | "warning";
  text: string;
  to: "/" | "/clase" | "/profesori" | "/constrangeri";
  teacherId?: string;
}

interface LessonInfo {
  classId: string;
  /** Un element, sau două când clasa este împărțită pe grupe. */
  parts: { teacherId: string; subject: string; usesLab: boolean }[];
}

const groupKey = (l: LessonInfo) => `${l.classId}|${l.parts[0]?.subject}`;

export function sortClasses<T extends { grade: number; letter: string }>(classes: T[]) {
  return [...classes].sort((a, b) => a.grade - b.grade || a.letter.localeCompare(b.letter, "ro"));
}

export function sortTeachers<T extends { name: string }>(teachers: T[]) {
  return [...teachers].sort((a, b) => a.name.localeCompare(b.name, "ro"));
}

const activeBlocks = (blocked: string[], slots: number) =>
  blocked.filter((b) => Number(b.split("-")[1]) < slots);

/** Amprentă a datelor, ca să știm dacă orarul generat mai este actual. */
export function inputKey(data: AppData) {
  const { labs, slots } = data.settings;
  const text = JSON.stringify([labs, slots, data.classes, data.teachers]);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  return `${text.length}-${hash}`;
}

export function findIssues(data: AppData): Issue[] {
  const { settings, classes, teachers } = data;
  const issues: Issue[] = [];
  const weekSlots = DAYS.length * settings.slots;

  if (!classes.length)
    issues.push({ level: "error", text: "Nu ai adăugat nicio clasă.", to: "/clase" });
  if (!teachers.length)
    issues.push({ level: "error", text: "Nu ai adăugat niciun profesor.", to: "/profesori" });

  for (const t of teachers) {
    const name = t.name.trim() || "Profesor fără nume";
    const hours = teacherHours(teachers, t);
    const free = weekSlots - activeBlocks(t.blocked, settings.slots).length;
    if (!t.name.trim())
      issues.push({
        level: "warning",
        text: "Un profesor nu are nume.",
        to: "/profesori",
        teacherId: t.id,
      });
    if (hours > free)
      issues.push({
        level: "error",
        text: `${name} are ${plural(hours, "oră", "ore")}, dar poate veni doar în ${plural(free, "interval", "intervale")}.`,
        to: "/constrangeri",
        teacherId: t.id,
      });
    if (hours === 0)
      issues.push({
        level: "warning",
        text: `${name} nu are nicio oră repartizată.`,
        to: "/profesori",
        teacherId: t.id,
      });
  }

  const totalsByClass = classes.map((c) => ({ c, hours: classHours(teachers, c.id) }));
  const fullest = Math.max(0, ...totalsByClass.map((x) => x.hours));
  for (const { c, hours } of totalsByClass) {
    const name = className(c);
    if (hours > weekSlots)
      issues.push({
        level: "error",
        text: `Clasa ${name} are ${plural(hours, "oră", "ore")}, dar în săptămână încap ${weekSlots}.`,
        to: "/clase",
      });
    else if (hours === 0)
      issues.push({ level: "warning", text: `Clasa ${name} nu are nicio oră.`, to: "/profesori" });
    else if (hours < 20 && fullest >= 20)
      issues.push({
        level: "warning",
        text: `Clasa ${name} are doar ${plural(hours, "oră", "ore")} pe săptămână.`,
        to: "/profesori",
      });
    if (hours > 0 && !teachers.some((t) => t.homeroomClassId === c.id))
      issues.push({ level: "warning", text: `Clasa ${name} nu are diriginte.`, to: "/profesori" });
  }

  const labHours = buildProblem(data).input.lessons.reduce((sum, l) => sum + l.labs, 0);
  if (labHours > settings.labs * weekSlots)
    issues.push({
      level: "error",
      text: `Sunt ${plural(labHours, "oră", "ore")} de laborator, dar în ${plural(settings.labs, "laborator", "laboratoare")} încap ${settings.labs * weekSlots}.`,
      to: "/",
    });

  return issues.sort((a, b) => (a.level === b.level ? 0 : a.level === "error" ? -1 : 1));
}

export function buildProblem(data: AppData): { input: SolverInput; info: LessonInfo[] } {
  const { settings, classes, teachers } = data;
  const classIndex = new Map(classes.map((c, i) => [c.id, i]));
  const groups = new Map<string, { id: number; hours: number }>();
  const info: LessonInfo[] = [];

  const add = (lesson: LessonInfo) => {
    const key = groupKey(lesson);
    const group = groups.get(key) ?? { id: groups.size, hours: 0 };
    group.hours++;
    groups.set(key, group);
    info.push(lesson);
  };

  for (const t of teachers) {
    if (t.homeroomClassId && classIndex.has(t.homeroomClassId))
      add({
        classId: t.homeroomClassId,
        parts: [{ teacherId: t.id, subject: HOMEROOM, usesLab: false }],
      });
    for (const a of t.assignments) {
      if (!classIndex.has(a.classId)) continue;
      for (let i = 0; i < a.hours; i++) {
        const usesLab = i < a.labHours;
        const parts = [{ teacherId: t.id, subject: a.subject, usesLab }];
        if (a.partner && a.partner.teacherId !== t.id)
          parts.push({ ...a.partner, usesLab: usesLab && isLabSubject(a.partner.subject) });
        add({ classId: a.classId, parts });
      }
    }
  }

  const teacherIndex = new Map(teachers.map((t, i) => [t.id, i]));
  const lessons: SolverLesson[] = info.map((l) => {
    const group = groups.get(groupKey(l)) ?? { id: 0, hours: 1 };
    return {
      classIdx: classIndex.get(l.classId) ?? 0,
      teachers: l.parts.map((p) => teacherIndex.get(p.teacherId) ?? 0),
      labs: l.parts.filter((p) => p.usesLab).length,
      group: group.id,
      maxPerDay: Math.ceil(group.hours / DAYS.length),
    };
  });

  return {
    info,
    input: {
      classCount: classes.length,
      teacherCount: teachers.length,
      slots: settings.slots,
      labs: settings.labs,
      lessons,
      blocked: teachers.map((t) =>
        activeBlocks(t.blocked, settings.slots).map((b) => {
          const [d = 0, s = 0] = b.split("-").map(Number);
          return d * settings.slots + s;
        }),
      ),
    },
  };
}

export function buildTimetable(data: AppData, info: LessonInfo[], placement: number[]): Timetable {
  const { settings } = data;
  const blocked = new Map(data.teachers.map((t) => [t.id, new Set(t.blocked)]));
  const entries: Entry[] = info
    .flatMap((l, i) => {
      const p = placement[i] ?? 0;
      return l.parts.map((part) => ({
        ...part,
        classId: l.classId,
        day: Math.floor(p / settings.slots),
        slot: p % settings.slots,
        lab: null,
        problem: null,
      }));
    })
    .sort((a, b) => a.day - b.day || a.slot - b.slot);

  // Împărțim laboratoarele; pe cât se poate, profesorul rămâne în același laborator.
  const labTaken = new Set<string>();
  const usualLab = new Map<string, number>();
  const teacherAt = new Map<string, Entry>();
  for (const e of entries) {
    const when = `${e.day}-${e.slot}`;
    const problems: string[] = [];

    if (e.usesLab) {
      const usual = usualLab.get(e.teacherId);
      const all = Array.from({ length: settings.labs }, (_, i) => i + 1);
      const order = usual ? [usual, ...all] : all;
      e.lab = order.find((n) => !labTaken.has(`${when}-${n}`)) ?? null;
      if (e.lab) {
        labTaken.add(`${when}-${e.lab}`);
        usualLab.set(e.teacherId, e.lab);
      } else problems.push("niciun laborator liber");
    }

    if (blocked.get(e.teacherId)?.has(when)) problems.push("profesorul nu este disponibil");

    const key = `${e.teacherId}-${when}`;
    const other = teacherAt.get(key);
    if (other) {
      problems.push("profesorul are două clase în aceeași oră");
      other.problem ??= "profesorul are două clase în aceeași oră";
    } else teacherAt.set(key, e);

    if (problems.length) e.problem = [e.problem, ...problems].filter(Boolean).join(", ");
  }

  return {
    createdAt: new Date().toISOString(),
    inputKey: inputKey(data),
    settings,
    classes: sortClasses(data.classes).map((c) => ({
      id: c.id,
      name: className(c),
      profile: c.profile,
    })),
    teachers: sortTeachers(data.teachers).map((t) => ({
      id: t.id,
      name: t.name.trim() || "Fără nume",
    })),
    entries,
  };
}

/** Numele școlii, anul și programul orelor se pot schimba fără să refaci orarul. */
export function withCurrentSettings({ timetable, settings }: AppData): Timetable | null {
  if (!timetable) return null;
  const { slots, labs } = timetable.settings;
  return { ...timetable, settings: { ...settings, slots, labs } };
}

/** Prescurtări ca în orarele tipărite: Rom(CC). La inițiale identice folosim numele. */
export function teacherCodes(t: Timetable) {
  const initials = (name: string) =>
    name
      .split(/[\s-]+/)
      .map((w) => w[0]?.toLocaleUpperCase("ro") ?? "")
      .join("");
  const subjects = new Map<string, Set<string>>();
  for (const e of t.entries) {
    const own = subjects.get(e.teacherId) ?? new Set<string>();
    if (e.subject !== HOMEROOM) own.add(e.subject);
    subjects.set(e.teacherId, own);
  }
  const shares = (a: string, b: string) =>
    [...(subjects.get(a) ?? [])].some((s) => subjects.get(b)?.has(s));
  return new Map(
    t.teachers.map((x) => {
      const clash = t.teachers.some(
        (y) => y.id !== x.id && initials(y.name) === initials(x.name) && shares(x.id, y.id),
      );
      return [x.id, clash ? (x.name.split(" ")[0] ?? x.name) : initials(x.name)] as const;
    }),
  );
}

export function timetableStats(t: Timetable) {
  let teacherDays = 0;
  let singleHourDays = 0;
  let teacherGaps = 0;
  let studentGaps = 0;
  const daySlots = (match: (e: Entry) => boolean) =>
    DAYS.map((_, d) => [
      ...new Set(t.entries.filter((e) => e.day === d && match(e)).map((e) => e.slot)),
    ]).filter((s) => s.length > 0);
  const gaps = (s: number[]) => Math.max(...s) - Math.min(...s) + 1 - s.length;

  for (const teacher of t.teachers) {
    const days = daySlots((e) => e.teacherId === teacher.id);
    teacherDays += days.length;
    for (const s of days) {
      if (s.length === 1) singleHourDays++;
      teacherGaps += gaps(s);
    }
  }
  for (const c of t.classes)
    for (const s of daySlots((e) => e.classId === c.id)) studentGaps += gaps(s);

  const active = new Set(t.entries.map((e) => e.teacherId)).size;
  return {
    averageDays: active ? teacherDays / active : 0,
    singleHourDays,
    teacherGaps,
    studentGaps,
    problems: t.entries.filter((e) => e.problem),
  };
}
