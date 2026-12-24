import { LinkButton } from "@/shared/components/ui/button"

/** Above a table that shows only a part of another page's records. */
export function TableHeading({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      <LinkButton
        href={href}
        variant="outline"
        size="sm"
        aria-label={`Lihat semua: ${title}`}
      >
        Lihat semua
      </LinkButton>
    </div>
  )
}
