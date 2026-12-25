import {
  AiError,
  type AiReasoning,
} from "../../../infrastructure/ai/ai-model.ts"

const REASONING_LABELS: Record<AiReasoning, string> = {
  off: "Tanpa berfikir",
  low: "Rendah",
  medium: "Sederhana",
  high: "Tinggi",
  xhigh: "Sangat tinggi",
  max: "Maksimum",
}

export const reasoningLabel = (level: AiReasoning) => REASONING_LABELS[level]

const REASONS: Record<number, string> = {
  401: "Kunci API ditolak.",
  402: "Kredit tidak mencukupi.",
  403: "Kunci atau pelan ini tidak boleh menggunakan model itu.",
  422: "Model ini tidak dapat dijawab tanpa menyimpan data.",
  429: "Terlalu banyak permintaan. Cuba lagi sebentar.",
}

/** For super admins: why a provider did not answer. */
export function explainAiError(cause: unknown) {
  const status = cause instanceof AiError ? cause.status : undefined
  return status === undefined
    ? "Pembekal tidak menjawab dengan betul, atau terlalu lambat."
    : (REASONS[status] ?? `Pembekal menolak permintaan ini (kod ${status}).`)
}
