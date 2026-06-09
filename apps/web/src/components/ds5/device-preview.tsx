"use client";

import * as React from "react";
import { motion } from "motion/react";
import { MicLed } from "@ds5/protocol";
import { hsvToRgb, rgbCss } from "@/lib/ds5/color";
import { triggerIntensity } from "@/lib/ds5/trigger-intensity";
import { useInputSnapshot } from "@/lib/ds5/use-input-snapshot";
import type { Profile } from "@/lib/ds5/profile";
import { cn } from "@/lib/utils";

/** Local rainbow hue so the on-screen lightbar matches rainbow mode. */
function useDisplayColor(profile: Profile) {
  const [hue, setHue] = React.useState(0);
  const rainbow = profile.lightbar.mode === "rainbow";
  React.useEffect(() => {
    if (!rainbow) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setHue((h) => (h + (20 + profile.lightbar.speed * 200) * dt) % 360);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rainbow, profile.lightbar.speed]);

  const base = rainbow ? hsvToRgb(hue, 1, 1) : profile.lightbar.color;
  const b = 0.25 + profile.lightbar.brightness * 0.75; // keep the preview legible
  return { r: base.r * b, g: base.g * b, b: base.b * b };
}

function TriggerMeter({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative h-16 w-2 overflow-hidden rounded-full bg-foreground/8">
        <motion.div
          className="absolute inset-x-0 bottom-0 rounded-full bg-foreground/70"
          initial={false}
          animate={{ height: `${value * 100}%` }}
          transition={{ type: "spring", stiffness: 220, damping: 28 }}
        />
      </div>
      <span className="text-[10px] font-medium text-muted-foreground">{label}</span>
    </div>
  );
}

export function DevicePreview({ profile, connected }: { profile: Profile; connected: boolean }) {
  const color = useDisplayColor(profile);
  const css = rgbCss(color);
  const micOn = profile.micLed !== MicLed.Off;
  const micPulse = profile.micLed === MicLed.Pulse;
  // When lighting is released, the LEDs are the game's to drive — show the
  // designed state dimmed so the preview doesn't imply we're enforcing it.
  const released = profile.lockLighting === false;

  // Poll the live input ref locally (only while connected) so the input stream
  // re-renders this small component, not the whole app.
  const liveInput = useInputSnapshot(connected);

  // When connected, the meters show the real trigger pull ("throttle status").
  // When previewing, they show the configured effect's intensity instead.
  const l2 = connected && liveInput ? liveInput.leftTrigger.value : triggerIntensity(profile.triggerLeft);
  const r2 = connected && liveInput ? liveInput.rightTrigger.value : triggerIntensity(profile.triggerRight);

  return (
    <div className="surface relative overflow-hidden rounded-xl p-5">
      <div className="flex items-center justify-between">
        <span className="eyebrow">Live preview</span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-[11px] font-medium",
            connected ? "text-emerald-400" : "text-muted-foreground",
          )}
        >
          <span className={cn("size-1.5 rounded-full", connected ? "bg-emerald-400" : "bg-muted-foreground/60")} />
          {connected ? "Live" : "Preview"}
        </span>
      </div>

      <div className="mt-5 flex items-end justify-center gap-5">
        <TriggerMeter label="L2" value={l2} />

        {/* Signature lightbar element — designed state, dimmed when released. */}
        <div className="flex flex-1 flex-col items-center gap-2">
          <div
            className={cn(
              "flex w-full flex-col items-center gap-3 transition-opacity duration-300",
              released && "opacity-30",
            )}
          >
          {/* Player LED dots */}
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => {
              const on = (profile.playerLeds.mask & (1 << i)) !== 0;
              return (
                <span
                  key={i}
                  className={cn(
                    "h-1.5 w-3 rounded-full transition-all duration-300",
                    on ? "bg-foreground shadow-[0_0_8px] shadow-foreground/40" : "bg-foreground/12",
                  )}
                />
              );
            })}
          </div>

          {/* Mic dot */}
          <motion.span
            className="size-1.5 rounded-full"
            style={{ background: micOn ? "rgb(255 140 70)" : "var(--muted-foreground)" }}
            animate={micPulse ? { opacity: [1, 0.25, 1] } : { opacity: micOn ? 1 : 0.3 }}
            transition={micPulse ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
          />

          {/* The lightbar */}
          <div className="relative mt-1 w-full max-w-[180px]">
            <motion.div
              aria-hidden
              className="pointer-events-none absolute -inset-x-4 -inset-y-6 -z-10 rounded-full blur-2xl"
              animate={{ opacity: connected ? [0.55, 0.8, 0.55] : 0.4 }}
              transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
              style={{ background: `radial-gradient(60% 100% at 50% 50%, ${rgbCss(color, 0.9)}, transparent 75%)` }}
            />
            <div
              className="h-2.5 w-full rounded-full transition-colors duration-500"
              style={{
                background: `linear-gradient(90deg, ${rgbCss(color, 0.85)}, ${css}, ${rgbCss(color, 0.85)})`,
                boxShadow: `0 0 16px 1px ${rgbCss(color, 0.55)}`,
              }}
            />
          </div>
          </div>

          {released ? (
            <span className="text-[10px] font-medium text-muted-foreground">Released to game</span>
          ) : null}
        </div>

        <TriggerMeter label="R2" value={r2} />
      </div>
    </div>
  );
}
