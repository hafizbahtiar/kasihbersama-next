import type { ReactNode } from "react"

type SectionProps = {
  id: string
  title: string
  intro?: string
  children: ReactNode
}

/** Heading on the left, content on the right, the same on the whole page. */
export function Section({ id, title, intro, children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-16 border-t"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-24">
        <div>
          <h2
            id={`${id}-title`}
            className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl"
          >
            {title}
          </h2>
          {intro ? (
            <p className="mt-3 max-w-[40ch] leading-relaxed text-muted-foreground">
              {intro}
            </p>
          ) : null}
        </div>
        {children}
      </div>
    </section>
  )
}
