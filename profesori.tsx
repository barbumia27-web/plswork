import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Plus, X } from "lucide-react";
import { AssignmentForm } from "@/components/orar/assignment-form";
import { ConfirmDialog, type Confirmation } from "@/components/orar/confirm-dialog";
import { NumberStepper } from "@/components/orar/number-stepper";
import { PageHeader } from "@/components/orar/page-header";
import { SubjectInput } from "@/components/orar/subject-input";
import { TeacherList } from "@/components/orar/teacher-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { removeTeacher, updateData, updateTeacher, useStore } from "@/lib/orar/store";
import { sortClasses, sortTeachers } from "@/lib/orar/timetable";
import {
  className,
  partnerHours,
  plural,
  teacherHours,
  type AppData,
  type Assignment,
  type Teacher,
} from "@/lib/orar/types";

const title = "Profesori – Orarul Școlii";
const description = "Adaugă profesorii, materiile, numărul de ore la fiecare clasă și diriginții.";
const NONE = "none";

export const Route = createFileRoute("/profesori")({
  validateSearch: (search: Record<string, unknown>): { profesor?: string } =>
    typeof search["profesor"] === "string" ? { profesor: search["profesor"] } : {},
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TeachersPage,
});

function TeachersPage() {
  const { data } = useStore();
  const { profesor } = Route.useSearch();
  const navigate = Route.useNavigate();
  const teacher = data.teachers.find((t) => t.id === profesor) ?? sortTeachers(data.teachers)[0];

  const addTeacher = () => {
    const id = crypto.randomUUID();
    updateData((d) => ({
      ...d,
      teachers: [
        ...d.teachers,
        { id, name: "", homeroomClassId: null, assignments: [], blocked: [] },
      ],
    }));
    void navigate({ to: ".", search: { profesor: id } });
  };

  return (
    <>
      <PageHeader
        title="Profesorii"
        description="Pentru fiecare profesor: ce predă, la ce clase, câte ore și dacă este diriginte."
      >
        <Button asChild variant="outline">
          <Link to="/constrangeri" search={teacher ? { profesor: teacher.id } : {}}>
            Continuă la constrângeri <ArrowRight />
          </Link>
        </Button>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <div className="space-y-3">
          <Button className="w-full" onClick={addTeacher}>
            <Plus /> Adaugă profesor
          </Button>
          {data.teachers.length > 0 && (
            <TeacherList
              teachers={data.teachers}
              selectedId={teacher?.id}
              to="/profesori"
              detail={(t) => plural(teacherHours(data.teachers, t), "oră", "ore")}
            />
          )}
        </div>
        {teacher ? (
          <TeacherEditor key={teacher.id} teacher={teacher} data={data} />
        ) : (
          <p className="rounded-lg border bg-card p-6 text-muted-foreground">
            Adaugă primul profesor ca să îi completezi orele.
          </p>
        )}
      </div>
    </>
  );
}

