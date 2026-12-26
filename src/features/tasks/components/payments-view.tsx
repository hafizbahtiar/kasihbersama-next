"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageIcon,
  PencilIcon,
  PlusIcon,
  ReceiptTextIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import {
  canDoTasks,
  canManagePersons,
} from "@/features/circles/lib/permissions"
import type { Circle } from "@/features/circles/types/circle"
import {
  addSaleAction,
  editSaleAction,
  removeSaleAction,
} from "@/features/sales/actions/sale-actions"
import { SaleForm } from "@/features/sales/components/sale-form"
import { resultOf, saleTitle, soldSen } from "@/features/sales/lib/profit"
import type { Sale, SaleInput } from "@/features/sales/types/sale"
import { CopyTaxProfile } from "@/features/profile/components/copy-tax-profile"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDay, inMalaysia } from "@/shared/lib/format-date"
import { formatSen } from "@/shared/lib/format-money"
import { cn } from "@/shared/lib/utils"

import {
  addPersonalReceiptAction,
  editPersonalPaymentAction,
  removePersonalPaymentAction,
} from "../actions/personal-task-actions"
import {
  addReceiptAction,
  editPaymentAction,
  removePaymentAction,
} from "../actions/task-actions"
import {
  BUSINESS_CATEGORIES,
  categoryLabel,
  RECEIPT_CATEGORIES,
} from "../lib/categories"
import { stepOf } from "../lib/e-invoice"
import {
  monthAfter,
  monthBefore,
  monthTitle,
  totalsByCategory,
  totalSen,
} from "../lib/payments"
import type {
  Business,
  EInvoiceStep,
  ReceiptDetailsInput,
  ReceiptInput,
  SeenPayment,
  Task,
} from "../types/task"
import { EInvoiceChip } from "./e-invoice-chip"
import { EInvoiceForm } from "./e-invoice-form"
import { PaymentDetails } from "./payment-details"
import { PaymentForm } from "./payment-form"
import { QrDialog } from "./qr-dialog"
import { asReceiptInput, ReceiptForm } from "./receipt-form"
import { YearFileMenu } from "./year-file-menu"

/** What was spent, or for a business also what it sold. */
type Row = Task | Sale
const isSale = (row: Row): row is Sale => "soldOn" in row
const dayOf = (row: Row) => (isSale(row) ? row.soldOn : row.paidOn!)
const titleOf = (row: Row) => (isSale(row) ? saleTitle(row) : row.title)
const SALE = "Jualan"

const helper = createDataTableColumnHelper<Row>()

const filterOf = (categories: readonly { label: string }[]) => ({
  columnId: "category",
  label: "Jenis",
  options: categories.map(({ label }) => ({ value: label, label })),
})
const HOME_FILTER = filterOf(RECEIPT_CATEGORIES)
const BUSINESS_FILTER = filterOf([{ label: SALE }, ...BUSINESS_CATEGORIES])

type Dialog =
  | { kind: "add" | "addSale" }
  | { kind: "editSale" | "removeSale"; sale: Sale }
  | {
      kind: "open" | "edit" | "remove" | "scan" | "copy" | "received"
      payment: Task
    }

const whoRecorded = ({ completedByName }: Task) =>
  completedByName ?? "Akaun yang sudah dipadam"
const seenOf = (payment: Task): SeenPayment => ({
  title: payment.title,
  category: payment.category,
  businessId: payment.businessId,
  amountSen: payment.amountSen,
  paidOn: payment.paidOn,
  photoId: payment.photoId,
  details: payment.details,
  items: payment.items,
})

