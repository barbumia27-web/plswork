import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import { subjectClass } from "@/lib/orar/subject-colors";
import { DAYS, type Timetable } from "@/lib/orar/types";
import { cn } from "@/lib/utils";

/** Toți profesorii pe zile, ca orarul afișat în cancelarie. */
export function AllTeachersGrid({ timetable }: { timetable: Timetable }) {
  const { settings, teachers, classes, entries } = timetable;
  const slots = Array.from({ length: settings.slots }, (_, s) => s);
  const startHour = Number.parseInt(settings.startTime, 10);
  const classNames = new Map(classes.map((c) => [c.id, c.name]));

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full border-collapse font-condensed text-xs">
        <thead className="bg-secondary text-secondary-foreground">
          <tr>
            <th rowSpan={2} scope="col" className="min-w-40 px-3 text-left font-semibold">
              Profesor
            </th>
            {DAYS.map((d) => (
              <th
                key={d}
                colSpan={slots.length}
                scope="colgroup"
                className="border-l-2 py-1.5 font-semibold"
              >
                {d}
              </th>
            ))}
          </tr>
          <tr>
            {DAYS.map((d) => (
              <Fragment key={d}>
                {slots.map((s) => (
                  <th
                    key={s}
                    scope="col"
                    className={cn(
                      "w-7 border-t pb-1 font-normal",
                      s === 0 ? "border-l-2" : "border-l",
                    )}
                  >
                    {startHour + s}
                  </th>
                ))}
              </Fragment>
            ))}
          </tr>
        </thead>
        <tbody>
          {teachers.map((t) => {
            const own = entries.filter((e) => e.teacherId === t.id);
            return (
              <tr key={t.id} className="border-t hover:bg-muted">
                <th scope="row" className="px-3 py-1 text-left font-semibold whitespace-nowrap">
                  <Link
                    to="/orar"
                    search={{ vezi: "profesor", id: t.id }}
                    resetScroll={false}
                    className="hover:underline"
                  >
                    {t.name}
                  </Link>
                </th>
                {DAYS.map((_, d) =>
                  slots.map((s) => {
                    const here = own.filter((e) => e.day === d && e.slot === s);
                    const first = here[0];
                    return (
                      <td
                        key={`${d}-${s}`}
                        title={first?.problem ?? first?.subject}
                        className={cn(
                          "h-7 px-0.5 text-center",
                          s === 0 ? "border-l-2" : "border-l",
                          first && subjectClass(first.subject),
                          first?.problem && "font-semibold text-destructive underline",
                        )}
                      >
                        {here.map((e) => classNames.get(e.classId)).join("/")}
                      </td>
                    );
                  }),
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
