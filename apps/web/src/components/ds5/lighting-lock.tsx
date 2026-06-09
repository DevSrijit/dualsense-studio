"use client";

import { motion } from "motion/react";
import { Lock, Unlock } from "lucide-react";
import { useController } from "@/lib/ds5/use-controller";
import { cn } from "@/lib/utils";

/**
 * Override lock for the lightbar / player / mic LEDs. When on, the app asserts
 * this profile's lighting every frame so a running game (Forza, etc.) can't
 * repaint it. When off, the LEDs are released back to the game.
 */
export function LightingLock() {
  const { profile, update } = useController();
  const locked = profile.lockLighting !== false;

  return (
    <div
      className={cn(
        "surface flex items-center gap-3.5 rounded-xl px-4 py-3.5 transition-colors",
        locked && "border-primary/30",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
          locked ? "bg-primary/15 text-primary" : "bg-muted/40 text-muted-foreground",
        )}
      >
        {locked ? <Lock className="size-4" /> : <Unlock className="size-4" />}
      </span>

      <div className="min-w-0 flex-1">
        <h3 className="text-[13px] font-semibold leading-tight">Override game lighting</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          {locked
            ? "Locked — games like Forza can't change your lightbar or player LEDs."
            : "Off — games are free to control the lightbar and player LEDs."}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={locked}
        aria-label="Override game lighting"
        onClick={() => update("lockLighting", !locked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full p-0.5 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          locked ? "bg-primary" : "bg-muted-foreground/30",
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 34 }}
          className={cn(
            "block size-5 rounded-full bg-white shadow-sm",
            locked ? "ml-auto" : "ml-0",
          )}
        />
      </button>
    </div>
  );
}
