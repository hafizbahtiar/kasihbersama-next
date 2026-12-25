import type { AiModel } from "../../../infrastructure/ai/ai-model.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { mayBeJpeg, readJpeg } from "../../../shared/lib/read-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import {
  READS_A_DAY,
  readReceiptAnswer,
  RECEIPT_PROMPT,
} from "../lib/receipt-answer.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  /** Undefined when no key was set for it. */
  model: AiModel | undefined
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** Fills in a form from a picture. It saves nothing: the person checks first. */
export class ReceiptReader {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async read(user: AuthUser, picture: unknown) {
    const { model, limiter } = this.deps
    if (!model) {
      throw new AppError(
        "receipt.read.off",
        "Bacaan resit belum dihidupkan. Isi borang ini sendiri."
      )
    }
    // Counted before the picture is opened, which costs time and memory.
    if (!mayBeJpeg(picture)) {
      throw invalid()
    }
    if (!(await limiter.allow(`receipt:read:${user.id}`, READS_A_DAY, DAY))) {
      throw tooMany()
    }
    const content = await readJpeg(picture)
    if (!content) {
      throw invalid()
    }
    // Each one is paid for. This limit is for everyone together, so many new
    // accounts cannot spend it all.
    if (!(await limiter.allow("receipt:read", 300, DAY))) {
      throw tooMany()
    }
    const answer = await model
      .complete({
        system: RECEIPT_PROMPT,
        maxTokens: 6000,
        content: [
          { type: "text", text: "Read this receipt." },
          {
            type: "image",
            mime: "image/jpeg",
            base64: Buffer.from(content).toString("base64"),
          },
        ],
      })
      .catch((cause) => {
        logError("Reading a receipt:", cause)
        throw unreadable()
      })
    const draft = readReceiptAnswer(answer)
    if (draft === undefined) {
      logError("Reading a receipt:", new Error("The answer was not usable."))
      throw unreadable()
    }
    if (!draft) {
      throw new AppError(
        "receipt.read.not_receipt",
        "Gambar ini nampaknya bukan resit atau bil, atau terlalu kabur. Tukar gambar, atau isi borang ini sendiri."
      )
    }
    return draft
  }
}

const invalid = () =>
  new AppError(
    "receipt.photo.invalid",
    "Gambar resit ini tidak boleh digunakan."
  )

const tooMany = () =>
  new AppError(
    "rate_limit.exceeded",
    "Had bacaan resit hari ini sudah dicapai. Isi borang ini sendiri."
  )

const unreadable = () =>
  new AppError(
    "receipt.read.failed",
    "Resit tidak dapat dibaca sekarang. Cuba lagi, atau isi sendiri."
  )
