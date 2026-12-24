import { LinkButton } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/shared/components/ui/empty"

export default function NotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Halaman tidak dijumpai</EmptyTitle>
        <EmptyDescription>
          Ia sudah dipadam, atau anda tiada akses kepadanya.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <LinkButton href="/home">Ke laman utama</LinkButton>
      </EmptyContent>
    </Empty>
  )
}
