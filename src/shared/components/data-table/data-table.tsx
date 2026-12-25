"use client"

import { useState, type ReactNode } from "react"
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronsUpDownIcon,
} from "lucide-react"
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_equalsString,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table"

import { DataTablePagination } from "@/shared/components/data-table/pagination"
import {
  DataTableEmpty,
  DataTableToolbar,
  type DataTableColumnToggle,
  type DataTableFilter,
} from "@/shared/components/data-table/toolbar"
import {
  RowDetails,
  type OpenedRow,
} from "@/shared/components/data-table/row-details"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { Button } from "@/shared/components/ui/button"
import { Skeleton } from "@/shared/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import { useOpenFromAddress } from "@/shared/hooks/use-open-from-address"
import { cn } from "@/shared/lib/utils"

const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
    equalsString: filterFn_equalsString,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
  },
})

export type DataTableFeatures = typeof dataTableFeatures

export type DataTableColumnDef<
  TData extends RowData,
  TValue = unknown,
> = ColumnDef<DataTableFeatures, TData, TValue>

export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>()
}

interface DataTableProps<TData extends RowData> extends TableViewProps<TData> {
  /**
   * For records without a page: pressing a row shows all of it in a dialog with
   * this title. Those with a page have `rowHref`.
   */
  detailTitle?: (row: TData) => string
  /** Whether `?open=<row id>` in the address opens that row's details. */
  opensFromAddress?: boolean
}

/**
 * The open details live apart from the table, so that opening them does not draw
 * every row again first.
 */
export function DataTable<TData extends RowData>({
  detailTitle,
  opensFromAddress,
  ...props
}: DataTableProps<TData>) {
  const [opened, setOpened] = useState<OpenedRow>()
  return (
    <>
      <TableView
        {...props}
        detailTitle={detailTitle}
        opensFromAddress={opensFromAddress}
        onDetails={setOpened}
      />
      <DialogPresence>
        {opened ? (
          <RowDetails row={opened} onClose={() => setOpened(undefined)} />
        ) : null}
      </DialogPresence>
    </>
  )
}

interface TableViewProps<TData extends RowData> {
  /** The page a row opens. */
  rowHref?: (row: TData) => string
  /** For a table that shows a row's details its own way. */
  onRowOpen?: (row: TData) => void
  columns: Array<ColumnDef<DataTableFeatures, TData, unknown>>
  data: TData[]
  emptyState?: ReactNode
  emptyTitle?: string
  emptyDescription?: string
  emptyIcon?: ReactNode
  emptyAction?: ReactNode
  className?: string
  pageSize?: number
  paginate?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  filter?: DataTableFilter
  toolbarStart?: ReactNode
  toolbarActions?: ReactNode
  /** Butang utama jadual, di kanan sebaris dengan carian. */
  onAdd?: () => void
  addLabel?: string
  /** Menu "Lajur". Matikan hanya bila setiap lajur wajib dilihat. */
  showColumnToggle?: boolean
  getRowId?: (originalRow: TData, index: number) => string
  isLoading?: boolean
  errorMessage?: string
  onRetry?: () => void
  manualPagination?: boolean
  pageIndex?: number
  pageCount?: number
  rowCount?: number
  onPageChange?: (pageIndex: number) => void
  onPageSizeChange?: (pageSize: number) => void
}

