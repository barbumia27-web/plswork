import { HOMEROOM, SUBJECTS } from "./types";

const CLASSES = [
  "bg-pastel-1",
  "bg-pastel-2",
  "bg-pastel-3",
  "bg-pastel-4",
  "bg-pastel-5",
  "bg-pastel-6",
  "bg-pastel-7",
  "bg-pastel-8",
];

/** Aceleași culori ca --pastel-1..8 din styles.css, pentru PDF. */
const RGB: [number, number, number][] = [
  [255, 223, 217],
  [214, 230, 251],
  [211, 240, 228],
  [231, 222, 250],
  [253, 234, 196],
  [249, 217, 234],
  [223, 240, 201],
  [205, 237, 241],
];

function colorIndex(subject: string) {
  if (subject === HOMEROOM) return 7;
  const known = SUBJECTS.indexOf(subject);
  if (known >= 0) return known % CLASSES.length;
  return [...subject].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % CLASSES.length;
}

export const subjectClass = (subject: string) => CLASSES[colorIndex(subject)] ?? "bg-pastel-1";
export const subjectRgb = (subject: string) => RGB[colorIndex(subject)] ?? [255, 255, 255];
