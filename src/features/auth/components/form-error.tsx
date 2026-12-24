import { ErrorBanner } from "@/shared/components/feedback/error-banner"
import { messageForError } from "@/shared/lib/app-error"

export function FormError({ title, error }: { title: string; error: unknown }) {
  return error ? (
    <ErrorBanner title={title} message={messageForError(error)} />
  ) : null
}
