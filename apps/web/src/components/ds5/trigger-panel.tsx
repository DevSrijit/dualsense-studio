"use client";

import * as React from "react";
import { motion } from "motion/react";
import { ChevronsLeftRight, ChevronsRightLeft } from "lucide-react";
import { PanelCard } from "./panel-card";
import { ParamSlider } from "./param-slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useController } from "@/lib/ds5/use-controller";
import {
  TRIGGER_PARAMS,
  TRIGGER_TYPES,
  ZONE_COUNT,
  defaultTriggerConfig,
  type TriggerConfig,
  type TriggerType,
} from "@/lib/ds5/trigger-config";
import { triggerZones } from "@/lib/ds5/trigger-zones";

type Side = "left" | "right";

// ── Zone visualizer strip ────────────────────────────────────────────────────

function ZoneStrip({ config }: { config: TriggerConfig }) {
  const zones = triggerZones(config);
  return (
    <div className="flex items-end gap-1" aria-hidden>
      {zones.map((v, i) => (
        <motion.div
          key={i}
          className="flex-1 rounded-sm bg-primary"
          initial={false}
          animate={{ height: 6 + v * 30, opacity: v > 0 ? 0.45 + v * 0.55 : 0.12 }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          style={{ background: v > 0 ? undefined : "var(--muted-foreground)" }}
        />
      ))}
    </div>
  );
}

// ── Custom per-zone editor ───────────────────────────────────────────────────
// Each of the 10 zones gets a small vertical slider + value label. Dragging
// vertically on a bar is the most natural interaction; we fall back to a click-
// anywhere-on-the-bar approach that maps the click position to 0–8.

function ZoneEditor({
  zones,
  onChange,
}: {
  zones: number[];
  onChange: (zones: number[]) => void;
}) {
  const setZone = (i: number, v: number) => {
    const next = [...zones];
    next[i] = Math.max(0, Math.min(8, Math.round(v)));
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {/* Vertical bar editor */}
      <div className="flex items-end gap-1.5">
        {Array.from({ length: ZONE_COUNT }, (_, i) => {
          const val = zones[i] ?? 0;
          const pct = (val / 8) * 100;
          return (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <span className="font-mono text-[9px] tabular-nums text-muted-foreground">
                {val}
              </span>
              <div
                className="relative h-16 w-full cursor-pointer overflow-hidden rounded-sm bg-foreground/8"
                onPointerDown={(e) => {
                  const el = e.currentTarget;
                  const update = (clientY: number) => {
                    const rect = el.getBoundingClientRect();
                    const frac = 1 - (clientY - rect.top) / rect.height;
                    setZone(i, Math.round(frac * 8));
                  };
                  update(e.clientY);
                  const onMove = (ev: PointerEvent) => update(ev.clientY);
                  const onUp = () => {
                    window.removeEventListener("pointermove", onMove);
                    window.removeEventListener("pointerup", onUp);
                  };
                  window.addEventListener("pointermove", onMove);
                  window.addEventListener("pointerup", onUp);
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
              >
                <motion.div
                  className="absolute inset-x-0 bottom-0 rounded-sm bg-primary"
                  animate={{ height: `${pct}%` }}
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              </div>
              <span className="font-mono text-[9px] text-muted-foreground/60">{i}</span>
            </div>
          );
        })}
      </div>

      {/* Quick-set buttons */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: "Clear", zones: Array(10).fill(0) },
          { label: "Feather", zones: [0, 0, 0, 0, 0, 0, 1, 1, 2, 2] },
          { label: "Light ramp", zones: [0, 0, 0, 1, 1, 2, 2, 3, 4, 5] },
          { label: "Full", zones: Array(10).fill(8) },
        ].map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onChange(preset.zones)}
            className="rounded-md border border-border/60 bg-muted/20 px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Main panel ───────────────────────────────────────────────────────────────

export function TriggerPanel({ side, index }: { side: Side; index?: number }) {
  const { profile, setProfile } = useController();
  const key = side === "left" ? "triggerLeft" : "triggerRight";
  const config = profile[key];

  const setConfig = (next: TriggerConfig) =>
    setProfile((p) => ({ ...p, [key]: next }));

  const setParam = (k: string, v: number) =>
    setConfig({ ...(config as unknown as Record<string, unknown>), [k]: v } as TriggerConfig);

  const meta = TRIGGER_TYPES.find((t) => t.type === config.type)!;
  // `custom` renders its own editor; all others use the param-slider list.
  const params = config.type === "custom" ? [] : TRIGGER_PARAMS[config.type];

  return (
    <PanelCard
      index={index}
      title={side === "left" ? "Left Trigger · L2" : "Right Trigger · R2"}
      description={meta.description}
      icon={
        side === "left" ? (
          <ChevronsRightLeft className="size-4" />
        ) : (
          <ChevronsLeftRight className="size-4" />
        )
      }
      action={
        <Select
          value={config.type}
          onValueChange={(v) => setConfig(defaultTriggerConfig(v as TriggerType))}
        >
          <SelectTrigger size="sm" className="w-[108px]">
            <SelectValue>
              {(value) => TRIGGER_TYPES.find((t) => t.type === value)?.label ?? meta.label}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {TRIGGER_TYPES.map((t) => (
              <SelectItem key={t.type} value={t.type}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      <div className="space-y-5">
        {/* Zone visualizer (read-only strip) */}
        <div className="rounded-xl bg-muted/30 p-3 ring-1 ring-inset ring-border/50">
          <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>Released</span>
            <span>Pressed</span>
          </div>
          <ZoneStrip config={config} />
        </div>

        {/* Custom: per-zone drag editor */}
        {config.type === "custom" ? (
          <ZoneEditor
            zones={config.zones}
            onChange={(zones) => setConfig({ type: "custom", zones })}
          />
        ) : params.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted-foreground">
            No resistance — the trigger behaves normally.
          </p>
        ) : (
          <div className="space-y-4">
            {params.map((p) => (
              <ParamSlider
                key={p.key}
                label={p.label}
                hint={p.hint}
                min={p.min}
                max={p.max}
                step={p.step}
                value={(config as unknown as Record<string, number>)[p.key] ?? p.min}
                onChange={(v) => setParam(p.key, v)}
              />
            ))}
          </div>
        )}
      </div>
    </PanelCard>
  );
}
