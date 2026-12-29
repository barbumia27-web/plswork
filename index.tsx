import { useRef, useState, type ReactNode } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/orar/confirm-dialog";
import { NumberStepper } from "@/components/orar/number-stepper";
import { PageHeader } from "@/components/orar/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/orar/download";
import { exampleData } from "@/lib/orar/example";
import { updateData, updateSettings, useStore } from "@/lib/orar/store";
import { EMPTY_DATA, appDataSchema, slotLabel, type AppData } from "@/lib/orar/types";

const title = "Orarul Școlii – generator de orar";
const description =
  "Introdu clasele, profesorii și constrângerile, apoi generează orarul fără ferestre pentru elevi și descarcă-l în PDF.";

export const Route = createFileRoute("/")({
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
  component: SchoolPage,
});

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 first:border-t-0">
      <div>
        <div className="font-medium">{label}</div>
        {hint && <div className="text-sm text-muted-foreground">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function SchoolPage() {
  const { data } = useStore();
  const { settings } = data;
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const isEmpty = !data.classes.length && !data.teachers.length;

  const replaceWith = (next: AppData, message: string) => {
    const apply = () => {
      updateData(() => next);
      toast.success(message);
    };
    if (isEmpty) apply();
    else
      setConfirm({
        title: "Înlocuiești datele actuale?",
        description:
          "Clasele, profesorii și orarul de acum vor fi șterse. Dacă ai nevoie de ele, descarcă întâi o copie.",
        action: "Înlocuiește",
        onConfirm: apply,
      });
  };

  const openBackup = async (file: File) => {
    try {
      replaceWith(appDataSchema.parse(JSON.parse(await file.text())), "Copia a fost încărcată.");
    } catch {
      toast.error("Fișierul nu este o copie făcută cu această aplicație.");
    }
  };

  return (
    <>
      <PageHeader
        title="Datele școlii"
        description="Începe cu programul și laboratoarele. Apoi treci prin pașii din stânga, în ordine."
      >
        <Button asChild>
          <Link to="/clase">
            Continuă la clase <ArrowRight />
          </Link>
        </Button>
      </PageHeader>

      {isEmpty && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-pastel-5 px-5 py-4">
          <p>Vrei să vezi întâi cum arată? Încarcă un liceu inventat, cu 12 clase.</p>
          <Button
            variant="outline"
            onClick={() => replaceWith(exampleData(), "Exemplul este gata.")}
          >
            Încarcă exemplul
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-6">
          <section className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_160px]">
            <div className="space-y-1.5">
              <Label htmlFor="school">Numele școlii</Label>
              <Input
                id="school"
                placeholder="Colegiul Național…"
                value={settings.schoolName}
                onChange={(e) => updateSettings({ schoolName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="year">Anul școlar</Label>
              <Input
                id="year"
                placeholder="2026–2027"
                value={settings.year}
                onChange={(e) => updateSettings({ year: e.target.value })}
              />
            </div>
          </section>

          <section className="rounded-lg border bg-card">
            <Row
              label="Laboratoare de informatică"
              hint="Câte clase pot lucra acolo în același timp"
            >
              <NumberStepper
                label="laboratoare"
                value={settings.labs}
                min={0}
                max={20}
                onChange={(labs) => updateSettings({ labs })}
              />
            </Row>
            <Row label="Cel mult ore pe zi" hint="Pentru o clasă">
              <NumberStepper
                label="ore pe zi"
                value={settings.slots}
                min={4}
                max={8}
                onChange={(slots) => updateSettings({ slots })}
              />
            </Row>
            <Row label="Prima oră începe la" hint="Toate clasele încep la aceeași oră">
              <Input
                type="time"
                aria-label="Prima oră începe la"
                className="w-32"
                value={settings.startTime}
                onChange={(e) => e.target.value && updateSettings({ startTime: e.target.value })}
              />
            </Row>
            <Row label="Pauza mare după ora" hint="0 înseamnă fără pauză mare">
              <NumberStepper
                label="pauza mare după ora"
                value={settings.longBreakAfter}
                min={0}
                max={settings.slots - 1}
                onChange={(longBreakAfter) => updateSettings({ longBreakAfter })}
              />
            </Row>
          </section>

          <section className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() =>
                downloadBlob(
                  new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
                  "orarul-scolii-copie.json",
                )
              }
            >
              <Download /> Descarcă o copie a datelor
            </Button>
            <Button variant="outline" onClick={() => fileInput.current?.click()}>
              <Upload /> Încarcă o copie
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              aria-label="Alege copia datelor"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void openBackup(file);
                e.target.value = "";
              }}
            />
            {!isEmpty && (
              <Button
                variant="ghost"
                className="text-destructive"
                onClick={() => replaceWith(EMPTY_DATA, "Ai pornit de la zero.")}
              >
                Șterge tot
              </Button>
            )}
          </section>
        </div>

        <section className="h-fit rounded-lg border bg-card p-5">
          <h2 className="font-semibold">Programul unei zile</h2>
          <ol className="mt-3 space-y-1.5">
            {Array.from({ length: settings.slots }, (_, s) => (
              <li
                key={s}
                className="flex justify-between rounded-md bg-muted px-3 py-1.5 text-sm tabular-nums"
              >
                <span className="text-muted-foreground">Ora {s + 1}</span>
                <span className="font-medium">{slotLabel(settings, s)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
