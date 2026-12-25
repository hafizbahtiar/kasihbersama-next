import type { Metadata } from "next"

import { AiSettingsTable } from "@/features/system/components/ai-settings-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import {
  getAiSettingService,
  getReadyAiProviders,
} from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"

export const metadata: Metadata = { title: "Model AI" }

export default async function AiPage() {
  const user = await openSystemPage("/system/ai")

  return (
    <>
      <SystemHeading
        title="Model AI"
        description="Pilih model yang menjawab bagi setiap ciri."
      />
      <AiSettingsTable
        rows={await getAiSettingService().list(user)}
        ready={getReadyAiProviders()}
      />
    </>
  )
}
