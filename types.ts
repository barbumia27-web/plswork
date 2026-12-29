import { z } from "zod";

export const DAYS = ["Luni", "Marți", "Miercuri", "Joi", "Vineri"] as const;
export const GRADES = [5, 6, 7, 8, 9, 10, 11, 12] as const;
export const HOMEROOM = "Dirigenție";

export const PROFILES = [
  "Gimnaziu",
  "Gimnaziu – intensiv germană",
  "Matematică-informatică",
  "Mate-info, intensiv informatică",
  "Mate-info, intensiv germană",
  "Științe ale naturii",
  "Filologie",
  "Filologie, intensiv germană",
  "Științe sociale",
  "Economic",
  "Tehnic",
  "Alt profil",
];

export const SUBJECTS = [
  "Limba română",
  "Matematică",
  "Informatică",
  "Limba engleză",
  "Limba germană",
  "Fizică",
  "Chimie",
  "Biologie",
  "Istorie",
  "Geografie",
  "Limba franceză",
  "TIC",
  "Educație fizică",
  "Educație plastică",
  "Educație muzicală",
  "Educație tehnologică",
  "Educație socială",
  "Religie",
  "Logică",
  "Psihologie",
  "Economie",
  "Filosofie",
  "Latină",
];

export const settingsSchema = z.object({
  schoolName: z.string(),
  year: z.string(),
  labs: z.number().int().min(0).max(20),
  /** Numărul maxim de ore pe zi. */
  slots: z.number().int().min(4).max(8),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  lessonMinutes: z.number().int().min(20).max(120),
  breakMinutes: z.number().int().min(0).max(60),
  /** Pauza mare vine după această oră; 0 înseamnă fără pauză mare. */
  longBreakAfter: z.number().int().min(0).max(8),
  longBreakMinutes: z.number().int().min(0).max(60),
});

export const classSchema = z.object({
  id: z.string(),
  grade: z.number().int().min(5).max(12),
  letter: z.string(),
  profile: z.string(),
});

export const assignmentSchema = z.object({
  id: z.string(),
  classId: z.string(),
  subject: z.string(),
  hours: z.number().int().min(1).max(20),
  /** Câte dintre ore se țin în laboratorul de informatică. */
  labHours: z.number().int().min(0).max(20),
  /** Clasă împărțită pe grupe: al doilea profesor predă în aceeași oră. */
  partner: z.object({ teacherId: z.string(), subject: z.string() }).nullable(),
});

export const teacherSchema = z.object({
  id: z.string(),
  name: z.string(),
  homeroomClassId: z.string().nullable(),
  assignments: z.array(assignmentSchema),
  /** Intervale în care profesorul NU poate veni, în forma "zi-oră" (de la 0). */
  blocked: z.array(z.string()),
});

export const entrySchema = z.object({
  classId: z.string(),
  teacherId: z.string(),
  subject: z.string(),
  day: z.number(),
  slot: z.number(),
  usesLab: z.boolean(),
  /** Numărul laboratorului (de la 1); null dacă nu e nevoie sau nu e niciunul liber. */
  lab: z.number().nullable(),
  problem: z.string().nullable(),
});

export const timetableSchema = z.object({
  createdAt: z.string(),
  inputKey: z.string(),
  settings: settingsSchema,
  classes: z.array(z.object({ id: z.string(), name: z.string(), profile: z.string() })),
  teachers: z.array(z.object({ id: z.string(), name: z.string() })),
  entries: z.array(entrySchema),
});

export const appDataSchema = z.object({
  settings: settingsSchema,
  classes: z.array(classSchema),
  teachers: z.array(teacherSchema),
  timetable: timetableSchema.nullable(),
});

export type Settings = z.infer<typeof settingsSchema>;
export type SchoolClass = z.infer<typeof classSchema>;
export type Assignment = z.infer<typeof assignmentSchema>;
export type Teacher = z.infer<typeof teacherSchema>;
export type Entry = z.infer<typeof entrySchema>;
export type Timetable = z.infer<typeof timetableSchema>;
export type AppData = z.infer<typeof appDataSchema>;

export const EMPTY_DATA: AppData = {
  settings: {
    schoolName: "",
    year: "",
    labs: 1,
    slots: 7,
    startTime: "08:00",
    lessonMinutes: 50,
    breakMinutes: 10,
    longBreakAfter: 3,
    longBreakMinutes: 20,
  },
  classes: [],
  teachers: [],
  timetable: null,
};

export const className = (c: { grade: number; letter: string }) => `${c.grade}${c.letter}`;

export const isLabSubject = (subject: string) => /informatic|^tic$/i.test(subject.trim());

/** Orele în care profesorul e al doilea, la o clasă împărțită pe grupe. */
export const partnerHours = (teachers: Teacher[], teacherId: string) =>
  teachers.flatMap((main) =>
    main.assignments
      .filter((a) => a.partner?.teacherId === teacherId)
      .map((assignment) => ({ main, assignment })),
  );

export const teacherHours = (teachers: Teacher[], t: Teacher) =>
  t.assignments.reduce((sum, a) => sum + a.hours, 0) +
  partnerHours(teachers, t.id).reduce((sum, p) => sum + p.assignment.hours, 0) +
  (t.homeroomClassId ? 1 : 0);

export function classHours(teachers: Teacher[], classId: string) {
  let sum = 0;
  for (const t of teachers) {
    if (t.homeroomClassId === classId) sum += 1;
    for (const a of t.assignments) if (a.classId === classId) sum += a.hours;
  }
  return sum;
}

export function slotLabel(s: Settings, slot: number) {
  const [h = 8, m = 0] = s.startTime.split(":").map(Number);
  const extra =
    s.longBreakAfter > 0 && slot >= s.longBreakAfter ? s.longBreakMinutes - s.breakMinutes : 0;
  const start = h * 60 + m + slot * (s.lessonMinutes + s.breakMinutes) + extra;
  const fmt = (x: number) => `${Math.floor(x / 60) % 24}:${String(x % 60).padStart(2, "0")}`;
  return `${fmt(start)}–${fmt(start + s.lessonMinutes)}`;
}

const SHORT: Record<string, string> = {
  "Limba română": "Rom",
  Matematică: "Mate",
  Informatică: "Info",
  "Limba engleză": "Engl",
  "Limba germană": "Germ",
  "Limba franceză": "Franc",
  Fizică: "Fiz",
  Chimie: "Chim",
  Biologie: "Bio",
  Istorie: "Ist",
  Geografie: "Geogr",
  "Educație fizică": "Ed.fiz",
  "Educație plastică": "Plast",
  "Educație muzicală": "Muz",
  "Educație tehnologică": "Ed.tehn",
  "Educație socială": "Socio",
  Religie: "Rel",
  Psihologie: "Psiho",
  Economie: "Econ",
  Filosofie: "Filo",
  [HOMEROOM]: "Dirig",
};

export const shortSubject = (subject: string) =>
  SHORT[subject] ?? (subject.length > 7 ? subject.slice(0, 6) : subject);

const ROMAN = ["V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const romanGrade = (grade: number) => ROMAN[grade - 5] ?? String(grade);

/** „1 oră”, „5 ore”, „20 de ore” */
export function plural(n: number, one: string, many: string) {
  if (n === 1) return `1 ${one}`;
  const r = n % 100;
  return n === 0 || (r > 0 && r < 20) ? `${n} ${many}` : `${n} de ${many}`;
}
