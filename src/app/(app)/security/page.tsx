import type { Metadata } from "next"

import { EraseAccount } from "@/features/account/components/erase-account"
import { OwnData } from "@/features/account/components/own-data"
import { getAccountService } from "@/features/account/services"
import { EmailSettings } from "@/features/auth/components/email-settings"
import { OtherSessions } from "@/features/auth/components/other-sessions"
import { PasskeySettings } from "@/features/auth/components/passkey-settings"
import { PasswordSettings } from "@/features/auth/components/password-settings"
import { SecondStepSettings } from "@/features/auth/components/second-step-settings"
import {
  getAuthService,
  getPasskeyService,
  getSecondStepService,
} from "@/features/auth/services"
import { readSessionToken, requireUser } from "@/features/auth/services/session"
import { MAX_PASSKEYS } from "@/features/auth/types/passkey"
import { SettingsSection } from "@/shared/components/layout/settings-section"
import { SettingsTabs } from "@/shared/components/layout/settings-tabs"

export const metadata: Metadata = { title: "Keselamatan" }

export default async function SecurityPage() {
  const user = await requireUser("/security")
  const token = (await readSessionToken()) ?? ""
  const [status, otherSessions, passkeys, ownedCircles] = await Promise.all([
    getSecondStepService().status(user),
    getAuthService().countOtherSessions(user.id, token),
    getPasskeyService().list(user),
    getAccountService().listOwnedCircles(user),
  ])
  const hasSecondStep = status.apps.length > 0

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Keselamatan
        </h1>
        <p className="text-muted-foreground">
          Cara anda log masuk, siapa lagi yang sedang log masuk, dan data anda.
        </p>
      </div>
      <SettingsTabs
        label="Bahagian keselamatan"
        tabs={[
          {
            id: "login",
            title: "Log masuk",
            content: (
              <>
                <SettingsSection
                  title="E-mel"
                  description="Untuk log masuk, jemputan circle dan amaran tentang akaun anda."
                >
                  <EmailSettings
                    email={user.email}
                    hasSecondStep={hasSecondStep}
                  />
                </SettingsSection>
                <SettingsSection
                  title="Kata laluan"
                  description="Guna yang tidak dipakai di laman lain."
                >
                  <PasswordSettings hasSecondStep={hasSecondStep} />
                </SettingsSection>
                <SettingsSection
                  title="Passkey"
                  description={`Log masuk dengan cap jari, wajah atau PIN peranti anda, tanpa menaip kata laluan. Hingga ${MAX_PASSKEYS} passkey.${hasSecondStep ? " Kod dua langkah masih diminta." : ""}`}
                >
                  <PasskeySettings
                    passkeys={passkeys}
                    hasSecondStep={hasSecondStep}
                  />
                </SettingsSection>
              </>
            ),
          },
          {
            id: "two-step",
            title: "Dua langkah",
            content: (
              <SettingsSection
                title="Pengesahan dua langkah"
                description={`Selepas kata laluan, isi kod daripada aplikasi pengesah pada telefon anda. Jadi, kata laluan sahaja tidak cukup untuk log masuk.${user.isSuperAdmin ? " Akaun super admin mesti menggunakannya." : ""}`}
              >
                <SecondStepSettings
                  {...status}
                  isRequired={user.isSuperAdmin}
                />
              </SettingsSection>
            ),
          },
          {
            id: "sessions",
            title: "Sesi",
            content: (
              <SettingsSection
                title="Log masuk di tempat lain"
                description="Pelayar dan peranti lain yang sedang menggunakan akaun ini."
              >
                <OtherSessions count={otherSessions} />
              </SettingsSection>
            ),
          },
          {
            id: "account",
            title: "Akaun",
            content: (
              <>
                <SettingsSection
                  title="Data saya"
                  description="Salinan profil, kenderaan, tugasan, acara, belanja dan gambar resit anda, serta yang anda tambah dalam circle."
                >
                  <OwnData />
                </SettingsSection>
                <SettingsSection
                  title="Padam akaun"
                  description="Tamatkan akaun ini dan padam semua yang milik anda."
                >
                  <EraseAccount
                    {...ownedCircles}
                    hasSecondStep={hasSecondStep}
                    isSuperAdmin={user.isSuperAdmin}
                  />
                </SettingsSection>
              </>
            ),
          },
        ]}
      />
    </>
  )
}