function TeacherEditor({ teacher, data }: { teacher: Teacher; data: AppData }) {
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const classes = sortClasses(data.classes);
  const nameOf = (classId: string) => {
    const c = classes.find((x) => x.id === classId);
    return c ? className(c) : "?";
  };
  const shared = partnerHours(data.teachers, teacher.id);

  return (
    <section className="min-w-0 space-y-6 rounded-lg border bg-card p-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_240px]">
        <div className="space-y-1.5">
          <Label htmlFor="name">Nume și prenume</Label>
          <Input
            id="name"
            autoFocus={!teacher.name}
            placeholder="Popescu Ana"
            value={teacher.name}
            onChange={(e) => updateTeacher(teacher.id, { name: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="homeroom">Diriginte la</Label>
          <Select
            value={teacher.homeroomClassId ?? NONE}
            onValueChange={(v) =>
              updateTeacher(teacher.id, { homeroomClassId: v === NONE ? null : v })
            }
          >
            <SelectTrigger id="homeroom">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Nu este diriginte</SelectItem>
              {classes.map((c) => {
                const other = data.teachers.find(
                  (t) => t.id !== teacher.id && t.homeroomClassId === c.id,
                );
                return (
                  <SelectItem key={c.id} value={c.id} disabled={!!other}>
                    {className(c)}
                    {other ? ` (${other.name || "alt profesor"})` : " (+1 oră)"}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </div>

      {classes.length ? (
        <AssignmentForm teacher={teacher} classes={classes} />
      ) : (
        <p className="rounded-lg bg-muted p-4">
          Ca să adaugi ore, ai nevoie întâi de clase.{" "}
          <Link to="/clase" className="font-medium text-primary underline">
            Adaugă clasele
          </Link>
        </p>
      )}

      {(teacher.assignments.length > 0 || shared.length > 0 || teacher.homeroomClassId) && (
        <div>
          <h2 className="mb-2 font-semibold">
            Total: {plural(teacherHours(data.teachers, teacher), "oră", "ore")} pe săptămână
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Clasa</th>
                  <th className="py-2 pr-3 font-medium">Materia</th>
                  <th className="py-2 pr-3 font-medium">Ore</th>
                  <th className="py-2 pr-3 font-medium">În laborator</th>
                  <th className="py-2 pr-3 font-medium">Pe grupe, împreună cu</th>
                  <th>
                    <span className="sr-only">Șterge</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {teacher.homeroomClassId && (
                  <tr className="border-t">
                    <td className="py-3 pr-3 font-semibold">{nameOf(teacher.homeroomClassId)}</td>
                    <td className="pr-3">Dirigenție</td>
                    <td className="pl-9 font-medium">1</td>
                    <td colSpan={3} />
                  </tr>
                )}
                {teacher.assignments.map((a) => (
                  <AssignmentRow
                    key={a.id}
                    assignment={a}
                    teacher={teacher}
                    teachers={data.teachers}
                    label={nameOf(a.classId)}
                  />
                ))}
                {shared.map(({ main, assignment: a }) => (
                  <tr key={a.id} className="border-t text-muted-foreground">
                    <td className="py-3 pr-3 font-semibold">{nameOf(a.classId)}</td>
                    <td className="pr-3">{a.partner?.subject}</td>
                    <td className="pl-9 font-medium">{a.hours}</td>
                    <td colSpan={3}>
                      Pe grupe; se modifică la{" "}
                      <Link
                        to="/profesori"
                        search={{ profesor: main.id }}
                        className="text-primary underline"
                      >
                        {main.name || "Fără nume"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Dacă o clasă se împarte pe grupe (de exemplu franceză și germană), alege al doilea
            profesor aici. Orele lui se adaugă singure.
          </p>
        </div>
      )}

      <Button
        variant="ghost"
        className="text-destructive"
        onClick={() =>
          setConfirm({
            title: `Ștergi profesorul ${teacher.name || "fără nume"}?`,
            description: "Se șterg și orele și constrângerile lui.",
            action: "Șterge profesorul",
            onConfirm: () => removeTeacher(teacher.id),
          })
        }
      >
        Șterge profesorul
      </Button>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </section>
  );
}

/** La franceză propunem germana și invers; altfel, materia celui de-al doilea profesor. */
function partnerSubject(subject: string, partner: Teacher | undefined) {
  if (subject === "Limba franceză") return "Limba germană";
  if (subject === "Limba germană") return "Limba franceză";
  return partner?.assignments[0]?.subject ?? subject;
}

function AssignmentRow({
  assignment: a,
  teacher,
  teachers,
  label,
}: {
  assignment: Assignment;
  teacher: Teacher;
  teachers: Teacher[];
  label: string;
}) {
  const change = (patch: Partial<Assignment>) =>
    updateTeacher(teacher.id, {
      assignments: teacher.assignments.map((x) => (x.id === a.id ? { ...x, ...patch } : x)),
    });

  return (
    <tr className="border-t">
      <td className="py-2 pr-3 font-semibold">{label}</td>
      <td className="pr-3">{a.subject}</td>
      <td className="pr-3">
        <NumberStepper
          label={`ore ${a.subject} la ${label}`}
          value={a.hours}
          min={1}
          max={12}
          onChange={(hours) => change({ hours, labHours: Math.min(a.labHours, hours) })}
        />
      </td>
      <td className="pr-3">
        <NumberStepper
          label={`ore în laborator, ${a.subject} la ${label}`}
          value={a.labHours}
          min={0}
          max={a.hours}
          onChange={(labHours) => change({ labHours })}
        />
      </td>
      <td className="space-y-1.5 py-2 pr-3">
        <Select
          value={a.partner?.teacherId ?? NONE}
          onValueChange={(id) =>
            change({
              partner:
                id === NONE
                  ? null
                  : {
                      teacherId: id,
                      subject: partnerSubject(
                        a.subject,
                        teachers.find((t) => t.id === id),
                      ),
                    },
            })
          }
        >
          <SelectTrigger
            aria-label={`Al doilea profesor, ${a.subject} la ${label}`}
            className="w-48"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Toată clasa</SelectItem>
            {sortTeachers(teachers)
              .filter((t) => t.id !== teacher.id)
              .map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name || "Fără nume"}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        {a.partner && (
          <SubjectInput
            label={`Materia grupei a doua, ${label}`}
            value={a.partner.subject}
            onChange={(subject) =>
              a.partner && change({ partner: { teacherId: a.partner.teacherId, subject } })
            }
            className="w-48"
          />
        )}
      </td>
      <td className="text-right">
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={`Șterge ${a.subject} la ${label}`}
          onClick={() =>
            updateTeacher(teacher.id, {
              assignments: teacher.assignments.filter((x) => x.id !== a.id),
            })
          }
        >
          <X />
        </Button>
      </td>
    </tr>
  );
}
