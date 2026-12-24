import { TextLink } from "@/shared/components/navigation/text-link"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"

type OverviewCard = {
  title: string
  count: number
  note: string
  href: string
}

export function OverviewCards({ cards }: { cards: OverviewCard[] }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {cards.map(({ title, count, note, href }) => (
          <Card key={title} className="relative hover:bg-muted/50">
            <CardHeader>
              <CardDescription>
                {/* Stretched, so the whole card can be pressed. */}
                <TextLink
                  href={href}
                  className="text-foreground no-underline after:absolute after:inset-0"
                >
                  {title}
                </TextLink>
              </CardDescription>
              <CardTitle className="text-2xl tabular-nums">{count}</CardTitle>
              <CardDescription>{note}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  )
}
