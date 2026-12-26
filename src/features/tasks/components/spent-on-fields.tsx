"use client"

import { useState } from "react"

import { ChoiceField } from "@/shared/components/form/choice-field"

import {
  BILL_CATEGORIES,
  BUSINESS_CATEGORIES,
  RECEIPT_CATEGORIES,
} from "../lib/categories"
import type { Business } from "../types/task"

const ME = "me"

/** Whom money is spent for, asked only of who has a business, and its type. */
export function SpentOnFields({
  isBill,
  businesses,
  businessId,
  category,
}: {
  isBill: boolean
  businesses: Business[]
  businessId?: string | null
  category?: string | null
}) {
  const start = businesses.some(({ id }) => id === businessId)
    ? businessId!
    : ME
  const [spentOn, setSpentOn] = useState(start)
  const types =
    spentOn === ME
      ? isBill
        ? BILL_CATEGORIES
        : RECEIPT_CATEGORIES
      : BUSINESS_CATEGORIES
  const likeliest =
    spentOn === ME
      ? isBill
        ? "other_bill"
        : "groceries"
      : isBill
        ? "utilities"
        : "stock"

  return (
    <>
      {businesses.length ? (
        <ChoiceField
          label="Belanja ini untuk"
          name="business"
          defaultValue={start}
          onChange={setSpentOn}
          options={[
            { value: ME, label: "Diri sendiri" },
            ...businesses.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
      ) : null}
      <ChoiceField
        // Each has its own types, but one business has those of another.
        key={String(spentOn === ME)}
        label={isBill ? "Jenis bil" : "Jenis"}
        name="category"
        defaultValue={
          types.find(({ value }) => value === category)?.value ?? likeliest
        }
        options={[...types]}
      />
    </>
  )
}

export function readBusiness(form: FormData) {
  const business = form.get("business")
  return typeof business === "string" && business !== ME ? business : null
}
