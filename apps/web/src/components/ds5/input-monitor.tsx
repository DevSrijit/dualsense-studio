"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Gamepad2 } from "lucide-react";
import type { ButtonState, StickState } from "@ds5/protocol";
import { PanelCard } from "./panel-card";
import { useInputSnapshot } from "@/lib/ds5/use-input-snapshot";
import { useController } from "@/lib/ds5/use-controller";
import { cn } from "@/lib/utils";

const EMPTY_STICK: StickState = { x: 0, y: 0, pressed: false };

function StickPad({ stick, label }: { stick: StickState; label: string }) {
  const left = 50 + stick.x * 42;
  const top = 50 + stick.y * 42;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative aspect-square w-full max-w-[150px] rounded-full border border-border/70 bg-muted/20">
        <div className="absolute inset-1/2 h-px w-1/2 -translate-x-1/2 -translate-y-1/2 bg-border/60" />
        <div className="absolute inset-1/2 h-1/2 w-px -translate-x-1/2 -translate-y-1/2 bg-border/60" />
        <div className="absolute left-1/2 top-1/2 size-[68%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-border/40" />
        <motion.div
          className={cn(
            "absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background",
            stick.pressed ? "bg-primary shadow-[0_0_14px_2px] shadow-primary/50" : "bg-foreground",
          )}
          animate={{ left: `${left}%`, top: `${top}%` }}
          transition={{ type: "spring", stiffness: 500, damping: 32, mass: 0.4 }}
        />
      </div>
      <div className="flex items-center gap-1.5 text-xs">
        <span className="text-muted-foreground">{label}</span>
        {stick.pressed ? <span className="font-medium text-primary">· press</span> : null}
      </div>
      <span className="font-mono text-[10px] tabular-nums text-muted-foreground/70">
        {stick.x.toFixed(2)}, {stick.y.toFixed(2)}
      </span>
    </div>
  );
}

function Chip({ on, children, className }: { on: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex h-9 items-center justify-center rounded-lg border text-xs font-medium transition-colors duration-75",
        on
          ? "border-primary/50 bg-primary/20 text-primary"
          : "border-border/60 bg-muted/20 text-muted-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
}

function TriggerBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-muted-foreground">
          {label}
          {value >= 0.99 ? <span className="ml-1 text-primary">· max</span> : null}
        </span>
        <span className="font-mono text-xs tabular-nums">{Math.round(value * 100)}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-75"
          style={{ width: `${value * 100}%` }}
        />
      </div>
    </div>
  );
}

function MotionRow({ label, value }: { label: string; value: number }) {
  const n = Math.max(-1, Math.min(1, value / 32768));
  const pct = Math.abs(n) * 50;
  return (
    <div className="flex items-center gap-2">
      <span className="w-3 font-mono text-[10px] text-muted-foreground">{label}</span>
      <div className="relative h-1.5 flex-1 rounded-full bg-foreground/10">
        <div className="absolute left-1/2 top-0 h-full w-px bg-border" />
        <div
          className="absolute top-0 h-full rounded-full bg-primary/80"
          style={n >= 0 ? { left: "50%", width: `${pct}%` } : { right: "50%", width: `${pct}%` }}
        />
      </div>
      <span className="w-12 text-right font-mono text-[10px] tabular-nums text-muted-foreground/70">
        {value}
      </span>
    </div>
  );
}

const FACE: { key: keyof ButtonState; label: string }[] = [
  { key: "triangle", label: "△" },
  { key: "circle", label: "○" },
  { key: "cross", label: "✕" },
  { key: "square", label: "▢" },
];

export function InputMonitor({ active }: { active: boolean }) {
  const { setInputMonitoring } = useController();

  // Turn on input reading only while this monitor is mounted/visible, then turn
  // it back off so it never contends with output writes on the Studio tab.
  React.useEffect(() => {
    if (!active) return;
    setInputMonitoring(true);
    return () => setInputMonitoring(false);
  }, [active, setInputMonitoring]);

  const input = useInputSnapshot(active);

  if (!input) {
    return (
      <div className="surface flex flex-col items-center justify-center gap-3 rounded-xl py-16 text-center">
        <Gamepad2 className="size-8 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">
          Connect your controller to see live input.
        </p>
      </div>
    );
  }

  const b = input.buttons;
  const touches = input.touches.filter((t) => t.active);

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <PanelCard title="Sticks" description="Analog position · click to press (L3/R3)" index={0}>
        <div className="grid grid-cols-2 gap-4">
          <StickPad stick={input.leftStick ?? EMPTY_STICK} label="Left" />
          <StickPad stick={input.rightStick ?? EMPTY_STICK} label="Right" />
        </div>
      </PanelCard>

      <PanelCard title="Triggers & Bumpers" description="Analog L2/R2 and the shoulder buttons" index={1}>
        <div className="space-y-4">
          <TriggerBar label="L2" value={input.leftTrigger.value} />
          <TriggerBar label="R2" value={input.rightTrigger.value} />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Chip on={b.l1}>L1</Chip>
            <Chip on={b.r1}>R1</Chip>
          </div>
        </div>
      </PanelCard>

      <PanelCard title="Buttons" description="Face, D-pad & system buttons" index={2}>
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {FACE.map((f) => (
              <Chip key={f.key} on={b[f.key]} className="text-base">
                {f.label}
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            <Chip on={b.up}>↑</Chip>
            <Chip on={b.down}>↓</Chip>
            <Chip on={b.left}>←</Chip>
            <Chip on={b.right}>→</Chip>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <Chip on={b.create}>Create</Chip>
            <Chip on={b.ps}>PS</Chip>
            <Chip on={b.options}>Options</Chip>
            <Chip on={b.touchpad}>Touchpad</Chip>
            <Chip on={b.mute}>Mute</Chip>
            <Chip on={b.l3 || b.r3}>L3 / R3</Chip>
          </div>
        </div>
      </PanelCard>

      <div className="space-y-3">
        <PanelCard title="Touchpad" description="Up to two contact points" index={3}>
          <div className="relative aspect-[1920/1080] w-full overflow-hidden rounded-lg border border-border/70 bg-muted/20">
            {touches.length === 0 ? (
              <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground/50">
                Touch the pad
              </span>
            ) : (
              touches.map((t) => (
                <motion.div
                  key={t.id}
                  className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/30 ring-2 ring-primary"
                  animate={{ left: `${t.x * 100}%`, top: `${t.y * 100}%` }}
                  transition={{ type: "spring", stiffness: 600, damping: 35, mass: 0.3 }}
                />
              ))
            )}
          </div>
        </PanelCard>

        <PanelCard title="Motion" description="Gyroscope & accelerometer" index={4}>
          <div className="grid grid-cols-2 gap-x-5 gap-y-2">
            <div className="space-y-2">
              <span className="eyebrow">Gyro</span>
              <MotionRow label="X" value={input.gyro.x} />
              <MotionRow label="Y" value={input.gyro.y} />
              <MotionRow label="Z" value={input.gyro.z} />
            </div>
            <div className="space-y-2">
              <span className="eyebrow">Accel</span>
              <MotionRow label="X" value={input.accel.x} />
              <MotionRow label="Y" value={input.accel.y} />
              <MotionRow label="Z" value={input.accel.z} />
            </div>
          </div>
        </PanelCard>
      </div>
    </div>
  );
}
