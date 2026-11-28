"use client";

import type { ReactNode } from "react";

import { HelpCircle } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function HelpTip({
  label,
  helpText,
}: {
  label: ReactNode;
  helpText: string;
}) {
  return (
    <span className="inline flex items-center gap-1">
      {label}
      <Tooltip>
        <TooltipTrigger asChild>
          <HelpCircle
            className="size-3.5 shrink-0 cursor-help text-muted-foreground"
            aria-label="Help"
          />
        </TooltipTrigger>
        <TooltipContent>{helpText}</TooltipContent>
      </Tooltip>
    </span>
  );
}
