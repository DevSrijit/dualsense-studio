"use client";

import * as React from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Bookmark, Check, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { useController } from "@/lib/ds5/use-controller";
import { MAX_PROFILES } from "@/lib/ds5/profiles-store";
import { hsvToRgb, rgbCss } from "@/lib/ds5/color";
import type { Profile } from "@/lib/ds5/profile";
import { PanelCard } from "./panel-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** The dot color shown for a profile — its lightbar color (or a rainbow tint). */
function profileSwatch(profile: Profile): string {
  if (profile.lightbar.mode === "rainbow") return rgbCss(hsvToRgb(280, 0.8, 1));
  return rgbCss(profile.lightbar.color);
}

export function ProfilesPanel() {
  const {
    profile,
    savedProfiles,
    defaultProfileId,
    activeProfileId,
    applySavedProfile,
    saveProfileAs,
    overwriteProfile,
    renameSavedProfile,
    deleteSavedProfile,
    setDefaultProfileId,
  } = useController();

  const [newName, setNewName] = React.useState("");
  const [renamingId, setRenamingId] = React.useState<string | null>(null);
  const [draftName, setDraftName] = React.useState("");
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);

  const atCap = savedProfiles.length >= MAX_PROFILES;

  const activeSaved = savedProfiles.find((p) => p.id === activeProfileId) ?? null;
  const dirty =
    !!activeSaved && JSON.stringify(activeSaved.profile) !== JSON.stringify(profile);

  const commitSaveAs = () => {
    const name = newName.trim();
    if (!name || atCap) return;
    saveProfileAs(name);
    toast.success(`Saved “${name}”`, { description: "Your current setup is now a profile." });
    setNewName("");
  };

  const beginRename = (id: string, current: string) => {
    setRenamingId(id);
    setDraftName(current);
    setConfirmDeleteId(null);
  };

  const commitRename = () => {
    if (renamingId && draftName.trim()) renameSavedProfile(renamingId, draftName);
    setRenamingId(null);
    setDraftName("");
  };

  return (
    <PanelCard
      title="Profiles"
      description="Saved on this device. The default applies automatically on connect."
      icon={<Bookmark className="size-4" />}
      action={
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {savedProfiles.length} / {MAX_PROFILES}
        </span>
      }
    >
      <div className="space-y-4">
        {/* Live-edit banner: which profile is loaded + unsaved-change controls. */}
        <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2 ring-1 ring-inset ring-border/50">
          <div className="min-w-0">
            <p className="truncate text-xs">
              <span className="text-muted-foreground">Editing: </span>
              <span className="font-medium">{activeSaved ? activeSaved.name : "Unsaved setup"}</span>
              {dirty ? <span className="ml-1.5 text-amber-400">• unsaved changes</span> : null}
            </p>
          </div>
          {activeSaved && dirty ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                size="xs"
                variant="ghost"
                onClick={() => applySavedProfile(activeSaved.id)}
                title="Discard changes and reload the saved profile"
              >
                Revert
              </Button>
              <Button
                size="xs"
                onClick={() => {
                  overwriteProfile(activeSaved.id);
                  toast.success(`Updated “${activeSaved.name}”`);
                }}
              >
                <Check /> Save changes
              </Button>
            </div>
          ) : null}
        </div>

        {/* Profile list. */}
        {savedProfiles.length === 0 ? (
          <p className="px-1 py-2 text-xs text-muted-foreground">
            No profiles yet — save your current setup below.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {savedProfiles.map((p, i) => {
              const isActive = p.id === activeProfileId;
              const isDefault = p.id === defaultProfileId;
              const isRenaming = p.id === renamingId;
              const isConfirmingDelete = p.id === confirmDeleteId;

              return (
                <motion.li
                  key={p.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.02 * i, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    "group flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors",
                    isActive
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/60 bg-muted/15 hover:bg-muted/30",
                  )}
                >
                  {/* Default toggle */}
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-pressed={isDefault}
                          onClick={() => setDefaultProfileId(p.id)}
                          className={cn(isDefault ? "text-amber-400" : "text-muted-foreground")}
                        >
                          <Star className={cn(isDefault && "fill-current")} />
                        </Button>
                      }
                    />
                    <TooltipContent>
                      {isDefault ? "Default — applied on connect" : "Set as default"}
                    </TooltipContent>
                  </Tooltip>

                  {/* Name / apply / rename */}
                  {isRenaming ? (
                    <Input
                      autoFocus
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        if (e.key === "Escape") {
                          setRenamingId(null);
                          setDraftName("");
                        }
                      }}
                      onBlur={commitRename}
                      maxLength={40}
                      className="h-7 flex-1 text-[13px]"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => applySavedProfile(p.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      title="Load this profile"
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-full ring-1 ring-inset ring-white/20"
                        style={{ background: profileSwatch(p.profile) }}
                      />
                      <span className="truncate text-[13px] font-medium">{p.name}</span>
                      {isActive ? (
                        <span className="shrink-0 text-[10px] uppercase tracking-wide text-primary/80">
                          active
                        </span>
                      ) : null}
                    </button>
                  )}

                  {/* Row actions */}
                  {isConfirmingDelete ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="xs"
                        variant="destructive"
                        onClick={() => {
                          deleteSavedProfile(p.id);
                          setConfirmDeleteId(null);
                          toast(`Deleted “${p.name}”`);
                        }}
                      >
                        Delete
                      </Button>
                      <Button size="icon-sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>
                        <X />
                      </Button>
                    </div>
                  ) : isRenaming ? (
                    <Button size="icon-sm" variant="ghost" onClick={commitRename}>
                      <Check />
                    </Button>
                  ) : (
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => beginRename(p.id, p.name)}
                        title="Rename"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => setConfirmDeleteId(p.id)}
                        title="Delete"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </motion.li>
              );
            })}
          </ul>
        )}

        {/* Save current as a new profile. */}
        <div className="flex items-center gap-2 border-t border-border/60 pt-3">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitSaveAs();
            }}
            placeholder={atCap ? "Profile limit reached" : "Save current as…"}
            disabled={atCap}
            maxLength={40}
            className="h-8 flex-1 text-[13px]"
          />
          <Button size="sm" onClick={commitSaveAs} disabled={atCap || !newName.trim()}>
            <Plus /> Save
          </Button>
        </div>
      </div>
    </PanelCard>
  );
}
