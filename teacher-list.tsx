import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { sortTeachers } from "@/lib/orar/timetable";
import type { Teacher } from "@/lib/orar/types";
import { cn } from "@/lib/utils";

/** Lista din stânga, folosită la Profesori și la Constrângeri. */
export function TeacherList({
  teachers,
  selectedId,
  to,
  detail,
}: {
  teachers: Teacher[];
  selectedId: string | undefined;
  to: "/profesori" | "/constrangeri";
  detail: (teacher: Teacher) => string;
}) {
  const [query, setQuery] = useState("");
  const visible = sortTeachers(teachers).filter((t) =>
    t.name.toLocaleLowerCase("ro").includes(query.trim().toLocaleLowerCase("ro")),
  );

  return (
    <div className="flex flex-col gap-3">
      <Input
        type="search"
        aria-label="Caută profesor"
        placeholder="Caută profesor"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="bg-card"
      />
      <nav
        aria-label="Profesori"
        className="max-h-[65vh] overflow-y-auto rounded-lg border bg-card"
      >
        {visible.map((t) => (
          <Link
            key={t.id}
            to={to}
            search={{ profesor: t.id }}
            aria-current={t.id === selectedId ? "true" : undefined}
            className={cn(
              "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b px-3.5 py-2.5 last:border-b-0 hover:bg-muted",
              t.id === selectedId && "bg-accent text-accent-foreground hover:bg-accent",
            )}
          >
            <span className="truncate font-medium">{t.name.trim() || "Fără nume"}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{detail(t)}</span>
          </Link>
        ))}
        {!visible.length && (
          <p className="px-3.5 py-4 text-sm text-muted-foreground">Niciun profesor găsit.</p>
        )}
      </nav>
    </div>
  );
}
