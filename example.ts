import { EMPTY_DATA, isLabSubject, type AppData, type SchoolClass, type Teacher } from "./types";

// Un liceu inventat, ca să poți încerca aplicația fără să introduci datele tale.
type Plan = Record<string, number>;

const GYMNASIUM: Plan = {
  "Limba română": 4,
  Matematică: 4,
  "Limba engleză": 2,
  "Limba germană": 2,
  Istorie: 2,
  Geografie: 1,
  Biologie: 2,
  Fizică: 2,
  Chimie: 1,
  Informatică: 1,
  "Educație fizică": 2,
  "Educație plastică": 1,
  "Educație muzicală": 1,
  Religie: 1,
};

const HIGH_SCHOOL: Plan = {
  "Limba română": 4,
  Matematică: 5,
  Informatică: 4,
  "Limba engleză": 2,
  "Limba germană": 2,
  Fizică: 3,
  Chimie: 2,
  Biologie: 1,
  Istorie: 1,
  Geografie: 1,
  "Educație fizică": 1,
  Religie: 1,
  Logică: 1,
};

const NAMES = [
  "Popescu Ana",
  "Ionescu Mihai",
  "Dumitrescu Ioana",
  "Stan Radu",
  "Marin Elena",
  "Georgescu Andrei",
  "Tudor Cristina",
  "Munteanu Vlad",
  "Ștefan Raluca",
  "Țurcanu Daniel",
  "Barbu Simona",
  "Neagu Sorin",
  "Lazăr Monica",
  "Călin Victor",
  "Rusu Adriana",
  "Moldovan Paul",
  "Diaconu Irina",
  "Enache Lucian",
  "Sârbu Carmen",
  "Voicu Bogdan",
  "Preda Laura",
  "Manea George",
  "Oprea Silvia",
  "Bucur Dan",
  "Albu Teodora",
  "Pavel Horia",
];

export function exampleData(): AppData {
  const classes: SchoolClass[] = [];
  const add = (grade: number, letter: string, profile: string) =>
    classes.push({ id: `ex-${grade}${letter}`, grade, letter, profile });
  for (const g of [5, 6, 7, 8]) add(g, "A", "Gimnaziu");
  for (const g of [9, 10, 11, 12]) {
    add(g, "A", "Mate-info, intensiv informatică");
    add(g, "B", "Mate-info, intensiv germană");
  }

  const planFor = (c: SchoolClass): Plan => {
    if (c.grade < 9) return GYMNASIUM;
    return c.letter === "A"
      ? { ...HIGH_SCHOOL, Informatică: 6 }
      : { ...HIGH_SCHOOL, Informatică: 2, "Limba germană": 5 };
  };

  // Fiecare profesor primește clase până la aproximativ 20 de ore.
  const teachers: Teacher[] = [];
  const subjects = [...new Set([...Object.keys(GYMNASIUM), ...Object.keys(HIGH_SCHOOL)])];
  for (const subject of subjects) {
    let current: Teacher | null = null;
    let load = 0;
    for (const c of classes) {
      const hours = planFor(c)[subject];
      if (!hours) continue;
      if (!current || load + hours > 20) {
        const n = teachers.length;
        current = {
          id: `ex-p${n}`,
          name: NAMES[n] ?? `Profesor ${n + 1}`,
          homeroomClassId: null,
          assignments: [],
          blocked: [],
        };
        teachers.push(current);
        load = 0;
      }
      load += hours;
      current.assignments.push({
        id: `ex-${subject}-${c.id}`,
        classId: c.id,
        subject,
        hours,
        labHours: isLabSubject(subject) ? Math.ceil(hours / 2) : 0,
        partner: null,
      });
    }
  }

  // La intensiv informatică, orele de germană se țin pe grupe, în paralel cu franceza.
  const french: Teacher = {
    id: `ex-p${teachers.length}`,
    name: NAMES[teachers.length] ?? "Profesor franceză",
    homeroomClassId: null,
    assignments: [],
    blocked: [],
  };
  teachers.push(french);
  const intensive = new Set(
    classes.filter((c) => c.profile.includes("informatică")).map((c) => c.id),
  );
  for (const t of teachers)
    for (const a of t.assignments)
      if (a.subject === "Limba germană" && intensive.has(a.classId))
        a.partner = { teacherId: french.id, subject: "Limba franceză" };

  for (const c of classes) {
    const teacher = teachers.find(
      (t) => !t.homeroomClassId && t.assignments.some((a) => a.classId === c.id),
    );
    if (teacher) teacher.homeroomClassId = c.id;
  }

  // Câteva constrângeri: o zi liberă sau primele ore libere.
  teachers.forEach((t, i) => {
    if (i % 4 === 1) t.blocked = Array.from({ length: 8 }, (_, s) => `${i % 5}-${s}`);
    if (i % 4 === 3) t.blocked = [`${i % 5}-0`, `${i % 5}-1`];
  });

  return {
    ...EMPTY_DATA,
    settings: {
      ...EMPTY_DATA.settings,
      schoolName: "Liceul Teoretic (exemplu)",
      year: "2026–2027",
      labs: 2,
    },
    classes,
    teachers,
  };
}
