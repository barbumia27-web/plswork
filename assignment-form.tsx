import { useState } from "react";
import { NumberStepper } from "@/components/orar/number-stepper";
import { SubjectInput } from "@/components/orar/subject-input";
import { Button } from "@/components/ui/button";
import { updateTeacher } from "@/lib/orar/store";
import { sortClasses } from "@/lib/orar/timetable";
import { className, isLabSubject, plural, type SchoolClass, type Teacher } from "@/lib/orar/types";
import { cn } from "@/lib/utils";

/** Adaugă aceeași materie la mai multe clase deodată. */
export function AssignmentForm({ teacher, classes }: { teacher: Teacher; classes: SchoolClass[] }) {
  const [subject, setSubject] = useState(teacher.assignments[0]?.subject ?? "");
  const [hours, setHours] = useState(2);
  const [labHours, setLabHours] = useState(0);
  const [chosen, setChosen] = useState<string[]>([]);

  const alreadyHas = (classId: string) =>
    teacher.assignments.some((a) => a.classId === classId && a.subject === subject);
  const toAdd = chosen.filter((id) => !alreadyHas(id));

  const changeSubject = (s: string) => {
    setSubject(s);
    setLabHours(isLabSubject(s) ? hours : 0);
  };
  const changeHours = (n: number) => {
    setHours(n);
    setLabHours(isLabSubject(subject) && labHours === hours ? n : Math.min(labHours, n));
  };

  const add = () => {
    updateTeacher(teacher.id, {
      assignments: [
        ...teacher.assignments,
        ...toAdd.map((classId) => ({
          id: crypto.randomUUID(),
          classId,
          subject,
          hours,
          labHours,
          partner: null,
        })),
      ],
    });
    setChosen([]);
  };

  return (
    <div className="space-y-4 rounded-lg bg-muted p-4">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="space-y-1.5">
          <div className="text-sm font-medium">Materia</div>
          <SubjectInput
            label="Materia"
            value={subject}
            onChange={changeSubject}
            className="w-52 bg-card"
          />
        </div>
        <div className="space-y-1.5">
          <div className="text-sm font-medium">Ore pe săptămână</div>
          <NumberStepper
            label="ore pe săptămână"
            value={hours}
            min={1}
            max={12}
            onChange={changeHours}
          />
        </div>
        {isLabSubject(subject) && (
          <div className="space-y-1.5">
            <div className="text-sm font-medium">din care în laborator</div>
            <NumberStepper
              label="ore în laborator"
              value={labHours}
              min={0}
              max={hours}
              onChange={setLabHours}
            />
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        <div className="text-sm font-medium">La clasele</div>
        <div className="flex flex-wrap gap-1.5">
          {sortClasses(classes).map((c) => {
            const on = toAdd.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                title={c.profile}
                disabled={alreadyHas(c.id)}
                onClick={() =>
                  setChosen((list) =>
                    list.includes(c.id) ? list.filter((x) => x !== c.id) : [...list, c.id],
                  )
                }
                className={cn(
                  "h-9 min-w-12 rounded-md border bg-card px-2.5 text-sm font-medium hover:bg-accent disabled:opacity-40",
                  on && "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              >
                {className(c)}
              </button>
            );
          })}
        </div>
      </div>
      <Button disabled={!subject || !toAdd.length} onClick={add}>
        {toAdd.length ? `Adaugă la ${plural(toAdd.length, "clasă", "clase")}` : "Adaugă orele"}
      </Button>
    </div>
  );
}
