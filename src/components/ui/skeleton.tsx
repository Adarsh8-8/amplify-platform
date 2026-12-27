import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-[6px] bg-[#E8ECE4]", className)}
      aria-hidden="true"
    />
  );
}
