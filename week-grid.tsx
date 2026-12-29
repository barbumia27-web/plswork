import { subjectClass } from "@/lib/orar/subject-colors";
import { DAYS, slotLabel, type Entry, type Timetable } from "@/lib/orar/types";
import { cn } from "@/lib/utils";

/** Un tabel ore × zile pentru o clasă, un profesor sau un laborator. */
export function WeekGrid({
  timetable,
  entries,
  lines,
}: {
  timetable: Timetable;
  entries: Entry[];
  lines: (entry: Entry) => [string, string];
}) {
  const slots = Array.from({ length: timetable.settings.slots }, (_, s) => s);
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
        <thead>
          <tr className="bg-secondary text-secondary-foreground">
            <th scope="col" className="w-28 px-3 py-2.5 text-left font-medium">
              Ora
            </th>
            {DAYS.map((d) => (
              <th key={d} scope="col" className="border-l px-3 py-2.5 text-left font-medium">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slots.map((s) => (
            <tr key={s} className="border-t">
              <th
                scope="row"
                className="px-3 text-left font-normal whitespace-nowrap text-muted-foreground tabular-nums"
              >
                {slotLabel(timetable.settings, s)}
              </th>
              {DAYS.map((_, d) => (
                <td key={d} className="h-16 border-l p-1 align-top">
                  <div className="flex h-full min-h-14 flex-col gap-1">
                    {entries
                      .filter((e) => e.day === d && e.slot === s)
                      .map((e) => {
                        const [main, sub] = lines(e);
                        return (
                          <div
                            key={`${e.teacherId}-${e.classId}-${e.subject}`}
                            title={e.problem ? `Problemă: ${e.problem}` : `${main}, ${sub}`}
                            className={cn(
                              "min-w-0 flex-1 rounded-md px-2 py-1.5 font-condensed leading-snug",
                              subjectClass(e.subject),
                              e.problem && "ring-2 ring-destructive",
                            )}
                          >
                            <div className="truncate font-semibold">{main}</div>
                            <div className="truncate text-xs">{sub}</div>
                          </div>
                        );
                      })}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
