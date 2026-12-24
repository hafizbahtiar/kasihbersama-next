"use client"

import { useState } from "react"

/** Busy and error state for a form's one request. */
export function useSubmit() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<unknown>()

  async function submit(action: () => Promise<void>) {
    setIsSubmitting(true)
    setError(undefined)
    try {
      await action()
    } catch (cause) {
      setError(cause)
    } finally {
      setIsSubmitting(false)
    }
  }

  return { submit, isSubmitting, error }
}
