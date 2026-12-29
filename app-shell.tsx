import { useEffect, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { startStore, useStore } from "@/lib/orar/store";
import { inputKey } from "@/lib/orar/timetable";
import { plural } from "@/lib/orar/types";

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, saveFailed, data } = useStore();
  useEffect(() => startStore(), []);

  const blocked = data.teachers.filter((t) => t.blocked.length).length;
  const orar = !data.timetable
    ? "negenerat"
    : data.timetable.inputKey === inputKey(data)
      ? "gata"
      : "de refăcut";
  const steps = [
    { to: "/", label: "Școala", status: plural(data.settings.labs, "laborator", "laboratoare") },
    { to: "/clase", label: "Clase", status: plural(data.classes.length, "clasă", "clase") },
    {
      to: "/profesori",
      label: "Profesori",
      status: plural(data.teachers.length, "profesor", "profesori"),
    },
    {
      to: "/constrangeri",
      label: "Constrângeri",
      status: blocked ? `la ${plural(blocked, "profesor", "profesori")}` : "niciuna",
    },
    { to: "/orar", label: "Orar și PDF", status: orar },
  ] as const;

  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="border-b bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-r md:border-b-0">
        <Link to="/" className="flex items-center gap-2.5 px-5 pt-5 pb-4 md:pb-7">
          <img src="/favicon.svg" alt="" className="size-8" />
          <span className="text-lg font-semibold tracking-tight">Orarul Școlii</span>
        </Link>
        <nav aria-label="Pași" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">
          {steps.map((step, i) => (
            <Link
              key={step.to}
              to={step.to}
              activeOptions={{ exact: true, includeSearch: false }}
              className="group flex shrink-0 items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-sidebar-accent/60"
              activeProps={{ className: "bg-sidebar-accent shadow-xs" }}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-sidebar-border text-sm font-medium tabular-nums group-aria-[current=page]:bg-primary group-aria-[current=page]:text-primary-foreground">
                {i + 1}
              </span>
              <span className="leading-tight">
                <span className="block font-medium">{step.label}</span>
                <span className="block text-xs text-muted-foreground">
                  {ready ? step.status : "…"}
                </span>
              </span>
            </Link>
          ))}
        </nav>
        <p className="mt-auto hidden px-5 py-5 text-xs leading-relaxed text-muted-foreground md:block">
          {saveFailed
            ? "Atenție: datele nu s-au putut salva. Descarcă o copie din pagina Școala."
            : "Datele se salvează singure în acest browser. Nu ai nevoie de cont."}
        </p>
      </aside>
      <main className="mx-auto w-full max-w-6xl min-w-0 px-5 py-8 md:px-10">
        {ready ? children : <p className="text-muted-foreground">Se încarcă datele…</p>}
      </main>
    </div>
  );
}
