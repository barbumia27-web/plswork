import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/orar/page-header";
import { TeacherList } from "@/components/orar/teacher-list";
import { Button } from "@/components/ui/button";
import { updateTeacher, useStore } from "@/lib/orar/store";
import { sortTeachers } from "@/lib/orar/timetable";
import {
  DAYS,
  plural,
  slotLabel,
  teacherHours,
  type Settings,
  type Teacher,
} from "@/lib/orar/types";
import { cn } from "@/lib/utils";

const title = "Constrângeri – Orarul Școlii";
const description =
  "Marchează pentru fiecare profesor zilele și orele în care nu poate veni la școală.";

export const Route = createFileRoute("/constrangeri")({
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
  component: ConstraintsPage,
});

const visibleBlocks = (t: Teacher, slots: number) =>
  t.blocked.filter((b) => Number(b.split("-")[1]) < slots).length;

function ConstraintsPage() {
  const { data } = useStore();
  const { profesor } = Route.useSearch();
  const teacher = data.teachers.find((t) => t.id === profesor) ?? sortTeachers(data.teachers)[0];

  return (
    <>
      <PageHeader
        title="Constrângerile profesorilor"
        description="Apasă pe orele în care profesorul nu poate veni. Apasă pe numele unei zile ca să o blochezi toată."
      >
        <Button asChild>
          <Link to="/orar" search={{}}>
            Continuă la orar <ArrowRight />
          </Link>
        </Button>
      </PageHeader>
      {teacher ? (
        <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
          <TeacherList
            teachers={data.teachers}
            selectedId={teacher.id}
            to="/constrangeri"
            detail={(t) => {
              const n = visibleBlocks(t, data.settings.slots);
              return n ? `${n} blocate` : "";
            }}
          />
          <AvailabilityGrid
            teacher={teacher}
            settings={data.settings}
            hours={teacherHours(data.teachers, teacher)}
          />
        </div>
      ) : (
        <p className="rounded-lg border bg-card p-6">
          Nu ai adăugat încă profesori.{" "}
          <Link to="/profesori" search={{}} className="font-medium text-primary underline">
            Adaugă profesorii
          </Link>
        </p>
      )}
    </>
  );
}

function AvailabilityGrid({
  teacher,
  settings,
  hours,
}: {
  teacher: Teacher;
  settings: Settings;
  hours: number;
}) {
  const slots = Array.from({ length: settings.slots }, (_, s) => s);
  const blocked = new Set(teacher.blocked);
  const free = DAYS.length * settings.slots - visibleBlocks(teacher, settings.slots);

  /** Dacă toate sunt deja blocate le eliberează, altfel le blochează. */
  const toggle = (keys: string[]) => {
    const next = new Set(blocked);
    const allBlocked = keys.every((k) => next.has(k));
    keys.forEach((k) => (allBlocked ? next.delete(k) : next.add(k)));
    updateTeacher(teacher.id, { blocked: [...next] });
  };

  return (
    <section className="min-w-0 rounded-lg border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{teacher.name || "Fără nume"}</h2>
          <p className={cn("text-sm", hours > free ? "text-destructive" : "text-muted-foreground")}>
            Are {plural(hours, "oră", "ore")} și poate veni în{" "}
            {plural(free, "interval", "intervale")}.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={!teacher.blocked.length}
          onClick={() => updateTeacher(teacher.id, { blocked: [] })}
        >
          Eliberează tot
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              <th className="w-28" />
              {DAYS.map((day, d) => (
                <th key={day} scope="col">
                  <button
                    type="button"
                    className="w-full rounded-md py-2 font-medium hover:bg-muted"
                    onClick={() => toggle(slots.map((s) => `${d}-${s}`))}
                  >
                    {day}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s}>
                <th scope="row">
                  <button
                    type="button"
                    className="w-full rounded-md py-2 text-left font-normal whitespace-nowrap text-muted-foreground tabular-nums hover:bg-muted"
                    onClick={() => toggle(DAYS.map((_, d) => `${d}-${s}`))}
                  >
                    {slotLabel(settings, s)}
                  </button>
                </th>
                {DAYS.map((day, d) => {
                  const off = blocked.has(`${d}-${s}`);
                  return (
                    <td key={day}>
                      <button
                        type="button"
                        aria-pressed={off}
                        aria-label={`${day}, ${slotLabel(settings, s)}: ${off ? "nu poate" : "poate"}`}
                        onClick={() => toggle([`${d}-${s}`])}
                        className={cn(
                          "h-11 w-full rounded-md bg-pastel-3 hover:brightness-95",
                          off && "bg-pastel-1 font-medium",
                        )}
                      >
                        {off ? "nu poate" : ""}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
