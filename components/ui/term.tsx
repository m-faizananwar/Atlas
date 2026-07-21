"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Atlas uses invented names — ProofPatch, TimeShift, Flight Recorder, Release
 * Commander, Engineering Memory. They are good names for a pitch and hostile
 * to someone seeing the product for the first time, who has no way to find out
 * what they mean.
 *
 * This attaches the definition to the word itself: a dotted underline the
 * reader can hover or focus. Recognition rather than recall, without spending
 * a paragraph of the interface explaining vocabulary.
 */

const GLOSSARY: Record<string, string> = {
  ProofPatch:
    "A fix that is only offered after Atlas has run the project's own test, seen it fail, applied the patch, and seen the same test pass.",
  TimeShift:
    "A counterfactual replay: the same incident evidence re-reasoned with one intervention removed, to show which change would have prevented it.",
  "Flight Recorder":
    "The ordered log of everything that happened during a release - deploys, migrations, flag changes, metric snapshots - with each entry linked to its source.",
  "Release Commander":
    "Reads a repository before anything breaks and reports where it is most likely to fail in production, with the code quoted and the symptom you would see.",
  "Engineering Memory":
    "The postmortem and its evidence, kept so a later incident can be compared against what already happened.",
  "Infrastructure Architect":
    "Generates Terraform for a repository, validates it, and checks it for data loss, exposure, spend, and privilege. Atlas never applies it.",
  "red → green":
    "The proof. The test fails before the patch and passes after it - run twice, against the same frozen environment.",
  "proof gate":
    "Atlas will not mark a patch ready unless the test failed first and then passed. It is enforced in code, not by the interface hiding a button.",
};

export function Term({ name, className }: { name: keyof typeof GLOSSARY | string; className?: string }) {
  const [open, setOpen] = useState(false);
  const definition = GLOSSARY[name];
  if (!definition) return <>{name}</>;

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        aria-describedby={open ? `term-${name}` : undefined}
        className={cn(
          "decoration-muted-foreground/50 cursor-help underline decoration-dotted underline-offset-4",
          className,
        )}
      >
        {name}
      </button>
      {open && (
        <span
          id={`term-${name}`}
          role="tooltip"
          className="border-border bg-popover absolute bottom-full left-0 z-50 mb-1.5 w-64 rounded-lg border p-3 text-xs leading-relaxed shadow-lg"
        >
          {definition}
        </span>
      )}
    </span>
  );
}

export { GLOSSARY };
