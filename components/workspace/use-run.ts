"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const newId = () => crypto.randomUUID().replaceAll("-", "");

type Saved = { id: string; running: boolean };

/**
 * A run that survives navigation between sidebar tabs.
 *
 * The workspace tools stream their progress over /api/stream keyed by a run id,
 * and the bus keeps each run's event log for two hours, replaying it whenever a
 * client (re)connects. So the one thing needed to rebuild a run after its tab
 * unmounts is the run id — the steps, proof lines, verdict and patch all come
 * back from the replayed history.
 *
 * Holding the run id (and whether it is still running) in sessionStorage means
 * leaving the Repositories tab and coming back reconnects to the same run and
 * replays everything, instead of resetting to an empty panel while the run
 * keeps going on the server. Each tool passes its own storageKey so their runs
 * do not collide.
 */
export function useRun(storageKey: string) {
  const [runId, setRunId] = useState<string | null>(null);
  const [running, setRunningState] = useState(false);
  const idRef = useRef<string | null>(null);

  const save = useCallback(
    (id: string, isRunning: boolean) => {
      idRef.current = id;
      try {
        window.sessionStorage.setItem(
          storageKey,
          JSON.stringify({ id, running: isRunning } satisfies Saved),
        );
      } catch {
        // sessionStorage can be unavailable (private mode); the run still
        // works, it just will not survive a tab switch.
      }
    },
    [storageKey],
  );

  // Restore the last run for this tool, or mint a fresh id on first visit.
  useEffect(() => {
    let saved: Saved | null = null;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      saved = raw ? (JSON.parse(raw) as Saved) : null;
    } catch {
      saved = null;
    }
    const id = saved?.id ?? newId();
    idRef.current = id;
    setRunId(id);
    setRunningState(Boolean(saved?.running));
    if (!saved?.id) save(id, false);
  }, [storageKey, save]);

  // Begin a fresh run: a new id with its own clean event history, marked
  // running, and remembered so the next mount reconnects to it.
  const beginRun = useCallback(() => {
    const id = newId();
    setRunId(id);
    setRunningState(true);
    save(id, true);
    return id;
  }, [save]);

  const setRunning = useCallback(
    (isRunning: boolean) => {
      setRunningState(isRunning);
      if (idRef.current) save(idRef.current, isRunning);
    },
    [save],
  );

  return { runId, running, beginRun, setRunning };
}
