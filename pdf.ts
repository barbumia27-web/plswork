import { jsPDF } from "jspdf";
import autoTable, { type CellDef, type RowInput } from "jspdf-autotable";
import { subjectRgb } from "./subject-colors";
import { teacherCodes } from "./timetable";
import {
  DAYS,
  HOMEROOM,
  romanGrade,
  shortSubject,
  slotLabel,
  type Entry,
  type Timetable,
} from "./types";

export type PdfSection = "profesori" | "zile" | "laboratoare" | "clase" | "fise";

const INK: [number, number, number] = [38, 52, 66];
const HEAD: [number, number, number] = [221, 236, 239];
const LINE: [number, number, number] = [170, 185, 194];
const LAB: [number, number, number] = [190, 215, 248];
const GROUPS: [number, number, number] = [250, 205, 205];
const GAP: [number, number, number] = [178, 224, 190];
const MARGIN = 10;
const FONT = "FiraSansCondensed";

async function loadFont(doc: jsPDF, file: string, style: "normal" | "bold") {
  const response = await fetch(`/fonts/${file}`);
  if (!response.ok) throw new Error(`Fontul ${file} nu s-a încărcat`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  doc.addFileToVFS(file, btoa(binary));
  doc.addFont(file, FONT, style);
}

export async function createPdf(t: Timetable, sections: PdfSection[]): Promise<Blob> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  await loadFont(doc, "FiraSansCondensed-Regular.ttf", "normal");
  await loadFont(doc, "FiraSansCondensed-SemiBold.ttf", "bold");

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const slots = Array.from({ length: t.settings.slots }, (_, s) => s);
  const codes = teacherCodes(t);
  const classById = new Map(t.classes.map((c) => [c.id, c]));
  const teacherById = new Map(t.teachers.map((x) => [x.id, x.name]));
  const code = (e: Entry) => `${shortSubject(e.subject)}(${codes.get(e.teacherId) ?? "?"})`;
  const cell = (list: Entry[], day: number, slot: number) =>
    list.filter((e) => e.day === day && e.slot === slot);
  const classKey = (e: Entry) => `${e.classId}|${e.day}|${e.slot}`;
  const perCell = new Map<string, number>();
  for (const e of t.entries) perCell.set(classKey(e), (perCell.get(classKey(e)) ?? 0) + 1);
  const isGroup = (e: Entry) => (perCell.get(classKey(e)) ?? 0) > 1;

  let firstPage = true;
  const page = (title: string, subtitle = "") => {
    if (!firstPage) doc.addPage();
    firstPage = false;
    doc.setTextColor(...INK);
    doc.setFont(FONT, "bold");
    doc.setFontSize(15);
    doc.text(title, MARGIN, 15);
    doc.setFont(FONT, "normal");
    doc.setFontSize(9);
    if (subtitle) doc.text(subtitle, MARGIN, 20.5);
    const school = [t.settings.schoolName, t.settings.year].filter(Boolean).join(" · ");
    doc.text(school, width - MARGIN, 15, { align: "right" });
  };

  const base = {
    theme: "grid" as const,
    margin: { left: MARGIN, right: MARGIN, bottom: 12, top: 12 },
    styles: {
      font: FONT,
      textColor: INK,
      lineColor: LINE,
      lineWidth: 0.15,
      halign: "center" as const,
      valign: "middle" as const,
    },
    headStyles: { fillColor: HEAD, textColor: INK, fontStyle: "bold" as const },
  };

  /** Toți profesorii pe un singur tabel: zile × ore, ca în orarul din cancelarie. */
  const allTeachers = () => {
    page("Orarul profesorilor");
    const size = Math.max(3, Math.min(6.5, (height - 44) / Math.max(1, t.teachers.length)));
    const fontSize = Math.min(8, size * 1.75);
    const body: RowInput[] = t.teachers.map((teacher, i) => {
      const own = t.entries.filter((e) => e.teacherId === teacher.id);
      const subject = own.find((e) => e.subject !== HOMEROOM)?.subject ?? "";
      const cells = DAYS.flatMap((_, d) => {
        const used = own.filter((e) => e.day === d).map((e) => e.slot);
        return slots.map((s): CellDef => {
          const here = cell(own, d, s);
          const first = here[0];
          const line = s === 0 ? { left: 0.6, top: 0.15, right: 0.15, bottom: 0.15 } : 0.15;
          if (!first) {
            const gap = s > Math.min(...used) && s < Math.max(...used);
            return { content: "", styles: { lineWidth: line, ...(gap && { fillColor: GAP }) } };
          }
          const fill = isGroup(first) ? GROUPS : first.usesLab ? LAB : null;
          return {
            content: here.map((e) => classById.get(e.classId)?.name ?? "").join("/"),
            styles: {
              lineWidth: line,
              fontStyle: "bold",
              ...(fill && { fillColor: fill }),
            },
          };
        });
      });
      return [
        String(i + 1),
        {
          content: teacher.name,
          styles: {
            halign: "left",
            fontStyle: "bold",
            ...(subject && { fillColor: subjectRgb(subject) }),
          },
        },
        ...cells,
        String(own.length),
        {
          content: subject ? `${shortSubject(subject)}(${codes.get(teacher.id) ?? ""})` : "",
          styles: { halign: "left" },
        },
      ];
    });
    const [startHour = 8] = t.settings.startTime.split(":").map(Number);
    autoTable(doc, {
      ...base,
      startY: 20,
      styles: {
        ...base.styles,
        fontSize,
        cellPadding: { horizontal: 0.4, vertical: 0.2 },
        minCellHeight: size,
        overflow: "hidden",
      },
      head: [
        [
          { content: "Nr.", rowSpan: 2 },
          { content: "Nume și prenume", rowSpan: 2 },
          ...DAYS.map((d) => ({ content: d, colSpan: slots.length })),
          { content: "Ore", rowSpan: 2 },
          { content: "Materia", rowSpan: 2 },
        ],
        DAYS.flatMap(() => slots.map((s) => String(startHour + s))),
      ],
      body,
      columnStyles: {
        0: { cellWidth: 6 },
        1: { cellWidth: 38 },
        [2 + DAYS.length * slots.length]: { cellWidth: 7 },
        [3 + DAYS.length * slots.length]: { cellWidth: 19 },
      },
    });
    let x = MARGIN;
    doc.setFontSize(8);
    for (const [color, label] of [
      [GROUPS, "clasă pe grupe"],
      [LAB, "oră în laborator"],
      [GAP, "fereastră"],
    ] as const) {
      doc.setFillColor(...color);
      doc.rect(x, height - 9.5, 5, 3, "F");
      doc.text(label, x + 6.5, height - 7);
      x += 36;
    }
  };

  /** Câte o pagină pentru fiecare zi, cu toate clasele. */
  const classesByDay = () => {
    DAYS.forEach((day, d) => {
      page(`Orar ${day.toLocaleLowerCase("ro")}`, "Toate clasele");
      const rows = t.classes.map((c) => {
        const grade = Number.parseInt(c.name, 10);
        return { c, grade, letter: c.name.slice(String(grade).length) };
      });
      const body: RowInput[] = rows.map(({ c, grade, letter }, i) => {
        const own = t.entries.filter((e) => e.classId === c.id);
        const start = rows[i - 1]?.grade !== grade;
        return [
          ...(start
            ? [
                {
                  content: romanGrade(grade),
                  rowSpan: rows.filter((r) => r.grade === grade).length,
                  styles: { fontStyle: "bold" as const, fontSize: 11, fillColor: HEAD },
                },
              ]
            : []),
          { content: letter, styles: { fontStyle: "bold" as const } },
          ...slots.map((s): CellDef => {
            const here = cell(own, d, s);
            const first = here[0];
            return {
              content: here.map(code).join(" / "),
              styles: first ? { fillColor: subjectRgb(first.subject) } : {},
            };
          }),
        ];
      });
      const rowHeight = Math.max(5, Math.min(9, (height - 46) / Math.max(1, rows.length)));
      autoTable(doc, {
        ...base,
        startY: 25,
        styles: { ...base.styles, fontSize: 8.5, cellPadding: 0.6, minCellHeight: rowHeight },
        head: [[{ content: "Clasa", colSpan: 2 }, ...slots.map((s) => slotLabel(t.settings, s))]],
        body,
        columnStyles: { 0: { cellWidth: 13 }, 1: { cellWidth: 8 } },
      });
    });
  };

  /** Un tabel ore × zile pentru o clasă, un profesor sau un laborator. */
  const week = (title: string, subtitle: string, own: Entry[], text: (list: Entry[]) => string) => {
    page(title, subtitle);
    autoTable(doc, {
      ...base,
      startY: 26,
      styles: { ...base.styles, fontSize: 11, cellPadding: 1.5, minCellHeight: 19 },
      headStyles: { ...base.headStyles, minCellHeight: 9 },
      head: [["Ora", ...DAYS]],
      body: slots.map((s) => [
        { content: slotLabel(t.settings, s), styles: { fillColor: HEAD, fontStyle: "bold" } },
        ...DAYS.map((_, d): CellDef => {
          const here = cell(own, d, s);
          const first = here[0];
          return {
            content: text(here),
            styles: first ? { fillColor: subjectRgb(first.subject) } : {},
          };
        }),
      ]),
      columnStyles: { 0: { cellWidth: 27 } },
    });
  };

  const labName = (e: Entry) => (e.lab ? ` · Lab ${e.lab}` : "");
  const teacherOf = (e: Entry) => teacherById.get(e.teacherId) ?? "";
  const classOf = (e: Entry) => classById.get(e.classId)?.name ?? "";

  for (const section of sections) {
    if (section === "profesori") allTeachers();
    if (section === "zile") classesByDay();
    if (section === "laboratoare")
      for (let n = 1; n <= t.settings.labs; n++)
        week(
          `Laboratorul de informatică ${n}`,
          "",
          t.entries.filter((e) => e.lab === n),
          (list) => list.map((e) => `${classOf(e)}\n${e.subject}\n${teacherOf(e)}`).join("\n"),
        );
    if (section === "clase")
      for (const c of t.classes)
        week(
          `Clasa ${c.name}`,
          c.profile,
          t.entries.filter((e) => e.classId === c.id),
          (list) => list.map((e) => `${e.subject}${labName(e)}\n${teacherOf(e)}`).join("\n"),
        );
    if (section === "fise")
      for (const teacher of t.teachers)
        week(
          teacher.name,
          "Orar individual",
          t.entries.filter((e) => e.teacherId === teacher.id),
          (list) => list.map((e) => `${classOf(e)}\n${e.subject}${labName(e)}`).join("\n"),
        );
  }

  const count = doc.getNumberOfPages();
  doc.setFont(FONT, "normal");
  doc.setFontSize(8);
  for (let i = 1; i <= count; i++) {
    doc.setPage(i);
    doc.text(`${i} / ${count}`, width - MARGIN, height - 7, { align: "right" });
  }
  return doc.output("blob");
}