function TableView<TData extends RowData>({
  rowHref,
  onRowOpen,
  detailTitle,
  opensFromAddress,
  onDetails,
  columns,
  data,
  emptyState,
  emptyTitle = "Tiada rekod",
  emptyDescription = "Tiada rekod untuk dipaparkan.",
  emptyIcon,
  emptyAction,
  className,
  pageSize = 5,
  paginate = true,
  searchable = false,
  searchPlaceholder = "Cari...",
  filter,
  toolbarStart,
  toolbarActions,
  onAdd,
  addLabel,
  showColumnToggle = true,
  getRowId,
  isLoading = false,
  errorMessage,
  onRetry,
  manualPagination = false,
  pageIndex: controlledPageIndex,
  pageCount: controlledPageCount,
  rowCount: controlledRowCount,
  onPageChange,
  onPageSizeChange,
}: DataTableProps<TData> & { onDetails: (row: OpenedRow) => void }) {
  // The table changes inside while staying the same object, which the React
  // Compiler cannot see. It still skips this whole table when no prop changed.
  "use no memo"

  const table = useTable(
    {
      features: dataTableFeatures,
      columns,
      data,
      getRowId,
      globalFilterFn: "includesString",
      initialState: {
        pagination: {
          pageIndex: controlledPageIndex ?? 0,
          pageSize: paginate ? pageSize : Number.POSITIVE_INFINITY,
        },
        globalFilter: "",
      },
    },
    (state) => ({
      sorting: state.sorting,
      pagination: state.pagination,
      globalFilter: state.globalFilter,
      columnFilters: state.columnFilters,
      columnVisibility: state.columnVisibility,
    })
  )

  if (
    manualPagination &&
    controlledPageIndex !== undefined &&
    table.state.pagination.pageIndex !== controlledPageIndex
  ) {
    table.setPageIndex(controlledPageIndex)
  }

  const rows = manualPagination
    ? table.getCoreRowModel().rows
    : table.getRowModel().rows
  const pageCount = manualPagination
    ? (controlledPageCount ?? 1)
    : table.getPageCount()
  const rowCount = manualPagination
    ? (controlledRowCount ?? data.length)
    : table.getRowCount()
  const from =
    rowCount === 0
      ? 0
      : table.state.pagination.pageIndex * table.state.pagination.pageSize + 1
  const to = Math.min(rowCount, from + rows.length - 1)
  const searchValue = String(table.state.globalFilter ?? "")
  const filterColumn = filter ? table.getColumn(filter.columnId) : undefined
  const filterValue = String(filterColumn?.getFilterValue() ?? "all")
  const hasActiveQuery =
    searchValue.trim().length > 0 ||
    (filterValue !== "" && filterValue !== "all")

  function resetQuery() {
    table.setGlobalFilter("")
    filterColumn?.setFilterValue(undefined)
    table.setPageIndex(0)
  }

  // Lajur tindakan tidak boleh disembunyikan: menyembunyikannya membuang
  // satu-satunya jalan ke setiap tindakan baris.
  const columnToggles: DataTableColumnToggle[] = showColumnToggle
    ? table
        .getAllColumns()
        .filter((column) => column.getCanHide() && column.id !== "action")
        .map((column) => ({
          id: column.id,
          label:
            typeof column.columnDef.header === "string"
              ? column.columnDef.header
              : column.id,
          isVisible: column.getIsVisible(),
          toggle: () => column.toggleVisibility(),
        }))
    : []

  function openRow(row: (typeof rows)[number]) {
    if (onRowOpen) {
      onRowOpen(row.original)
      return
    }
    const cells = row.getAllCells().map((cell) => ({
      id: cell.column.id,
      label: String(cell.column.columnDef.header),
      value: <table.FlexRender cell={cell} />,
    }))
    onDetails({
      title: detailTitle?.(row.original) ?? "",
      fields: cells.filter(({ id }) => id !== "action"),
      actions: cells.find(({ id }) => id === "action")?.value,
    })
  }
  useOpenFromAddress((id) => {
    // Not only this page of the table.
    const row = opensFromAddress
      ? table.getCoreRowModel().rows.find((each) => each.id === id)
      : undefined
    if (row) {
      openRow(row)
    }
    return Boolean(row)
  })
  const canOpen = Boolean(rowHref ?? onRowOpen ?? detailTitle)

  const sourceEmpty = data.length === 0 && !isLoading && !errorMessage

  const defaultEmpty = (
    <DataTableEmpty
      icon={emptyIcon}
      title={hasActiveQuery ? "Tiada rekod sepadan" : emptyTitle}
      description={
        hasActiveQuery
          ? "Cuba kata kunci lain atau kosongkan tapisan."
          : emptyDescription
      }
      action={
        hasActiveQuery ? (
          <Button variant="outline" onPress={resetQuery}>
            Kosongkan carian
          </Button>
        ) : (
          (emptyAction ??
          (onAdd ? (
            <Button onPress={onAdd}>{addLabel ?? "Tambah"}</Button>
          ) : null))
        )
      }
    />
  )

  return (
    <div className={cn("flex w-full flex-col gap-5", className)}>
      {toolbarStart}

      {/* Its parts fit the width of the card, which the sidebar changes. */}
      <div className="@container flex flex-col gap-3">
        <DataTableToolbar
          actions={toolbarActions}
          searchable={searchable && !sourceEmpty}
          searchPlaceholder={searchPlaceholder}
          searchValue={searchValue}
          onSearchChange={(value) => {
            table.setGlobalFilter(value)
            table.setPageIndex(0)
          }}
          columnToggles={sourceEmpty ? [] : columnToggles}
          addLabel={addLabel}
          onAdd={onAdd}
          filter={sourceEmpty ? undefined : filter}
          filterValue={filterValue}
          onFilterChange={(value) => {
            filterColumn?.setFilterValue(value === "all" ? undefined : value)
            table.setPageIndex(0)
          }}
        />

        <div
          className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10"
          aria-busy={isLoading}
        >
          {isLoading ? (
            <DataTableSkeleton columnCount={Math.max(columns.length, 4)} />
          ) : errorMessage ? (
            <DataTableEmpty
              title="Gagal memuatkan data"
              description={errorMessage}
              action={
                onRetry ? (
                  <Button variant="outline" onPress={onRetry}>
                    Cuba lagi
                  </Button>
                ) : undefined
              }
            />
          ) : sourceEmpty ? (
            (emptyState ?? defaultEmpty)
          ) : (
            <Table aria-label="Jadual data" selectionMode="none">
              <TableHeader>
                {table.getHeaderGroups().flatMap((headerGroup) =>
                  headerGroup.headers.map((header, headerIndex) => {
                    const sorted = header.column.getIsSorted()
                    const canSort = header.column.getCanSort()

                    return (
                      <TableHead
                        key={header.id}
                        id={header.id}
                        isRowHeader={headerIndex === 0}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <Button
                            variant="ghost"
                            className="-ml-2 px-2 font-medium"
                            onPress={() => header.column.toggleSorting()}
                          >
                            <table.FlexRender header={header} />
                            {sorted === "asc" ? (
                              <ChevronUpIcon />
                            ) : sorted === "desc" ? (
                              <ChevronDownIcon />
                            ) : (
                              <ChevronsUpDownIcon className="text-muted-foreground" />
                            )}
                          </Button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    )
                  })
                )}
                {rowHref ? (
                  <TableHead id="open" className="w-0">
                    <span className="sr-only">Buka</span>
                  </TableHead>
                ) : null}
              </TableHeader>
              <TableBody
                className="data-empty:h-auto"
                renderEmptyState={() => defaultEmpty}
              >
                {rows.map((row) => (
                  <TableRow
                    key={row.id}
                    id={row.id}
                    href={rowHref?.(row.original)}
                    onAction={
                      canOpen && !rowHref ? () => openRow(row) : undefined
                    }
                    className={cn(
                      "outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
                      canOpen && "cursor-pointer"
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} id={cell.id}>
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                    {rowHref ? (
                      <TableCell id={`${row.id}-open`} className="pl-0">
                        <ChevronRightIcon className="size-4 text-muted-foreground" />
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {paginate && !isLoading && rowCount > 0 ? (
          <DataTablePagination
            pageIndex={table.state.pagination.pageIndex}
            pageCount={pageCount}
            pageSize={table.state.pagination.pageSize}
            rowCount={rowCount}
            from={from}
            to={to}
            canPreviousPage={table.getCanPreviousPage()}
            canNextPage={table.getCanNextPage()}
            onPageChange={(nextPage) => {
              if (manualPagination) {
                onPageChange?.(nextPage)
                return
              }
              table.setPageIndex(nextPage)
            }}
            onPageSizeChange={(nextSize) => {
              if (manualPagination) {
                onPageSizeChange?.(nextSize)
                return
              }
              table.setPageSize(nextSize)
              table.setPageIndex(0)
            }}
          />
        ) : null}
      </div>
    </div>
  )
}

function DataTableSkeleton({ columnCount }: { columnCount: number }) {
  return (
    <div className="divide-y" aria-hidden="true">
      <div className="flex items-center gap-4 px-4 py-3">
        {Array.from({ length: columnCount }, (_, index) => (
          <Skeleton
            key={index}
            className="h-4"
            style={{ width: `${Math.max(12, 28 - index * 4)}%` }}
          />
        ))}
      </div>
      {Array.from({ length: 6 }, (_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-4 px-4 py-3">
          {Array.from({ length: columnCount }, (_, index) => (
            <Skeleton
              key={index}
              className="h-4"
              style={{ width: `${Math.max(10, 24 - index * 3)}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
