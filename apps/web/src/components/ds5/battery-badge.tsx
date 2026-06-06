"use client";

import { BatteryFull, BatteryCharging } from "lucide-react";
import { useController } from "@/lib/ds5/use-controller";
import { cn } from "@/lib/utils";

/** Battery percentage + charging state. Renders nothing until known. */
export function BatteryBadge({ className }: { className?: string }) {
  const { status, battery } = useController();
  if (status !== "connected" || !battery) return null;

  const tone =
    battery.charging || battery.full
      ? "text-emerald-400"
      : battery.percent <= 20
        ? "text-amber-400"
        : "text-muted-foreground";

  return (
    <span
      className={cn("flex items-center gap-1 text-xs font-medium tabular-nums", tone, className)}
      title={battery.charging ? "Charging" : battery.full ? "Fully charged" : "On battery"}
    >
      {battery.charging ? <BatteryCharging className="size-3.5" /> : <BatteryFull className="size-3.5" />}
      {battery.percent}%
    </span>
  );
}
