"use client";

import { motion } from "motion/react";
import { toast } from "sonner";
import { PRESETS } from "@/lib/ds5/presets";
import { useController } from "@/lib/ds5/use-controller";
import { rgbCss } from "@/lib/ds5/color";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function PresetsBar() {
  const { applyProfile } = useController();

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {PRESETS.map((preset, i) => (
        <Tooltip key={preset.id}>
          <TooltipTrigger
            render={
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.03 * i, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => {
                  applyProfile(preset.build());
                  toast.success(`Applied “${preset.name}”`, {
                    description: preset.game ?? "Preset loaded — tweak anything.",
                  });
                }}
                className="surface group flex flex-col gap-2.5 rounded-xl p-3.5 text-left transition-colors hover:border-foreground/15"
              >
                <span className="flex items-center justify-between">
                  <span
                    className="size-3 rounded-full ring-2 ring-white/8 transition-transform group-hover:scale-110"
                    style={{ background: rgbCss(preset.accent), boxShadow: `0 0 10px ${rgbCss(preset.accent, 0.5)}` }}
                  />
                </span>
                <span className="space-y-0.5">
                  <span className="block truncate text-[13px] font-medium leading-tight">{preset.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {preset.game ?? "General"}
                  </span>
                </span>
              </motion.button>
            }
          />
          <TooltipContent className="max-w-xs">{preset.description}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}
