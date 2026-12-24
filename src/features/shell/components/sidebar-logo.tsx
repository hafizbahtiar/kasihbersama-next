import { LogoMark } from "@/shared/components/brand/logo-mark"
import { Wordmark } from "@/shared/components/brand/wordmark"

const MOTION = "duration-200 ease-linear motion-reduce:transition-none"

/** The name fades and is cut off as the sidebar closes; the mark stays put. */
export function SidebarLogo() {
  return (
    <div
      className={`flex h-8 w-44 shrink-0 items-center gap-2 overflow-hidden pl-0.5 transition-[width] group-data-[collapsible=icon]:w-8 ${MOTION}`}
    >
      {/* "!": the sidebar button makes every icon in it smaller. */}
      <LogoMark className="size-7!" />
      <Wordmark
        className={`transition-opacity group-data-[collapsible=icon]:opacity-0 ${MOTION}`}
      />
    </div>
  )
}
