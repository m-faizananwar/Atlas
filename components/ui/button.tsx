import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-br from-white to-[#d8fce5] text-[#07110c] hover:-translate-y-0.5 hover:brightness-105 shadow-[0_16px_36px_-18px_rgba(134,245,194,.72)]",
        secondary:
          "border border-white/10 bg-white/[0.055] text-secondary-foreground hover:bg-white/[0.1] hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]",
        outline:
          "border border-white/10 bg-white/[0.025] hover:bg-white/[0.075] hover:text-accent-foreground shadow-[inset_0_1px_0_rgba(255,255,255,.04)]",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        destructive:
          "bg-destructive text-white hover:brightness-110 hover:-translate-y-0.5",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-lg px-6 text-sm",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

function Button({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
