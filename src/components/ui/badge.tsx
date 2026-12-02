import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap ring-1 ring-inset",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary ring-primary/20",
        "primary-soft": "bg-primary-container text-on-primary-container ring-primary/15",
        accent: "bg-accent text-on-accent ring-accent/20",
        success: "bg-accent-container text-on-accent-container ring-accent/20",
        warning: "bg-warning-container text-on-warning-container ring-warning/25",
        danger: "bg-danger-container text-on-danger-container ring-danger/20",
        neutral: "bg-surface-variant text-text-secondary ring-outline-variant",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            variant === "success" && "bg-accent",
            variant === "warning" && "bg-warning",
            variant === "danger" && "bg-danger",
            variant === "primary-soft" && "bg-primary",
            (!variant || variant === "neutral") && "bg-text-secondary"
          )}
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
