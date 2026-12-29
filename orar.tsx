import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronDown, Download, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AllTeachersGrid } from "@/components/orar/all-teachers-grid";
import { PageHeader } from "@/components/orar/page-header";
import { useGenerator } from "@/components/orar/use-generator";
import { WeekGrid } from "@/components/orar/week-grid";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadBlob } from "@/lib/orar/download";
import type { PdfSection } from "@/lib/orar/pdf";
import { useStore } from "@/lib/orar/store";
import {
  findIssues,
  inputKey,
  timetableStats,
  withCurrentSettings,
  type Issue,
} from "@/lib/orar/timetable";
import { DAYS, plural, slotLabel, type Entry, type Timetable } from "@/lib/orar/types";
import { cn } from "@/lib/utils";

const title = "Orar și PDF – Orarul Școlii";
const description =
  "Generează orarul, verifică-l pe clase, profesori și laboratoare și descarcă-l în PDF.";

export const Route = createFileRoute("/orar")({
  validateSearch: (search: Record<string, unknown>): { vezi?: string; id?: string } => ({
    ...(typeof search["vezi"] === "string" && { vezi: search["vezi"] }),
    ...(typeof search["id"] === "string" && { id: search["id"] }),
  }),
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
  component: TimetablePage,
});

const DURATIONS = [
  { seconds: "10", label: "Rapid, 10 secunde" },
  { seconds: "30", label: "Atent, 30 de secunde" },
  { seconds: "120", label: "Foarte atent, 2 minute" },
];

const DOWNLOADS: { label: string; file: string; sections: PdfSection[] }[] = [
  { label: "Doar profesorii", file: "orar-profesori", sections: ["profesori"] },
  { label: "Doar clasele, pe zile", file: "orar-pe-zile", sections: ["zile"] },
  { label: "Doar fiecare clasă", file: "orar-clase", sections: ["clase"] },
  { label: "Doar laboratoarele", file: "orar-laboratoare", sections: ["laboratoare"] },
  { label: "Fișă pentru fiecare profesor", file: "fise-profesori", sections: ["fise"] },
];

function TimetablePage() {
  const { data } = useStore();
  const timetable = useMemo(() => withCurrentSettings(data), [data]);
  const { progress, start, stop } = useGenerator();
  const [seconds, setSeconds] = useState("30");
  const issues = useMemo(() => findIssues(data), [data]);
  const errors = issues.filter((i) => i.level === "error");
  const outdated = timetable !== null && timetable.inputKey !== inputKey(data);

  return (
    <>
      <PageHeader
        title="Orarul"
        description="Elevii încep toți la prima oră și nu au ferestre. Profesorii vin în cât mai puține zile."
      >
        {timetable && !progress && <DownloadButtons timetable={timetable} />}
      </PageHeader>

      <section className="mb-6 rounded-lg border bg-card p-5">
        {progress ? (
          <div className="flex flex-wrap items-center gap-5">
            <div className="min-w-60 flex-1 space-y-2">
              <p className="font-medium" role="status">
                {progress.hard > 0
                  ? `Așez orele: mai sunt ${plural(progress.hard, "suprapunere", "suprapuneri")}`
                  : "Totul se potrivește. Reduc zilele și ferestrele profesorilor."}
              </p>
              <Progress value={progress.part * 100} aria-label="Progresul generării" />
              <p className="text-sm text-muted-foreground">
                Rămâi pe această pagină până se termină.
              </p>
            </div>
            <Button variant="outline" onClick={stop}>
              Oprește
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              variant={timetable && !outdated ? "outline" : "default"}
              disabled={errors.length > 0}
              onClick={() => start(data, Number(seconds))}
            >
              <Sparkles /> {timetable ? "Generează din nou" : "Generează orarul"}
            </Button>
            <Select value={seconds} onValueChange={setSeconds}>
              <SelectTrigger aria-label="Cât timp caută" className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DURATIONS.map((d) => (
                  <SelectItem key={d.seconds} value={d.seconds}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {outdated && (
              <p className="rounded-md bg-pastel-5 px-3 py-1.5 text-sm">
                Ai schimbat datele după generare. Orarul de mai jos este cel vechi.
              </p>
            )}
          </div>
        )}
        {issues.length > 0 && !progress && <IssueList issues={issues} />}
      </section>

      {timetable && !progress && <Results timetable={timetable} />}
    </>
  );
}

function IssueList({ issues }: { issues: Issue[] }) {
  return (
    <ul className="mt-4 max-h-56 space-y-1.5 overflow-y-auto border-t pt-4 text-sm">
      {issues.map((issue, i) => (
        <li key={i} className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              "rounded px-1.5 py-0.5 text-xs font-medium",
              issue.level === "error" ? "bg-pastel-1" : "bg-pastel-5",
            )}
          >
            {issue.level === "error" ? "De rezolvat" : "De verificat"}
          </span>
          <span>{issue.text}</span>
          <Link
            to={issue.to}
            search={issue.teacherId ? { profesor: issue.teacherId } : {}}
            className="font-medium text-primary underline"
          >
            Deschide
          </Link>
        </li>
      ))}
    </ul>
  );
}

