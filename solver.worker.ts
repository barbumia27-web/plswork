import { solve, type SolverInput, type SolverResult } from "./solver";

// Rulează generatorul pe un fir separat, ca pagina să nu se blocheze.
export interface WorkerRequest {
  input: SolverInput;
  seconds: number;
  seed: number;
}

export type WorkerReply =
  | { type: "progress"; progress: number; hard: number }
  | { type: "done"; result: SolverResult }
  | { type: "error"; message: string };

const send = (message: WorkerReply) => self.postMessage(message);

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { input, seconds, seed } = event.data;
  try {
    const result = solve(input, {
      seconds,
      seed,
      onProgress: (progress, hard) => send({ type: "progress", progress, hard }),
    });
    send({ type: "done", result });
  } catch (error) {
    send({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
