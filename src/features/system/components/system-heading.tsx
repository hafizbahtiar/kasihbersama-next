export function SystemHeading({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="space-y-1">
      <h1 className="font-heading text-2xl font-semibold tracking-tight wrap-break-word">
        {title}
      </h1>
      <p className="text-muted-foreground">{description}</p>
    </div>
  )
}
