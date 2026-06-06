"use client";

import * as React from "react";
import type { DualSenseInput } from "@ds5/protocol";
import { useController } from "./use-controller";

/**
 * Poll the live input snapshot at animation-frame cadence. Only runs while
 * `active` is true (i.e. the monitor is visible), so the rest of the app never
 * re-renders on the input stream.
 */
export function useInputSnapshot(active: boolean): DualSenseInput | null {
  const { getInput } = useController();
  const [snapshot, setSnapshot] = React.useState<DualSenseInput | null>(() => getInput());

  React.useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      setSnapshot(getInput());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, getInput]);

  return snapshot;
}
