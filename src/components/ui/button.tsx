import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-label transition-all duration-150 ease-out active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary shadow-2xs hover:bg-[#0e2f44]",
        accent:
          "bg-accent text-on-accent shadow-2xs hover:bg-[#126b33] focus-visible:ring-accent/40",
        secondary:
          "bg-primary-container/75 text-primary border border-primary/15 hover:bg-primary-container",
        outline:
          "bg-surface text-on-surface border border-outline-variant shadow-2xs hover:bg-surface-variant hover:border-outline/50",
        ghost:
          "text-text-secondary hover:bg-surface-variant hover:text-on-surface",
        danger:
          "bg-danger text-on-danger shadow-2xs hover:bg-[#a93226] focus-visible:ring-danger/40",
        "danger-outline":
          "bg-surface text-danger border border-danger/25 hover:bg-danger-container",
      },
      size: {
        default: "h-9 px-3.5 text-[13px]",
        sm: "h-8 px-2.5 text-[12px] rounded-sm",
        lg: "h-10 px-5 text-[13.5px]",
        icon: "h-9 w-9 p-0",
        "icon-sm": "h-7 w-7 p-0 rounded-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
