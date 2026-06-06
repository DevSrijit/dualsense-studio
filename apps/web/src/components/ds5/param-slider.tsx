"use client";

import * as React from "react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface ParamSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  hint?: string;
  /** Optional formatter for the displayed value. */
  format?: (value: number) => string;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

/** Labelled slider with a live value read-out — the workhorse control. */
export function ParamSlider({
  label,
  value,
  min,
  max,
  step = 1,
  hint,
  format,
  onChange,
  disabled,
  className,
}: ParamSliderProps) {
  return (
    <div className={cn("space-y-2", disabled && "opacity-50", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
        <span className="font-mono text-xs tabular-nums text-foreground/90">
          {format ? format(value) : value}
          {hint ? <span className="ml-0.5 text-muted-foreground">{hint}</span> : null}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(v) => onChange((Array.isArray(v) ? v[0] : v) ?? value)}
      />
    </div>
  );
}
