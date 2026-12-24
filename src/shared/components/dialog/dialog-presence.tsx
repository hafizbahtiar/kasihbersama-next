"use client"

import { createContext, useContext, useState, type ReactNode } from "react"

const OpenContext = createContext(true)

/** False while the dialog around it, or it itself, is on its way out. */
export const useIsPresent = () => useContext(OpenContext)

/**
 * Around a dialog that is mounted only while open: keeps it a moment longer, so
 * it can fade out instead of vanishing. Each opening still starts afresh.
 */
export function DialogPresence({ children }: { children: ReactNode }) {
  const isOpen = Boolean(children)
  const [last, setLast] = useState({ children, isOpen, opening: 0 })

  if (last.isOpen !== isOpen || (isOpen && last.children !== children)) {
    setLast({
      children: isOpen ? children : last.children,
      isOpen,
      opening: isOpen && !last.isOpen ? last.opening + 1 : last.opening,
    })
  }

  return (
    <OpenContext key={last.opening} value={isOpen}>
      {last.children}
    </OpenContext>
  )
}
