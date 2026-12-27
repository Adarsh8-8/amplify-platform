import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-[6px] border border-[#E2E5DF] bg-white px-3 py-1.5 text-sm text-[#141713] placeholder:text-[#8E938B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244D37] focus-visible:border-[#244D37] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[84px] w-full rounded-[6px] border border-[#E2E5DF] bg-white px-3 py-2 text-sm text-[#141713] placeholder:text-[#8E938B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244D37] focus-visible:border-[#244D37] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(
        "flex h-9 w-full rounded-[6px] border border-[#E2E5DF] bg-white px-3 py-1.5 text-sm text-[#141713] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244D37] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});
Select.displayName = "Select";
