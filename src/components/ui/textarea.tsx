import * as React from "react";
import { cn } from "cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-input bg-card placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20 aria-invalid:border-destructive disabled:bg-secondary flex field-sizing-content min-h-16 w-full rounded-lg border px-3 py-2.5 text-base transition-[border-color,box-shadow] duration-150 outline-none hover:border-[#aab6c7] focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-60 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
