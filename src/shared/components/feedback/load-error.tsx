import { Button } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/shared/components/ui/empty"

/** For a page that failed. What went wrong is in the server's log. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Halaman ini tidak dapat dipaparkan</EmptyTitle>
        <EmptyDescription>
          Ada masalah di pihak kami. Cuba lagi sebentar lagi.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onPress={onRetry}>Cuba lagi</Button>
      </EmptyContent>
    </Empty>
  )
}
