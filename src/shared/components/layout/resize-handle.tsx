import type { useResizable } from "@/shared/hooks/use-resizable"
import { cn } from "@/shared/lib/utils"

/** The line people drag. Place it on the edge with `className`. */
export function ResizeHandle({
  label,
  className,
  ...props
}: ReturnType<typeof useResizable>["handleProps"] & {
  label: string
  className: string
}) {
  return (
    <div
      {...props}
      aria-label={label}
      title="Seret untuk ubah lebar, klik dua kali untuk lebar asal"
      className={cn(
        "absolute inset-y-0 z-20 w-4 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-sidebar-border focus-visible:after:bg-ring in-data-resizing:after:bg-primary",
        className
      )}
    />
  )
}
