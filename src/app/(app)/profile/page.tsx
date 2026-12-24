import type { Metadata } from "next"

import { requireUser } from "@/features/auth/services/session"
import { ProfileForm } from "@/features/profile/components/profile-form"
import { AddressesTable } from "@/features/profile/components/addresses-table"
import { SettingsSection } from "@/shared/components/layout/settings-section"
import { SettingsTabs } from "@/shared/components/layout/settings-tabs"
import { ProfileSharing } from "@/features/profile/components/profile-sharing"
import {
  getAddressService,
  getProfileService,
} from "@/features/profile/services"

export const metadata: Metadata = { title: "Profil saya" }

export default async function ProfilePage() {
  const user = await requireUser("/profile")
  const service = getProfileService()
  const [profile, addresses, shares] = await Promise.all([
    service.get(user),
    getAddressService().list(user),
    service.listShares(user),
  ])

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Profil saya
        </h1>
        <p className="wrap-break-word text-muted-foreground">{user.email}</p>
      </div>
      <SettingsTabs
        label="Bahagian profil"
        tabs={[
          {
            id: "personal",
            title: "Maklumat peribadi",
            content: (
              <SettingsSection
                title="Maklumat peribadi"
                description="Semua ahli circle anda melihat nama anda. Telefon dan tarikh lahir hanya jika anda kongsi."
              >
                <ProfileForm profile={profile} />
              </SettingsSection>
            ),
          },
          {
            id: "address",
            title: "Alamat",
            content: (
              <SettingsSection
                title="Alamat"
                description="Rumah, kampung, pejabat dan lain-lain. Hanya anda melihatnya."
              >
                <AddressesTable addresses={addresses} />
              </SettingsSection>
            ),
          },
          {
            id: "sharing",
            title: "Perkongsian",
            content: (
              <SettingsSection
                title="Perkongsian"
                description="Pilih apa yang setiap circle boleh lihat dalam senarai ahlinya."
              >
                <ProfileSharing shares={shares} />
              </SettingsSection>
            ),
          },
        ]}
      />
    </>
  )
}
