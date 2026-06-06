"use client";

import * as React from "react";
import { Palette } from "lucide-react";
import { PanelCard } from "./panel-card";
import { ParamSlider } from "./param-slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useController } from "@/lib/ds5/use-controller";
import { hexToRgb, rgbToHex } from "@/lib/ds5/color";
import type { LightbarMode } from "@/lib/ds5/profile";
import { cn } from "@/lib/utils";

const SWATCHES = [
  "#0078ff", "#00e0ff", "#19ff8b", "#ffd000", "#ff7a00",
  "#ff1744", "#ff2d95", "#a855f7", "#ffffff", "#ff5e5e",
];

export function LightbarPanel({ index }: { index?: number }) {
  const { profile, setProfile } = useController();
  const { lightbar } = profile;

  const setLightbar = (patch: Partial<typeof lightbar>) =>
    setProfile((p) => ({ ...p, lightbar: { ...p.lightbar, ...patch } }));

  const hex = rgbToHex(lightbar.color);

  return (
    <PanelCard
      index={index}
      title="Touchpad Lightbar"
      description="The light strip around the touchpad."
      icon={<Palette className="size-4" />}
      action={
        <ToggleGroup
          size="sm"
          value={[lightbar.mode]}
          onValueChange={(v) => {
            const mode = v[0];
            if (mode) setLightbar({ mode: mode as LightbarMode });
          }}
          className="rounded-lg bg-muted/40 p-0.5"
        >
          <ToggleGroupItem
            value="solid"
            className="px-3 text-xs aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            Solid
          </ToggleGroupItem>
          <ToggleGroupItem
            value="rainbow"
            className="px-3 text-xs aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            Rainbow
          </ToggleGroupItem>
        </ToggleGroup>
      }
    >
      <div className="space-y-5">
        {lightbar.mode === "solid" ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="relative size-12 shrink-0 cursor-pointer overflow-hidden rounded-xl ring-1 ring-border">
                <span className="absolute inset-0" style={{ background: hex }} />
                <input
                  type="color"
                  value={hex}
                  onChange={(e) => setLightbar({ color: hexToRgb(e.target.value) })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  aria-label="Pick lightbar color"
                />
              </label>
              <div className="flex-1 space-y-1">
                <Label className="text-xs text-muted-foreground">Hex</Label>
                <Input
                  value={hex.toUpperCase()}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^#?[0-9a-fA-F]{6}$/.test(v)) setLightbar({ color: hexToRgb(v) });
                  }}
                  className="h-9 font-mono text-sm uppercase"
                  maxLength={7}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {SWATCHES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setLightbar({ color: hexToRgb(s) })}
                  className={cn(
                    "size-7 rounded-full ring-1 ring-inset ring-white/10 transition-transform hover:scale-110",
                    hex.toLowerCase() === s.toLowerCase() && "ring-2 ring-white/80",
                  )}
                  style={{ background: s }}
                  aria-label={`Set color ${s}`}
                />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            The lightbar continuously sweeps the full color spectrum. Tune the sweep speed below.
          </p>
        )}

        <ParamSlider
          label="Brightness"
          value={Math.round(lightbar.brightness * 100)}
          min={0}
          max={100}
          hint="%"
          onChange={(v) => setLightbar({ brightness: v / 100 })}
        />

        {lightbar.mode === "rainbow" ? (
          <ParamSlider
            label="Sweep speed"
            value={Math.round(lightbar.speed * 100)}
            min={0}
            max={100}
            hint="%"
            onChange={(v) => setLightbar({ speed: v / 100 })}
          />
        ) : null}
      </div>
    </PanelCard>
  );
}
