/** Over every page of a business besides its overview. */
export function BusinessHeading({
  title,
  name,
}: {
  title: string
  name: string
}) {
  return (
    <div className="space-y-1">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {title}
      </h1>
      <p title={name} className="truncate text-muted-foreground">
        {name}
      </p>
    </div>
  )
}
