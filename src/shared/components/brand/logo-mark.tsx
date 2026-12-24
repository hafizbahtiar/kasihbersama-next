import { cn } from "@/shared/lib/utils"

import { BRAND_COLOR } from "./color"

/**
 * Two shapes leaning together into a heart. Drawn in place, so the front one
 * takes the text colour and can be read in both themes. The same shapes are in
 * `src/app/icon.svg` and `public/brand`: change them together.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-27 -27 54 45"
      aria-hidden
      style={BRAND_COLOR}
      className={cn("shrink-0", className)}
    >
      <g transform="rotate(45)">
        <path
          fill="currentColor"
          d="M-18-14H0A14 14 0 0 1 14 0V9A5 5 0 0 1 9 14H-18A14 14 0 0 1-18-14Z"
        />
        <path
          className="fill-[#e8a87c]"
          d="M-14-18A14 14 0 0 1 14-18V-8.92A16.6 16.6 0 0 0 0-16.6H-14Z"
        />
      </g>
    </svg>
  )
}
