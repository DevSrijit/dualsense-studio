"use client";

import { Mic, Users } from "lucide-react";
import { MicLed, PlayerLedBrightness, PlayerLedMask } from "@ds5/protocol";
import { PanelCard } from "./panel-card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Label } from "@/components/ui/label";
import { useController } from "@/lib/ds5/use-controller";
import { cn } from "@/lib/utils";

export function MicLedPanel({ index }: { index?: number }) {
  const { profile, update } = useController();
  return (
    <PanelCard
      index={index}
      title="Mic LED"
      description="The light on the mute button."
      icon={<Mic className="size-4" />}
    >
      <ToggleGroup
        value={[String(profile.micLed)]}
        onValueChange={(v) => {
          const sel = v[0];
          if (sel) update("micLed", Number(sel) as MicLed);
        }}
        className="grid w-full grid-cols-3 gap-2"
      >
        {[
          { v: MicLed.Off, label: "Off" },
          { v: MicLed.On, label: "Solid" },
          { v: MicLed.Pulse, label: "Pulse" },
        ].map((o) => (
          <ToggleGroupItem
            key={o.v}
            value={String(o.v)}
            className="h-9 rounded-lg border border-border/60 bg-muted/20 text-[13px] aria-pressed:border-primary/40 aria-pressed:bg-primary/15 aria-pressed:text-primary"
          >
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </PanelCard>
  );
}

const PLAYER_PRESETS = [
  { label: "P1", mask: PlayerLedMask.Player1 },
  { label: "P2", mask: PlayerLedMask.Player2 },
  { label: "P3", mask: PlayerLedMask.Player3 },
  { label: "P4", mask: PlayerLedMask.Player4 },
  { label: "All", mask: PlayerLedMask.All },
  { label: "Off", mask: PlayerLedMask.None },
];

export function PlayerLedPanel({ index }: { index?: number }) {
  const { profile, setProfile } = useController();
  const { playerLeds } = profile;

  const setPlayer = (patch: Partial<typeof playerLeds>) =>
    setProfile((p) => ({ ...p, playerLeds: { ...p.playerLeds, ...patch } }));

  const toggleBit = (i: number) => setPlayer({ mask: playerLeds.mask ^ (1 << i) });

  return (
    <PanelCard
      index={index}
      title="Player LEDs"
      description="The five indicator dots."
      icon={<Users className="size-4" />}
    >
      <div className="space-y-5">
        <div className="flex items-center justify-center gap-2 rounded-xl bg-muted/30 py-4 ring-1 ring-inset ring-border/50">
          {[0, 1, 2, 3, 4].map((i) => {
            const on = (playerLeds.mask & (1 << i)) !== 0;
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggleBit(i)}
                aria-pressed={on}
                aria-label={`Toggle LED ${i + 1}`}
                className={cn(
                  "h-3.5 w-7 rounded-full transition-all",
                  on
                    ? "bg-primary shadow-[0_0_12px_2px] shadow-primary/50"
                    : "bg-foreground/15 hover:bg-foreground/25",
                )}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PLAYER_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPlayer({ mask: p.mask })}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                playerLeds.mask === p.mask
                  ? "bg-primary/20 text-primary ring-1 ring-inset ring-primary/40"
                  : "bg-muted/40 text-muted-foreground hover:bg-muted",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Brightness</Label>
          <ToggleGroup
            value={[String(playerLeds.brightness)]}
            onValueChange={(v) => {
              const sel = v[0];
              if (sel) setPlayer({ brightness: Number(sel) as PlayerLedBrightness });
            }}
            className="grid w-full grid-cols-3 gap-2"
          >
            {[
              { v: PlayerLedBrightness.High, label: "High" },
              { v: PlayerLedBrightness.Medium, label: "Medium" },
              { v: PlayerLedBrightness.Low, label: "Low" },
            ].map((o) => (
              <ToggleGroupItem
                key={o.v}
                value={String(o.v)}
                className="h-8 rounded-lg border border-border/60 bg-muted/20 text-xs aria-pressed:border-primary/40 aria-pressed:bg-primary/15 aria-pressed:text-primary"
              >
                {o.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>
    </PanelCard>
  );
}
