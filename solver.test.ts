import { describe, expect, it } from "vitest";
import { exampleData } from "@/lib/orar/example";
import { solve } from "@/lib/orar/solver";
import { buildProblem, buildTimetable, timetableStats } from "@/lib/orar/timetable";
import { DAYS, classHours } from "@/lib/orar/types";

describe("generatorul de orar", () => {
  const data = exampleData();
  const { input, info } = buildProblem(data);
  const result = solve(input, { seconds: 8 });
  const timetable = buildTimetable(data, info, result.placement);
  const stats = timetableStats(timetable);

  it("pune toate orele fiecărei clase", () => {
    for (const c of data.classes)
      expect(
        new Set(
          timetable.entries.filter((e) => e.classId === c.id).map((e) => `${e.day}-${e.slot}`),
        ).size,
      ).toBe(classHours(data.teachers, c.id));
  });

  it("elevii nu au ore libere și încep la prima oră", () => {
    for (const c of data.classes)
      for (let d = 0; d < DAYS.length; d++) {
        const slots = [
          ...new Set(
            timetable.entries.filter((e) => e.classId === c.id && e.day === d).map((e) => e.slot),
          ),
        ].sort((a, b) => a - b);
        expect(slots).toEqual(slots.map((_, i) => i));
      }
  });

  it("un profesor nu e în două locuri și nu vine când nu poate", () => {
    const seen = new Set<string>();
    for (const e of timetable.entries) {
      const key = `${e.teacherId}-${e.day}-${e.slot}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      const teacher = data.teachers.find((t) => t.id === e.teacherId);
      expect(teacher?.blocked).not.toContain(`${e.day}-${e.slot}`);
    }
  });

  it("grupele de franceză și germană au ora în același timp", () => {
    const french = timetable.entries.filter((e) => e.subject === "Limba franceză");
    expect(french.length).toBeGreaterThan(0);
    for (const f of french)
      expect(
        timetable.entries.some(
          (e) =>
            e.subject === "Limba germană" &&
            e.classId === f.classId &&
            e.day === f.day &&
            e.slot === f.slot,
        ),
      ).toBe(true);
  });

  it("nu depășește numărul de laboratoare", () => {
    const used = new Map<string, number>();
    for (const e of timetable.entries.filter((x) => x.usesLab)) {
      const key = `${e.day}-${e.slot}`;
      used.set(key, (used.get(key) ?? 0) + 1);
    }
    expect(Math.max(...used.values())).toBeLessThanOrEqual(data.settings.labs);
  });

  it("profesorii nu vin pentru o singură oră pe zi", () => {
    expect(stats.singleHourDays).toBe(0);
  });
});
