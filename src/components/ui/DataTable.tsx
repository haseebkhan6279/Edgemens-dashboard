"use client";
import {
  createSortedRowModel, rowSortingFeature, sortFn_alphanumeric, sortFn_basic, sortFn_datetime, sortFn_text, tableFeatures, useTable,
  type ColumnDef, type RowData, type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { useState } from "react";

/** Shared feature set for every table in the app (TanStack Table v9). */
export const tableFx = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, text: sortFn_text, datetime: sortFn_datetime },
});
export type Col<T extends RowData> = ColumnDef<typeof tableFx, T, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Sortable desktop table. Pair with a mobile card list on small screens. */
export function DataTable<T extends RowData>({ data, columns, onRowClick, initialSort }: { data: T[]; columns: Col<T>[]; onRowClick?: (row: T) => void; initialSort?: SortingState }) {
  const [sorting, setSorting] = useState<SortingState>(initialSort ?? []);
  const table = useTable({ features: tableFx, columns, data, state: { sorting }, onSortingChange: setSorting });
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id} className="border-b border-gray-100 dark:border-gray-800">
              {hg.headers.map((h) => {
                const sorted = h.column.getIsSorted();
                return (
                  <th key={h.id} className="px-4 py-3 text-start text-xs font-medium tracking-wide text-gray-500 uppercase" aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}>
                    {h.isPlaceholder ? null : h.column.getCanSort() ? (
                      <button type="button" onClick={h.column.getToggleSortingHandler()} className="inline-flex items-center gap-1 uppercase hover:text-gray-800 dark:hover:text-gray-200">
                        <table.FlexRender header={h} />
                        {sorted === "asc" ? <ArrowUp className="size-3.5" /> : sorted === "desc" ? <ArrowDown className="size-3.5" /> : <ChevronsUpDown className="size-3.5 opacity-40" />}
                      </button>
                    ) : <table.FlexRender header={h} />}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id} onClick={onRowClick ? () => onRowClick(r.original) : undefined}
              className={`border-b border-gray-100 last:border-0 dark:border-gray-800 ${onRowClick ? "cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5" : ""}`}>
              {r.getAllCells().map((c) => <td key={c.id} className="px-4 py-3 text-gray-700 dark:text-gray-300"><table.FlexRender cell={c} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
