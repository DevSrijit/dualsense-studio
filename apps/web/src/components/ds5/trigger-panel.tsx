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
  defaultTriggerConfig,
  type TriggerConfig,
  type TriggerType,
} from "@/lib/ds5/trigger-config";
import { triggerZones } from "@/lib/ds5/trigger-zones";

type Side = "left" | "right";

function ZoneStrip({ config }: { config: TriggerConfig }) {
  const zones = triggerZones(config);
  return (
    <div className="flex items-end gap-1" aria-hidden>
      {zones.map((v, i) => (
        <motion.div
          key={i}
          className="flex-1 rounded-sm bg-primary"
          initial={false}
          animate={{
            height: 6 + v * 30,
            opacity: v > 0 ? 0.45 + v * 0.55 : 0.12,
          }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          style={{ background: v > 0 ? undefined : "var(--muted-foreground)" }}
        />
      ))}
    </div>
  );
}

export function TriggerPanel({ side, index }: { side: Side; index?: number }) {
  const { profile, setProfile } = useController();
  const key = side === "left" ? "triggerLeft" : "triggerRight";
  const config = profile[key];

  const setConfig = (next: TriggerConfig) => setProfile((p) => ({ ...p, [key]: next }));
  const setParam = (k: string, v: number) =>
    setConfig({ ...(config as unknown as Record<string, unknown>), [k]: v } as TriggerConfig);

  const meta = TRIGGER_TYPES.find((t) => t.type === config.type)!;
  const params = TRIGGER_PARAMS[config.type];

  return (
    <PanelCard
      index={index}
      title={side === "left" ? "Left Trigger · L2" : "Right Trigger · R2"}
      description={meta.description}
      icon={side === "left" ? <ChevronsRightLeft className="size-4" /> : <ChevronsLeftRight className="size-4" />}
      action={
        <Select value={config.type} onValueChange={(v) => setConfig(defaultTriggerConfig(v as TriggerType))}>
          <SelectTrigger size="sm" className="w-[124px]">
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
        <div className="rounded-xl bg-muted/30 p-3 ring-1 ring-inset ring-border/50">
          <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>Released</span>
            <span>Pressed</span>
          </div>
          <ZoneStrip config={config} />
        </div>

        {params.length === 0 ? (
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
