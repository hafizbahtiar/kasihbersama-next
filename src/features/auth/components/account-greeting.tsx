import { Badge } from "@/shared/components/ui/badge"

import type { AuthUser } from "../types/auth"

export function AccountGreeting({ user }: { user: AuthUser }) {
  return (
    <div className="space-y-2">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Hai, {user.displayName}
      </h1>
      <p className="text-muted-foreground">
        Anda log masuk sebagai {user.email}.
      </p>
      {user.isSuperAdmin ? (
        <Badge variant="secondary">Super admin</Badge>
      ) : null}
    </div>
  )
}
