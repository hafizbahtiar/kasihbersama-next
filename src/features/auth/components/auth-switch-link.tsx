import { TextLink } from "@/shared/components/navigation/text-link"

import { AUTH_SWITCH } from "../lib/auth-switch"

type AuthSwitchLinkProps = { href: "/login" | "/register"; children: string }

export function AuthSwitchLink({ href, children }: AuthSwitchLinkProps) {
  return (
    <TextLink href={href} transitionTypes={[AUTH_SWITCH]}>
      {children}
    </TextLink>
  )
}
