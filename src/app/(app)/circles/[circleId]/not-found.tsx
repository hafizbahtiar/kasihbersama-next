import { LinkButton } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/shared/components/ui/empty"

export default function CircleNotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Circle tidak dijumpai</EmptyTitle>
        <EmptyDescription>
          Circle ini sudah dipadam, atau anda bukan ahlinya.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <LinkButton href="/home">Ke laman utama</LinkButton>
      </EmptyContent>
    </Empty>
  )
}
