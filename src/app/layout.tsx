import type { Metadata, Viewport } from "next"
import { Figtree, Geist_Mono } from "next/font/google"

import { LoginIntroProvider } from "@/features/auth/components/login-intro"
import { AppProviders } from "@/shared/components/providers/app-providers"
import { cn } from "@/shared/lib/utils"

import "./globals.css"

const sans = Figtree({ subsets: ["latin"], variable: "--font-sans" })
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  title: { default: "Kasih Bersama", template: "%s · Kasih Bersama" },
}

export const viewport: Viewport = { viewportFit: "cover" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script sets the class before hydration.
    <html
      lang="ms"
      suppressHydrationWarning
      className={cn("font-sans antialiased", sans.variable, mono.variable)}
    >
      <body className="min-h-dvh">
        <AppProviders>
          <LoginIntroProvider>{children}</LoginIntroProvider>
        </AppProviders>
      </body>
    </html>
  )
}
