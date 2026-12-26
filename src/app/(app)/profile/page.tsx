import type { Metadata } from "next"

import { requireUser } from "@/features/auth/services/session"
import { getCircleService } from "@/features/circles/services"
import { UsageList } from "@/features/plans/components/usage-list"
import { planOf } from "@/features/plans/lib/plan"
import { AvatarSettings } from "@/features/profile/components/avatar-settings"
import { ProfileForm } from "@/features/profile/components/profile-form"
import { AddressesTable } from "@/features/profile/components/addresses-table"
import { SettingsSection } from "@/shared/components/layout/settings-section"
import { SettingsTabs } from "@/shared/components/layout/settings-tabs"
import { TaxProfilesTable } from "@/features/profile/components/tax-profiles-table"
import { ProfileSharing } from "@/features/profile/components/profile-sharing"
import {
  getAddressService,
  getProfileService,
  getTaxProfileService,
  canCheckWithLhdn,
} from "@/features/profile/services"

export const metadata: Metadata = { title: "Profil saya" }

export default async function ProfilePage() {
  const user = await requireUser("/profile")
  const service = getProfileService()
  const [profile, addresses, taxProfiles, shares, circles] = await Promise.all([
    service.get(user),
    getAddressService().list(user),
    getTaxProfileService().listSummaries(user),
    service.listShares(user),
    getCircleService().listCircles(user),
  ])

  const plan = planOf(user)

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
              <>
                <SettingsSection
                  title="Gambar profil"
                  description="Semua ahli circle anda melihatnya. Bahagian tengah gambar digunakan."
                >
                  <AvatarSettings
                    name={user.displayName}
                    avatarId={user.avatarId}
                  />
                </SettingsSection>
                <SettingsSection
                  title="Maklumat peribadi"
                  description="Semua ahli circle anda melihat nama anda. Telefon dan tarikh lahir hanya jika anda kongsi."
                >
                  <ProfileForm profile={profile} />
                </SettingsSection>
              </>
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
            id: "einvoice",
            title: "Maklumat cukai",
            content: (
              <SettingsSection
                title="Maklumat cukai saya"
                description="Maklumat anda sendiri, untuk diberi kepada penjual apabila anda meminta e-Invois, atas nama sendiri atau perniagaan. Perniagaan di sini juga ada halaman sendiri dalam menu sisi. Hanya anda melihatnya."
              >
                <TaxProfilesTable
                  profiles={taxProfiles}
                  addresses={addresses}
                  canCheck={canCheckWithLhdn()}
                  contact={{ email: user.email, phone: profile.phone ?? "" }}
                />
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
          {
            id: "usage",
            title: "Penggunaan",
            content: (
              <SettingsSection
                title={`Pelan ${plan.name}`}
                description="Apa yang anda sudah gunakan, dan had pelan ini."
              >
                <UsageList
                  usages={[
                    {
                      label: "Circle keluarga",
                      used: circles.length,
                      limit: plan.circles,
                    },
                    {
                      label: "Alamat",
                      used: addresses.length,
                      limit: plan.addresses,
                    },
                    {
                      label: "Perniagaan",
                      used: taxProfiles.filter(({ idType }) => idType === "BRN")
                        .length,
                      limit: plan.businesses,
                    },
                  ]}
                />
              </SettingsSection>
            ),
          },
        ]}
      />
    </>
  )
}
