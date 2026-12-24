import { TriangleAlertIcon } from "lucide-react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/shared/components/ui/alert"

/** Says no more than this: not who, nor what they wrote down. */
export function ConflictNotice() {
  return (
    <Alert>
      <TriangleAlertIcon />
      <AlertTitle>
        Nombor plat atau casis ini juga didaftarkan oleh akaun lain
      </AlertTitle>
      <AlertDescription>
        Butiran kenderaannya berbeza daripada anda. Ia mungkin salah taip, jadi
        semak nombor anda dengan geran dahulu. Jika nombor anda betul dan anda
        mengesyaki plat ditiru, laporkan kepada polis dan JPJ. Kami tidak dapat
        mengesahkan siapa yang betul, dan tidak mendedahkan akaun masing-masing.
      </AlertDescription>
    </Alert>
  )
}
