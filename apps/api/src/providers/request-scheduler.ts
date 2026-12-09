import type { ProviderOutcome } from "./client.js";

interface SchedulerClock {
  now: () => number;
  wait: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export interface RequestScheduler {
  run(
    timeoutMs: number,
    start: (remainingMs: number) => Promise<ProviderOutcome>,
    canStart?: () => boolean,
  ): Promise<ProviderOutcome>;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal?.addEventListener("abort", finish, { once: true });
    if (signal?.aborted) finish();
  });
}

/** Serializa solo los inicios, no las respuestas; no reserva huecos futuros. */
export function createRequestScheduler(clock: SchedulerClock = {
  now: () => performance.now(),
  wait,
}): RequestScheduler {
  let lastStart: number | undefined;
  let tail = Promise.resolve();

  return {
    run(timeoutMs, start, canStart = () => true) {
      const deadlineAt = clock.now() + timeoutMs;
      const previous = tail;
      let release!: () => void;
      tail = new Promise<void>((resolve) => { release = resolve; });
      const waiting = new AbortController();
      let expired = false;
      const timeout: ProviderOutcome = { kind: "unavailable", reason: "timeout" };
      // Cada llamador vence por separado, aunque aun no sea cabeza de la cola.
      const expiry = new Promise<ProviderOutcome>((resolve) => {
        void clock.wait(Math.max(0, timeoutMs), waiting.signal).then(() => {
          if (waiting.signal.aborted) return;
          expired = true;
          waiting.abort();
          resolve(timeout);
        });
      });

      const queued = (async (): Promise<ProviderOutcome> => {
        await previous;
        try {
          for (;;) {
            const now = clock.now();
            // AbortSignal.timeout exige milisegundos enteros, sin ampliar el plazo.
            const remaining = Math.floor(deadlineAt - now);
            if (expired || remaining <= 0) return timeout;
            if (!canStart()) return { kind: "unavailable", reason: "provider-error" };

            const delay = lastStart === undefined ? 0 : lastStart + 1000 - now;
            if (delay > 0) {
              await clock.wait(Math.min(delay, remaining), waiting.signal);
              continue;
            }

            lastStart = now;
            waiting.abort();
            return start(remaining);
          }
        } finally {
          waiting.abort();
          // Vencer al llamador no libera su eslabon antes de que pase el anterior.
          release();
        }
      })();
      return Promise.race([queued, expiry]);
    },
  };
}

/** Una sola cuota por proceso, incluso con varias factorias o routers. */
export const openLibraryRequestScheduler = createRequestScheduler();
