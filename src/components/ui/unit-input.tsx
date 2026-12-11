import * as React from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type UnitInputProps = React.ComponentProps<"input"> & {
  unit?: string;
  unitClassName?: string;
  wrapperClassName?: string;
};

function UnitInput({
  className,
  unit,
  unitClassName,
  wrapperClassName,
  ref,
  ...props
}: UnitInputProps) {
  return (
    <div data-unit-input className={cn("relative", wrapperClassName)}>
      <Input
        ref={ref}
        className={cn(unit ? "pr-12" : undefined, className)}
        {...props}
      />
      {unit ? (
        <span
          data-unit-suffix
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground",
            unitClassName,
          )}
        >
          {unit}
        </span>
      ) : null}
    </div>
  );
}

export { UnitInput };
