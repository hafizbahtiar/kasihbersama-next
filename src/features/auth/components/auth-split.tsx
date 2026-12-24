import { ViewTransition, type ReactNode } from "react"

import { BrandLink } from "@/shared/components/brand/brand-link"
import { ThemeButton } from "@/shared/components/theme/theme-button"
import { cn } from "@/shared/lib/utils"

import { AUTH_SWITCH } from "../lib/auth-switch"
import { AuthPanel } from "./auth-panel"

type AuthSplitProps = { formSide: "left" | "right"; children: ReactNode }

/**
 * Form on one side, brand panel on the other (large screens only). Between
 * login and register the panel slides across while one form drifts out and the
 * other drifts in. The timing lives in globals.css.
 *
 * Returns two cells for the grid in (auth)/layout.tsx. A wrapper here would stop
 * the forms animating: React only does so for an outermost ViewTransition.
 */
export function AuthSplit({ formSide, children }: AuthSplitProps) {
  const formMotion = {
    [AUTH_SWITCH]: `auth-form auth-form-${formSide}`,
    default: "none",
  }

  return (
    <>
      <ViewTransition enter={formMotion} exit={formMotion} default="none">
        <div
          className={cn(
            "flex flex-col gap-8 bg-background p-6 sm:p-10",
            formSide === "right" && "lg:order-last"
          )}
        >
          <header className="flex items-center justify-between">
            <BrandLink />
            <ThemeButton />
          </header>
          <main className="flex flex-1 items-center justify-center">
            {children}
          </main>
        </div>
      </ViewTransition>
      <ViewTransition
        name="auth-panel"
        share={{ [AUTH_SWITCH]: "auth-panel", default: "none" }}
        default="none"
      >
        <AuthPanel />
      </ViewTransition>
    </>
  )
}
