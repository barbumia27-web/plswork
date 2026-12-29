import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { updateData } from "@/lib/orar/store";
import type { WorkerReply, WorkerRequest } from "@/lib/orar/solver.worker";
import { buildProblem, buildTimetable } from "@/lib/orar/timetable";
import type { AppData } from "@/lib/orar/types";

/** Pornește generatorul în fundal și salvează orarul când este gata. */
export function useGenerator() {
  const worker = useRef<Worker | null>(null);
  const [progress, setProgress] = useState<{ part: number; hard: number } | null>(null);

  const stop = () => {
    worker.current?.terminate();
    worker.current = null;
    setProgress(null);
  };
  useEffect(() => () => worker.current?.terminate(), []);

  const start = (data: AppData, seconds: number) => {
    stop();
    const fail = (message: string) => {
      console.error("Generarea a eșuat:", message);
      stop();
      toast.error("Orarul nu a putut fi generat. Încearcă din nou.");
    };
    const { input, info } = buildProblem(data);
    const w = new Worker(new URL("../../lib/orar/solver.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    setProgress({ part: 0, hard: 0 });
    w.onerror = (e) => fail(e.message);
    w.onmessage = ({ data: reply }: MessageEvent<WorkerReply>) => {
      if (reply.type === "progress") setProgress({ part: reply.progress, hard: reply.hard });
      if (reply.type === "error") fail(reply.message);
      if (reply.type === "done") {
        const timetable = buildTimetable(data, info, reply.result.placement);
        updateData((d) => ({ ...d, timetable }));
        stop();
      }
    };
    const request: WorkerRequest = { input, seconds, seed: Date.now() % 1_000_000 };
    w.postMessage(request);
  };

  return { progress, start, stop };
}
