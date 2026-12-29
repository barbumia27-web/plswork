import { useSyncExternalStore } from "react";
import { EMPTY_DATA, appDataSchema, type AppData, type Settings, type Teacher } from "./types";

// Datele stau în memoria browserului (localStorage), deci nu este nevoie de cont.
const KEY = "orar-date-v1";

interface Snapshot {
  ready: boolean;
  saveFailed: boolean;
  data: AppData;
}

const INITIAL: Snapshot = { ready: false, saveFailed: false, data: EMPTY_DATA };
let snapshot = INITIAL;
const listeners = new Set<() => void>();

function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((l) => l());
}

function read(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = appDataSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    // Păstrăm datele ilizibile separat, ca să nu fie suprascrise.
    localStorage.setItem(`${KEY}-nerecunoscut`, raw);
  } catch (error) {
    console.error("Datele salvate nu au putut fi citite", error);
  }
  return EMPTY_DATA;
}

/** Se apelează o singură dată, în browser, când pornește aplicația. */
export function startStore() {
  publish({ ...snapshot, ready: true, data: read() });
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) publish({ ...snapshot, data: read() });
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function updateData(change: (data: AppData) => AppData) {
  const data = change(snapshot.data);
  let saveFailed = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    saveFailed = true;
  }
  publish({ ...snapshot, data, saveFailed });
}

export const updateSettings = (patch: Partial<Settings>) =>
  updateData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

export const updateTeacher = (id: string, patch: Partial<Teacher>) =>
  updateData((d) => ({
    ...d,
    teachers: d.teachers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
  }));

/** Șterge profesorul; clasele la care era al doilea rămân fără grupe. */
export const removeTeacher = (id: string) =>
  updateData((d) => ({
    ...d,
    teachers: d.teachers
      .filter((t) => t.id !== id)
      .map((t) => ({
        ...t,
        assignments: t.assignments.map((a) =>
          a.partner?.teacherId === id ? { ...a, partner: null } : a,
        ),
      })),
  }));

/** Șterge clasa împreună cu orele și dirigenția legate de ea. */
export const removeClass = (id: string) =>
  updateData((d) => ({
    ...d,
    classes: d.classes.filter((c) => c.id !== id),
    teachers: d.teachers.map((t) => ({
      ...t,
      homeroomClassId: t.homeroomClassId === id ? null : t.homeroomClassId,
      assignments: t.assignments.filter((a) => a.classId !== id),
    })),
  }));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useStore = () =>
  useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => INITIAL,
  );
