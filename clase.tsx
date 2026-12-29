import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, X } from "lucide-react";
import { ConfirmDialog, type Confirmation } from "@/components/orar/confirm-dialog";
import { NumberStepper } from "@/components/orar/number-stepper";
import { PageHeader } from "@/components/orar/page-header";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { removeClass, updateData, useStore } from "@/lib/orar/store";
import { sortClasses } from "@/lib/orar/timetable";
import {
  GRADES,
  PROFILES,
  className,
  classHours,
  plural,
  romanGrade,
  type SchoolClass,
} from "@/lib/orar/types";

const title = "Clase – Orarul Școlii";
const description =
  "Alege câte clase are fiecare an, de la a V-a la a XII-a, și profilul fiecăreia.";

export const Route = createFileRoute("/clase")({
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
  component: ClassesPage,
});

const LETTERS = "ABCDEFGHIJKLMNOP".split("");

function addClass(grade: number) {
  updateData((d) => {
    const used = new Set(d.classes.filter((c) => c.grade === grade).map((c) => c.letter));
    const letter = LETTERS.find((l) => !used.has(l));
    if (!letter) return d;
    const profile = grade < 9 ? "Gimnaziu" : "Matematică-informatică";
    return { ...d, classes: [...d.classes, { id: crypto.randomUUID(), grade, letter, profile }] };
  });
}

function ClassesPage() {
  const { data } = useStore();
  const [confirm, setConfirm] = useState<Confirmation | null>(null);

  const remove = (c: SchoolClass) => {
    const hours = classHours(data.teachers, c.id);
    if (!hours) return removeClass(c.id);
    setConfirm({
      title: `Ștergi clasa ${className(c)}?`,
      description: `Se șterg și cele ${plural(hours, "oră", "ore")} repartizate profesorilor la această clasă.`,
      action: "Șterge clasa",
      onConfirm: () => removeClass(c.id),
    });
  };

  return (
    <>
      <PageHeader
        title="Clasele"
        description="Alege câte clase are fiecare an și profilul lor. Orele se completează la profesori."
      >
        <Button asChild>
          <Link to="/profesori" search={{}}>
            Continuă la profesori <ArrowRight />
          </Link>
        </Button>
      </PageHeader>

      <div className="rounded-lg border bg-card">
        {GRADES.map((grade) => {
          const classes = sortClasses(data.classes.filter((c) => c.grade === grade));
          return (
            <section
              key={grade}
              aria-label={`Clasa a ${romanGrade(grade)}-a`}
              className="grid gap-4 border-t px-5 py-4 first:border-t-0 md:grid-cols-[150px_minmax(0,1fr)]"
            >
              <div className="flex items-center justify-between gap-3 md:flex-col md:items-start md:justify-start">
                <h2 className="text-lg font-semibold">a {romanGrade(grade)}-a</h2>
                <NumberStepper
                  label={`clase a ${romanGrade(grade)}-a`}
                  value={classes.length}
                  min={0}
                  max={LETTERS.length}
                  onChange={(n) => {
                    const last = classes.at(-1);
                    if (n > classes.length) addClass(grade);
                    else if (last) remove(last);
                  }}
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {classes.map((c) => (
                  <div key={c.id} className="rounded-lg bg-muted p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="font-semibold">{className(c)}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {plural(classHours(data.teachers, c.id), "oră", "ore")}/săpt.
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="ml-auto size-7"
                        aria-label={`Șterge clasa ${className(c)}`}
                        onClick={() => remove(c)}
                      >
                        <X />
                      </Button>
                    </div>
                    <Select
                      value={c.profile}
                      onValueChange={(profile) =>
                        updateData((d) => ({
                          ...d,
                          classes: d.classes.map((x) => (x.id === c.id ? { ...x, profile } : x)),
                        }))
                      }
                    >
                      <SelectTrigger
                        aria-label={`Profilul clasei ${className(c)}`}
                        className="bg-card"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROFILES.map((p) => (
                          <SelectItem key={p} value={p}>
                            {p}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
                {!classes.length && (
                  <p className="self-center text-sm text-muted-foreground">Nicio clasă.</p>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