/** What was spent in one month: a circle's, or what only the reader sees. */
export function PaymentsView({
  readBy,
  circle,
  businesses = [],
  businessId,
  years = [],
  userId,
  payments,
  sales = [],
  customers = [],
  lastMonth,
  lastSold = null,
  unpaid,
  month,
  isCurrentMonth,
  href,
}: {
  /** Which AI provider reads receipts, if any. */
  readBy?: string
  circle?: Circle
  /** The reader's own, on the page of what they spend themself. */
  businesses?: Business[]
  /** The one these are for. Undefined for oneself, or a circle. */
  businessId?: string
  /** The years of that business there is a file of. */
  years?: string[]
  userId: string
  payments: Task[]
  /** What that business sold this month. */
  sales?: Sale[]
  /** Whom it may have sold to. */
  customers?: { id: string; name: string; phone: string | null }[]
  /** The total of the month before, in sen. */
  lastMonth: number
  /** What was sold the month before, or null when none was recorded. */
  lastSold?: number | null
  /** Bills still to pay this month. */
  unpaid: Task[]
  month: string
  isCurrentMonth: boolean
  /** This page, to which the month is added. */
  href: string
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const close = () => setDialog(undefined)
  const canAdd = !circle || canDoTasks(circle.role)
  const canRemove = (payment: Task) =>
    canAdd &&
    (!circle || payment.createdBy === userId || canManagePersons(circle.role))
  // Anyone may correct a bill, as anyone may pay it.
  const canEdit = (payment: Task) =>
    payment.isReceipt ? canRemove(payment) : canAdd
  const withoutGuess = unpaid.filter(({ amountSen }) => !amountSen).length
  // As it is now: its e-invoice moves on while the dialog stays open.
  const current =
    dialog && "payment" in dialog
      ? payments.find(({ id }) => id === dialog.payment.id)
      : undefined
  const opened = dialog?.kind === "open" ? current : undefined
  const scanning = dialog?.kind === "scan" ? current : undefined
  const copying = dialog?.kind === "copy" ? current : undefined
  const received = dialog?.kind === "received" ? current : undefined
  const reopen = () =>
    setDialog(current ? { kind: "open", payment: current } : undefined)
  const editing = dialog?.kind === "edit" ? dialog.payment : undefined
  const editingSale = dialog?.kind === "editSale" ? dialog.sale : undefined
  const removingSale = dialog?.kind === "removeSale" ? dialog.sale : undefined
  const business = businesses.find(({ id }) => id === businessId)
  const spent = totalSen(payments)
  const sold = soldSen(sales)
  const result = resultOf(sold, spent)
  const lastResult = resultOf(lastSold, lastMonth)
  const rows: Row[] = sales.length
    ? [...sales, ...payments].sort((a, b) => dayOf(b).localeCompare(dayOf(a)))
    : payments
  const removing = dialog?.kind === "remove" ? dialog.payment : undefined

  const audience = circle
    ? "Semua ahli circle boleh melihatnya."
    : "Hanya anda boleh melihatnya."

  async function save(input: ReceiptInput) {
    if (editing) {
      const seen = seenOf(editing)
      await unwrap(
        circle
          ? editPaymentAction(circle.id, editing.id, seen, input)
          : editPersonalPaymentAction(editing.id, seen, input)
      )
    } else {
      const id = crypto.randomUUID()
      await unwrap(
        circle
          ? addReceiptAction(circle.id, input, id)
          : addPersonalReceiptAction(input, id)
      )
    }
    close()
    toast.success(editing ? "Disimpan." : "Resit ditambah.")
    router.refresh()
  }

  async function saveSale(input: SaleInput) {
    await unwrap(
      editingSale
        ? editSaleAction(editingSale.id, input)
        : addSaleAction(businessId!, input, crypto.randomUUID())
    )
    close()
    toast.success(editingSale ? "Disimpan." : "Jualan ditambah.")
    router.refresh()
  }

  function editDetails(receipt: Task, change: Partial<ReceiptDetailsInput>) {
    const input = asReceiptInput(receipt)
    const changed = { ...input, details: { ...input.details, ...change } }
    const seen = seenOf(receipt)
    return unwrap(
      circle
        ? editPaymentAction(circle.id, receipt.id, seen, changed)
        : editPersonalPaymentAction(receipt.id, seen, changed)
    )
  }

  function markStep(receipt: Task, step: EInvoiceStep | null) {
    void run(
      () => editDetails(receipt, { eInvoiceStep: step ?? "" }),
      "Status e-Invois disimpan."
    )
  }
  function markAsked(receipt: Task) {
    reopen()
    markStep(receipt, "asked")
  }

  const columns = helper.columns([
    helper.accessor(titleOf, {
      id: "title",
      header: business ? "Rekod" : "Belanja",
      cell: ({ getValue, row: { original: payment } }) => (
        <span className="flex items-center gap-1.5">
          <span>
            <CellText>{getValue()}</CellText>
            {!isSale(payment) && payment.items ? (
              <span className="text-sm text-muted-foreground">
                {payment.items.length} barang
              </span>
            ) : null}
            {isSale(payment) && payment.customerName ? (
              <span className="text-sm text-muted-foreground">
                <CellText>{payment.customerName}</CellText>
              </span>
            ) : null}
          </span>
          {!isSale(payment) && payment.photoId ? (
            <ImageIcon
              aria-label="Ada gambar"
              className="size-4 shrink-0 text-muted-foreground"
            />
          ) : null}
        </span>
      ),
    }),
    // Second, so a phone shows it without scrolling.
    helper.accessor("amountSen", {
      header: "Jumlah",
      cell: ({ getValue, row: { original } }) =>
        isSale(original) ? (
          <span className="text-emerald-700 tabular-nums dark:text-emerald-300">
            + {formatSen(getValue()!)}
          </span>
        ) : (
          <span className="tabular-nums">{formatSen(getValue()!)}</span>
        ),
    }),
    helper.accessor(
      (row) => (isSale(row) ? SALE : categoryLabel(row.category!)),
      {
        id: "category",
        header: "Jenis",
        filterFn: "equalsString",
      }
    ),
    ...(circle
      ? [
          helper.accessor((row) => (isSale(row) ? "" : whoRecorded(row)), {
            id: "who",
            header: "Direkod oleh",
            cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
          }),
        ]
      : []),
    helper.accessor(dayOf, {
      id: "paidOn",
      header: "Tarikh",
      cell: ({ getValue }) => formatDay(getValue()),
    }),
    ...(payments.some(stepOf)
      ? [
          helper.accessor((row) => (isSale(row) ? "" : (stepOf(row) ?? "")), {
            id: "eInvoice",
            header: "e-Invois",
            filterFn: "equalsString",
            cell: ({ row: { original: payment } }) =>
              isSale(payment) ? null : (
                <EInvoiceChip
                  payment={payment}
                  today={inMalaysia(new Date()).day}
                />
              ),
          }),
        ]
      : []),
    ...(canAdd
      ? [
          helper.display({
            id: "action",
            header: () => <span className="flex justify-end">Tindakan</span>,
            enableSorting: false,
            cell: ({ row: { original: payment } }) => (
              <TableActions
                about={titleOf(payment)}
                actions={
                  isSale(payment)
                    ? [
                        {
                          label: "Sunting",
                          icon: PencilIcon,
                          isDisabled: isBusy,
                          onPress: () =>
                            setDialog({ kind: "editSale", sale: payment }),
                        },
                        {
                          label: "Buang",
                          icon: Trash2Icon,
                          tone: "danger",
                          isDisabled: isBusy,
                          onPress: () =>
                            setDialog({ kind: "removeSale", sale: payment }),
                        },
                      ]
                    : [
                        canEdit(payment) && {
                          label: "Sunting",
                          icon: PencilIcon,
                          isDisabled: isBusy,
                          onPress: () => setDialog({ kind: "edit", payment }),
                        },
                        canRemove(payment) && {
                          label: "Buang",
                          icon: Trash2Icon,
                          tone: "danger",
                          isDisabled: isBusy,
                          onPress: () => setDialog({ kind: "remove", payment }),
                        },
                      ]
                }
              />
            ),
          }),
        ]
      : []),
  ])

  return (
    <>
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            <LinkButton
              href={`${href}month=${monthBefore(month)}`}
              variant="ghost"
              size="icon"
              aria-label="Bulan sebelumnya"
              className="-ml-2"
            >
              <ChevronLeftIcon />
            </LinkButton>
            <h2 className="text-lg font-semibold">{monthTitle(month)}</h2>
            {isCurrentMonth ? null : (
              <LinkButton
                href={`${href}month=${monthAfter(month)}`}
                variant="ghost"
                size="icon"
                aria-label="Bulan seterusnya"
              >
                <ChevronRightIcon />
              </LinkButton>
            )}
            {businessId && years.length ? (
              <div className="ml-auto">
                <YearFileMenu businessId={businessId} years={years} />
              </div>
            ) : null}
          </div>
          {business ? (
            <p className="text-sm text-muted-foreground">{result.label}</p>
          ) : null}
          <p
            className={cn(
              "text-3xl font-semibold tabular-nums",
              result.isLoss && "text-destructive"
            )}
          >
            {formatSen(result.sen)}
          </p>
          <div className="text-sm text-muted-foreground">
            <p>
              {monthTitle(monthBefore(month))}:{" "}
              {business ? `${lastResult.label.toLowerCase()} ` : ""}
              {formatSen(lastResult.sen)}
            </p>
            {isCurrentMonth && unpaid.length ? (
              <p>
                {unpaid.length} bil belum dibayar
                {withoutGuess < unpaid.length
                  ? `, kira-kira ${formatSen(totalSen(unpaid))}`
                  : ""}
                {withoutGuess && withoutGuess < unpaid.length
                  ? ` tanpa ${withoutGuess} bil yang belum ada anggaran`
                  : ""}
                {sold === null ? "" : ". Belum ditolak daripada anggaran ini."}
              </p>
            ) : null}
          </div>
        </div>
        {sold === null ? null : (
          <dl className="grid gap-x-10 gap-y-2.5 border-t pt-4 text-sm font-medium sm:grid-cols-2">
            {[[SALE, sold] as const, ["Belanja", spent] as const].map(
              ([label, total]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt>{label}</dt>
                  <dd className="tabular-nums">{formatSen(total)}</dd>
                </div>
              )
            )}
          </dl>
        )}
        {payments.length ? (
          <dl className="grid gap-x-10 gap-y-2.5 text-sm sm:grid-cols-2">
            {totalsByCategory(payments).map(([category, total]) => (
              <div key={category} className="flex justify-between gap-3">
                <dt className="min-w-0">{categoryLabel(category)}</dt>
                <dd className="shrink-0 tabular-nums">{formatSen(total)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        onRowOpen={(row) =>
          setDialog(
            isSale(row)
              ? { kind: "editSale", sale: row }
              : { kind: "open", payment: row }
          )
        }
        opensFromAddress
        pageSize={10}
        searchable
        searchPlaceholder={business ? "Cari rekod..." : "Cari belanja..."}
        filter={businessId ? BUSINESS_FILTER : HOME_FILTER}
        toolbarActions={
          business ? (
            <Button
              variant="outline"
              size="sm"
              onPress={() => setDialog({ kind: "add" })}
            >
              <PlusIcon />
              Tambah resit
            </Button>
          ) : null
        }
        onAdd={
          canAdd
            ? () => setDialog({ kind: business ? "addSale" : "add" })
            : undefined
        }
        addLabel={business ? "Tambah jualan" : "Tambah resit"}
        showColumnToggle={false}
        emptyIcon={<ReceiptTextIcon />}
        emptyTitle={
          business ? "Tiada rekod bulan ini" : "Tiada belanja direkod bulan ini"
        }
        emptyDescription={
          business
            ? "Jualan, resit dan bil yang sudah dibayar muncul di sini."
            : "Resit yang ditambah dan bil yang sudah dibayar muncul di sini."
        }
      />
      <DialogPresence>
        {opened ? (
          <PaymentDetails
            payment={opened}
            recordedBy={circle && whoRecorded(opened)}
            isBusy={isBusy}
            eInvoice={
              canEdit(opened)
                ? {
                    onStep: (step) => markStep(opened, step),
                    onScan: () => setDialog({ kind: "scan", payment: opened }),
                    onCopy: () => setDialog({ kind: "copy", payment: opened }),
                    onType: () =>
                      setDialog({ kind: "received", payment: opened }),
                  }
                : undefined
            }
            onClose={close}
            onEdit={
              canEdit(opened)
                ? () => setDialog({ kind: "edit", payment: opened })
                : undefined
            }
            onRemove={
              canRemove(opened)
                ? () => setDialog({ kind: "remove", payment: opened })
                : undefined
            }
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {scanning ? (
          <QrDialog
            photoId={scanning.photoId}
            taxProfileId={businessId}
            onClose={reopen}
            onAsked={() => markAsked(scanning)}
            onLhdn={(eInvoiceLink) => {
              reopen()
              void run(
                () => editDetails(scanning, { eInvoiceLink }),
                "e-Invois ini sudah dikeluarkan. Pautannya disimpan."
              )
            }}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {copying ? (
          <ResponsiveDialog
            isOpen
            onOpenChange={reopen}
            title="Maklumat cukai saya"
            description="Beri kepada kedai supaya e-Invois dikeluarkan atas nama anda."
            className="sm:max-w-md"
            footer={
              <>
                <Button variant="outline" onPress={reopen}>
                  Kembali
                </Button>
                <Button variant="outline" onPress={() => markAsked(copying)}>
                  Sudah minta
                </Button>
              </>
            }
          >
            <CopyTaxProfile preferredId={businessId} />
          </ResponsiveDialog>
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {received ? (
          <EInvoiceForm
            values={asReceiptInput(received).details}
            onClose={reopen}
            onSave={async (change) => {
              await editDetails(received, change)
              reopen()
              toast.success("Disimpan.")
              router.refresh()
            }}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {editing && !editing.isReceipt ? (
          <PaymentForm
            bill={editing}
            businesses={businesses}
            description={audience}
            onClose={close}
            onSave={save}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "add" || editing?.isReceipt ? (
          <ReceiptForm
            receipt={editing}
            readBy={readBy}
            businesses={businesses}
            businessId={businessId}
            description={audience}
            onClose={close}
            onSave={save}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {business && (dialog?.kind === "addSale" || editingSale) ? (
          <SaleForm
            sale={editingSale}
            businessName={business.name}
            customers={customers}
            onClose={close}
            onSave={saveSale}
          />
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={Boolean(removingSale)}
        onOpenChange={close}
        title="Buang jualan?"
        description={`${formatSen(removingSale?.amountSen ?? 0)} dibuang daripada jualan bulan ini, dan tidak boleh dipulihkan.`}
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          const { id } = removingSale!
          void run(() => unwrap(removeSaleAction(id)), "Dibuang.")
        }}
      />
      <ConfirmDialog
        isOpen={Boolean(removing)}
        onOpenChange={close}
        title={removing?.isReceipt ? "Buang resit?" : "Buang rekod bayaran?"}
        description={`${removing?.title}, ${formatSen(removing?.amountSen ?? 0)}, dibuang daripada jumlah bulan ini bersama gambarnya, dan tidak boleh dipulihkan.`}
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          const seen = seenOf(removing!)
          const { id } = removing!
          void run(
            () =>
              unwrap(
                circle
                  ? removePaymentAction(circle.id, id, seen)
                  : removePersonalPaymentAction(id, seen)
              ),
            "Dibuang."
          )
        }}
      />
    </>
  )
}
