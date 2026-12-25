"use client"

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"

import { LogoMark } from "@/shared/components/brand/logo-mark"

import { openAsNewSession, pathAfterLogin } from "../lib/redirect"
import { LoginLift } from "./login-lift"

/** Until the name has settled. The timing of each part is in globals.css. */
const INTRO_MS = 1000

const LoginIntroContext = createContext<() => void>(() => {})

/** Call it once a login is finished: it covers the screen, then opens the app. */
export const useLoginIntro = () => useContext(LoginIntroContext)

/**
 * In the root layout, because Next leaves the login page by itself as soon as
 * the session cookie is set, and would take the intro away with it.
 */
export function LoginIntroProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState<string>()

  return (
    <LoginIntroContext
      value={() => setPath(pathAfterLogin(window.location.search))}
    >
      {children}
      {path ? <LoginIntro path={path} /> : null}
    </LoginIntroContext>
  )
}

/**
 * Stays until the app answers, and `LoginLift` there raises it.
 * `video/intro-outro.html` is the long version.
 */
function LoginIntro({ path }: { path: string }) {
  useEffect(() => {
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches
    const timer = setTimeout(
      () => openAsNewSession(path),
      isStill ? 0 : INTRO_MS
    )
    return () => clearTimeout(timer)
  }, [path])

  return (
    <div className="login-intro fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 overflow-hidden text-white motion-reduce:hidden">
      <LoginLift />
      <div className="login-intro-sweep bg-[#e8a87c]" />
      <div className="login-intro-sweep bg-[#1f4d4b]" />
      <div className="login-intro-mark relative">
        <LogoMark className="w-32 overflow-visible sm:w-40" />
      </div>
      <p className="relative overflow-hidden text-4xl font-bold tracking-tight sm:text-5xl">
        <span className="login-intro-name block pb-1">Kasih Bersama</span>
      </p>
    </div>
  )
}