function DownloadButtons({ timetable }: { timetable: Timetable }) {
  const [busy, setBusy] = useState(false);

  const download = async (file: string, sections: PdfSection[]) => {
    setBusy(true);
    try {
      const { createPdf } = await import("@/lib/orar/pdf");
      downloadBlob(await createPdf(timetable, sections), `${file}.pdf`);
    } catch (error) {
      console.error(error);
      toast.error("PDF-ul nu a putut fi creat. Încearcă din nou.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex">
      <Button
        size="lg"
        className="rounded-r-none"
        disabled={busy}
        onClick={() => download("orar-complet", ["profesori", "zile", "laboratoare", "clase"])}
      >
        <Download /> {busy ? "Se pregătește…" : "Descarcă PDF complet"}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="lg"
            disabled={busy}
            aria-label="Alte variante de PDF"
            className="rounded-l-none border-l border-primary-foreground/30 px-3"
          >
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {DOWNLOADS.map((d) => (
            <DropdownMenuItem key={d.file} onSelect={() => void download(d.file, d.sections)}>
              {d.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function Results({ timetable: t }: { timetable: Timetable }) {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const stats = useMemo(() => timetableStats(t), [t]);
  const view = search.vezi ?? "clasa";
  const teacher = t.teachers.find((x) => x.id === search.id) ?? t.teachers[0];
  const schoolClass = t.classes.find((x) => x.id === search.id) ?? t.classes[0];
  const labs = Array.from({ length: t.settings.labs }, (_, i) => i + 1);
  const lab = labs.find((n) => String(n) === search.id) ?? 1;

  const classOf = (e: Entry) => t.classes.find((c) => c.id === e.classId)?.name ?? "";
  const teacherOf = (e: Entry) => t.teachers.find((x) => x.id === e.teacherId)?.name ?? "";
  const withLab = (e: Entry) => (e.lab ? ` · lab ${e.lab}` : "");
  const show = (vezi: string, id?: string) =>
    void navigate({ to: ".", search: { vezi, ...(id && { id }) }, resetScroll: false });

  const picker = (label: string, value: string, options: { id: string; name: string }[]) => (
    <Select value={value} onValueChange={(id) => show(view, id)}>
      <SelectTrigger aria-label={label} className="mb-4 w-72 bg-card">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <>
      {stats.problems.length > 0 && (
        <section className="mb-6 rounded-lg bg-pastel-1 p-5">
          <h2 className="font-semibold">
            {plural(stats.problems.length, "oră nu a putut", "ore nu au putut")} fi așezate corect
          </h2>
          <p className="mt-1 text-sm">
            Încearcă „Foarte atent” sau eliberează câteva intervale la profesorii de mai jos.
          </p>
          <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-sm">
            {stats.problems.map((e, i) => (
              <li key={i}>
                {DAYS[e.day]}, {slotLabel(t.settings, e.slot)}, {classOf(e)}: {e.subject},{" "}
                {teacherOf(e)} ({e.problem})
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-3">
        {[
          ["Ferestre la elevi", String(stats.studentGaps)],
          ["Zile la școală, în medie, pe profesor", stats.averageDays.toFixed(1).replace(".", ",")],
          ["Zile cu o singură oră", String(stats.singleHourDays)],
          ["Ferestre la profesori", String(stats.teacherGaps)],
        ].map(([label, value]) => (
          <div key={label} className="flex items-baseline gap-2">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <Tabs value={view} onValueChange={(v) => show(v)}>
        <TabsList className="mb-4">
          <TabsTrigger value="clasa">Pe clase</TabsTrigger>
          <TabsTrigger value="profesori">Toți profesorii</TabsTrigger>
          <TabsTrigger value="profesor">Un profesor</TabsTrigger>
          <TabsTrigger value="laborator">Laboratoare</TabsTrigger>
        </TabsList>
        <TabsContent value="clasa">
          {schoolClass && (
            <>
              {picker(
                "Alege clasa",
                schoolClass.id,
                t.classes.map((c) => ({ id: c.id, name: `${c.name} · ${c.profile}` })),
              )}
              <WeekGrid
                timetable={t}
                entries={t.entries.filter((e) => e.classId === schoolClass.id)}
                lines={(e) => [e.subject, teacherOf(e) + withLab(e)]}
              />
            </>
          )}
        </TabsContent>
        <TabsContent value="profesori">
          <AllTeachersGrid timetable={t} />
        </TabsContent>
        <TabsContent value="profesor">
          {teacher && (
            <>
              {picker("Alege profesorul", teacher.id, t.teachers)}
              <WeekGrid
                timetable={t}
                entries={t.entries.filter((e) => e.teacherId === teacher.id)}
                lines={(e) => [classOf(e), e.subject + withLab(e)]}
              />
            </>
          )}
        </TabsContent>
        <TabsContent value="laborator">
          {labs.length ? (
            <>
              {picker(
                "Alege laboratorul",
                String(lab),
                labs.map((n) => ({ id: String(n), name: `Laboratorul ${n}` })),
              )}
              <WeekGrid
                timetable={t}
                entries={t.entries.filter((e) => e.lab === lab)}
                lines={(e) => [classOf(e), teacherOf(e)]}
              />
            </>
          ) : (
            <p className="text-muted-foreground">Școala nu are laboratoare de informatică.</p>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}
