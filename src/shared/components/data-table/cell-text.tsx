/** One line for a name or email of any length. Hovering shows all of it. */
export function CellText({ children }: { children: string }) {
  return (
    <span title={children} className="block max-w-56 truncate">
      {children}
    </span>
  )
}
