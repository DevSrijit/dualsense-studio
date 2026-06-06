"use client";

import * as React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

interface PanelCardProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  /** Stagger index for entrance animation. */
  index?: number;
  children: React.ReactNode;
}

/** A consistent, restrained surface used for every feature group. */
export function PanelCard({
  title,
  description,
  icon,
  action,
  className,
  index = 0,
  children,
}: PanelCardProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.04 * index, ease: [0.22, 1, 0.36, 1] }}
      className={cn("surface flex h-full flex-col rounded-xl", className)}
    >
      <header className="flex items-center gap-2.5 px-4 pt-3.5 pb-3">
        {icon ? (
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-semibold leading-none tracking-tight">{title}</h3>
          {description ? (
            <p className="mt-1 truncate text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className="border-t border-border/70 px-4 py-4">{children}</div>
    </motion.section>
  );
}
