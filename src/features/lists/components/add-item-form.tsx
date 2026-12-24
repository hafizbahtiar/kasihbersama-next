"use client"

import { ArrowUpIcon, PlusIcon } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/shared/components/ui/input-group"
import { useFormGuard } from "@/shared/hooks/use-form-guard"

/** Empty again at once, so the next one can be typed while this one is saved. */
export function AddItemForm({
  hasAmounts,
  onAdd,
}: {
  hasAmounts: boolean
  /** Answers false when it was not added. */
  onAdd: (text: string) => Promise<boolean>
}) {
  const { formRef } = useFormGuard()

  return (
    <form
      method="post"
      ref={formRef}
      onSubmit={async (event) => {
        event.preventDefault()
        const form = event.currentTarget
        const input = form.elements.namedItem("text") as HTMLInputElement
        const text = input.value
        form.reset()
        input.focus()
        if (!(await onAdd(text)) && !input.value) {
          // Give back what they typed.
          input.value = text
        }
      }}
    >
      <InputGroup className="h-12 rounded-xl bg-muted/60 pr-1">
        <InputGroupAddon className="pl-3.5">
          <PlusIcon className="size-5" />
        </InputGroupAddon>
        <InputGroupInput
          name="text"
          aria-label={
            hasAmounts
              ? "Tambah barang, seperti Telur 2 papan. Asingkan dengan koma."
              : "Tambah perkara. Asingkan dengan koma."
          }
          placeholder={
            hasAmounts ? "Telur 2 papan, gula 1 kg" : "Tambah perkara"
          }
          autoComplete="off"
          enterKeyHint="done"
          maxLength={500}
          required
          className="text-base md:text-base"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="submit"
            variant="default"
            size="icon-sm"
            aria-label="Tambah"
            className="size-10 rounded-lg"
          >
            <ArrowUpIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
