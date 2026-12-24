import type { ReactNode } from "react"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"

type AuthCardProps = {
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
}

export function AuthCard({
  title,
  description,
  children,
  footer,
}: AuthCardProps) {
  return (
    <Card className="w-full max-w-sm gap-6 overflow-visible bg-transparent ring-0 [--card-spacing:0px]">
      <CardHeader>
        <CardTitle className="text-2xl font-semibold tracking-tight">
          <h1>{title}</h1>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      {children ? <CardContent>{children}</CardContent> : null}
      {footer ? (
        <CardFooter className="justify-center gap-1 border-0 bg-transparent text-muted-foreground">
          {footer}
        </CardFooter>
      ) : null}
    </Card>
  )
}
