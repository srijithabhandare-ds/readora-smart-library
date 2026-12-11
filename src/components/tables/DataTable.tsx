import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, BookOpen } from 'lucide-react';
import { EmptyState } from '../feedback/EmptyState';
import { LoadingSkeleton } from '../feedback/LoadingSkeleton';
import { Pagination } from './Pagination';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  className?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  page?: number;
  totalPages?: number;
  totalElements?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  sortBy,
  sortDir = 'asc',
  onSort,
  page = 0,
  totalPages = 1,
  totalElements,
  pageSize = 10,
  onPageChange,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search query or active filters.',
  emptyAction,
}: DataTableProps<T>) {
  if (loading) {
    return <LoadingSkeleton rows={5} variant="table" />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E5E3DC] bg-[#F5F4EF]/80 text-xs font-semibold text-[#5C615D]">
              {columns.map((col) => {
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';
                const isSorted = sortBy === col.key;

                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-3 whitespace-nowrap ${alignClass} ${col.className ?? ''}`}
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        onClick={() => onSort(col.key)}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#5C615D] hover:text-[#172B3A]"
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-[#172B3A]" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-[#172B3A]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E3DC]">
            {data.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-[#F5F4EF]/50 transition-colors">
                {columns.map((col) => {
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right tabular-nums'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left';
                  return (
                    <td
                      key={col.key}
                      className={`px-4 py-3 text-[#262B2D] align-middle ${alignClass} ${col.className ?? ''}`}
                    >
                      {col.render(row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {onPageChange && (
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements ?? data.length}
          pageSize={pageSize}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
