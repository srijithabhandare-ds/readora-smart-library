import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, Plus, Wrench } from 'lucide-react';
import type {
  Book,
  CopyCondition,
  MaintenanceIssueType,
  MaintenanceRecord,
  MaintenanceStatus,
} from '../../types/domain';
import { maintenanceApi } from '../../services/maintenanceApi';
import { bookApi } from '../../services/bookApi';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/forms/SearchBar';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { Modal } from '../../components/dialogs/Modal';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/libraryRules';

export function AdminMaintenancePage() {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Report new issue modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState<{
    copyId: string;
    issueType: MaintenanceIssueType;
    initialStatus: MaintenanceStatus;
    description: string;
  }>({
    copyId: '',
    issueType: 'BROKEN_SPINE',
    initialStatus: 'AWAITING_INSPECTION',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Resolve / Update modal
  const [resolveTarget, setResolveTarget] = useState<MaintenanceRecord | null>(null);
  const [resolveForm, setResolveForm] = useState<{
    status: MaintenanceStatus;
    resolution: string;
    repairCostInr: string;
    restoreCopyCondition: CopyCondition;
    restoreAvailability: boolean;
  }>({
    status: 'REPAIRED',
    resolution: '',
    repairCostInr: '',
    restoreCopyCondition: 'GOOD',
    restoreAvailability: true,
  });

  // Condition History drawer modal
  const [historyTarget, setHistoryTarget] = useState<MaintenanceRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recs, bkPage] = await Promise.all([
        maintenanceApi.list({ search, status }),
        bookApi.listAdminBooks({ page: 0, size: 100 }),
      ]);
      setRecords(recs);
      setBooks(bkPage.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load maintenance records.');
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    load();
  }, [load]);

  const reportableCopies = useMemo(() => {
    return books.flatMap((b) =>
      (b.copies ?? [])
        .filter((c) => c.status !== 'ISSUED')
        .map((c) => ({ ...c, bookTitle: b.title }))
    );
  }, [books]);

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportForm.copyId || !reportForm.description.trim()) return;
    setSubmitting(true);
    try {
      const created = await maintenanceApi.report(reportForm);
      notify({
        title: 'Maintenance record logged',
        description: `Copy ${created.accessionNumber} quarantined from circulation (${created.id}).`,
        variant: 'success',
      });
      setReportOpen(false);
      setReportForm({
        copyId: '',
        issueType: 'BROKEN_SPINE',
        initialStatus: 'AWAITING_INSPECTION',
        description: '',
      });
      load();
    } catch (err) {
      notify({
        title: 'Report failed',
        description: err instanceof Error ? err.message : 'Could not log maintenance.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;
    setSubmitting(true);
    try {
      await maintenanceApi.update(resolveTarget.id, {
        status: resolveForm.status,
        resolution: resolveForm.resolution,
        repairCostInr: resolveForm.repairCostInr ? Number(resolveForm.repairCostInr) : undefined,
        restoreCopyCondition: resolveForm.restoreCopyCondition,
        restoreAvailability: resolveForm.restoreAvailability,
      });
      notify({
        title: 'Maintenance record updated',
        description:
          resolveForm.status === 'REPAIRED' && resolveForm.restoreAvailability
            ? `Copy ${resolveTarget.accessionNumber} restored to AVAILABLE circulation.`
            : `Updated ${resolveTarget.id} to ${resolveForm.status}.`,
        variant: 'success',
      });
      setResolveTarget(null);
      load();
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update maintenance record.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnDef<MaintenanceRecord>[] = [
    {
      key: 'id',
      header: 'Record / Copy',
      render: (m) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#172B3A]">{m.id}</p>
          <p className="font-mono text-[11px] text-[#828782]">{m.accessionNumber}</p>
        </div>
      ),
    },
    {
      key: 'bookTitle',
      header: 'Book & Issue',
      render: (m) => (
        <div className="max-w-xs">
          <p className="text-xs font-semibold text-[#262B2D]">{m.bookTitle}</p>
          <p className="text-[11px] font-medium text-[#55796F]">
            {m.issueType.replace(/_/g, ' ')}
          </p>
          <p className="mt-0.5 text-xs text-[#828782] line-clamp-2">{m.description}</p>
        </div>
      ),
    },
    {
      key: 'reportedBy',
      header: 'Reported By',
      render: (m) => (
        <div className="text-xs">
          <p className="text-[#262B2D]">{m.reportedBy}</p>
          <p className="tabular-nums text-[#828782]">{formatDate(m.reportDate)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (m) => <StatusBadge status={m.status} />,
    },
    {
      key: 'repairCostInr',
      header: 'Cost (INR)',
      align: 'right',
      render: (m) => (
        <span className="font-mono text-xs tabular-nums text-[#262B2D]">
          {m.repairCostInr != null ? formatCurrency(m.repairCostInr) : '—'}
        </span>
      ),
    },
    {
      key: 'resolution',
      header: 'Resolution',
      render: (m) => (
        <div className="max-w-[180px] text-xs text-[#5C615D]">
          <p className="line-clamp-2">{m.resolution || 'In progress'}</p>
          {m.completionDate && (
            <p className="text-[11px] tabular-nums text-[#828782]">
              Completed {formatDate(m.completionDate)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (m) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setHistoryTarget(m)}
            aria-label={`View condition history for ${m.accessionNumber}`}
            className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5C615D] hover:bg-[#F5F4EF]"
          >
            <History className="h-3.5 w-3.5" />
            <span>History</span>
          </button>
          {m.status !== 'REPAIRED' && m.status !== 'WRITTEN_OFF' && (
            <button
              type="button"
              onClick={() => {
                setResolveTarget(m);
                setResolveForm({
                  status: 'REPAIRED',
                  resolution: '',
                  repairCostInr: m.repairCostInr ? String(m.repairCostInr) : '',
                  restoreCopyCondition: 'GOOD',
                  restoreAvailability: true,
                });
              }}
              className="inline-flex items-center gap-1 rounded bg-[#172B3A] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E384B] whitespace-nowrap"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Update / Resolve</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Book Condition &amp; Maintenance</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Track damaged, lost, and under-repair book copies and maintain full condition audit
            history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
        >
          <Plus className="h-4 w-4" />
          <span>Report Damaged / Lost Copy</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E5E3DC] bg-white p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by book title, accession number, or ID..."
          ariaLabel="Search maintenance records"
          className="w-full sm:w-80"
        />
        <select
          aria-label="Filter maintenance status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Statuses</option>
          <option value="REPORTED">Reported</option>
          <option value="AWAITING_INSPECTION">Awaiting Inspection</option>
          <option value="UNDER_REPAIR">Under Repair</option>
          <option value="REPAIRED">Repaired</option>
          <option value="WRITTEN_OFF">Written Off</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          columns={columns}
          data={records}
          rowKey={(m) => m.id}
          loading={loading}
          emptyTitle="No maintenance records"
          emptyDescription="No damaged or under-repair book copies match your filter."
        />
      )}

      {/* Report Issue Modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report Book Copy Damage or Loss"
        description="Reported copies are immediately prevented from being issued."
      >
        <form onSubmit={handleReport} className="space-y-4">
          <FormField id="mt-copy" label="Select Physical Copy" required>
            <select
              id="mt-copy"
              value={reportForm.copyId}
              onChange={(e) => setReportForm({ ...reportForm, copyId: e.target.value })}
              className={INPUT_CLASS}
              required
            >
              <option value="">Choose an accession copy...</option>
              {reportableCopies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.accessionNumber} — {c.bookTitle} ({c.status})
                </option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="mt-issue" label="Issue Type" required>
              <select
                id="mt-issue"
                value={reportForm.issueType}
                onChange={(e) =>
                  setReportForm({
                    ...reportForm,
                    issueType: e.target.value as MaintenanceIssueType,
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="BROKEN_SPINE">Broken Spine</option>
                <option value="TORN_PAGES">Torn Pages</option>
                <option value="WATER_DAMAGE">Water Damage</option>
                <option value="MISSING_PAGES">Missing Pages</option>
                <option value="BARCODE_DAMAGE">Barcode Damage</option>
                <option value="LOST_COPY">Lost Copy</option>
                <option value="OTHER">Other</option>
              </select>
            </FormField>
            <FormField id="mt-status" label="Initial Workflow Status" required>
              <select
                id="mt-status"
                value={reportForm.initialStatus}
                onChange={(e) =>
                  setReportForm({
                    ...reportForm,
                    initialStatus: e.target.value as MaintenanceStatus,
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="REPORTED">Reported</option>
                <option value="AWAITING_INSPECTION">Awaiting Inspection</option>
                <option value="UNDER_REPAIR">Under Repair</option>
              </select>
            </FormField>
          </div>
          <FormField id="mt-desc" label="Damage / Preservation Notes" required>
            <textarea
              id="mt-desc"
              rows={3}
              value={reportForm.description}
              onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })}
              placeholder="Describe physical damage, page numbers affected, or loss details..."
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
            >
              {submitting ? 'Logging...' : 'Log Maintenance'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve / Update Modal */}
      <Modal
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Update Maintenance — ${resolveTarget?.accessionNumber ?? ''}`}
      >
        <form onSubmit={handleResolve} className="space-y-4">
          <FormField id="res-status" label="Updated Status" required>
            <select
              id="res-status"
              value={resolveForm.status}
              onChange={(e) =>
                setResolveForm({ ...resolveForm, status: e.target.value as MaintenanceStatus })
              }
              className={INPUT_CLASS}
            >
              <option value="AWAITING_INSPECTION">Awaiting Inspection</option>
              <option value="UNDER_REPAIR">Under Repair</option>
              <option value="REPAIRED">Repaired (Complete)</option>
              <option value="WRITTEN_OFF">Written Off (Permanent Loss)</option>
            </select>
          </FormField>

          {resolveForm.status === 'REPAIRED' && (
            <div className="space-y-3 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/70 p-4">
              <FormField id="res-cond" label="Post-Repair Copy Condition">
                <select
                  id="res-cond"
                  value={resolveForm.restoreCopyCondition}
                  onChange={(e) =>
                    setResolveForm({
                      ...resolveForm,
                      restoreCopyCondition: e.target.value as CopyCondition,
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="EXCELLENT">EXCELLENT</option>
                  <option value="GOOD">GOOD</option>
                  <option value="FAIR">FAIR</option>
                </select>
              </FormField>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#172B3A]">
                <input
                  type="checkbox"
                  checked={resolveForm.restoreAvailability}
                  onChange={(e) =>
                    setResolveForm({ ...resolveForm, restoreAvailability: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#55796F]"
                />
                <span>Return copy to AVAILABLE circulation status</span>
              </label>
            </div>
          )}

          <FormField id="res-cost" label="Binding / Repair Expense (INR ₹, optional)">
            <input
              id="res-cost"
              type="number"
              min={0}
              step="1"
              value={resolveForm.repairCostInr}
              onChange={(e) => setResolveForm({ ...resolveForm, repairCostInr: e.target.value })}
              placeholder="e.g., 280"
              className={`${INPUT_CLASS} font-mono`}
            />
          </FormField>

          <FormField id="res-notes" label="Resolution Notes" required>
            <textarea
              id="res-notes"
              rows={3}
              value={resolveForm.resolution}
              onChange={(e) => setResolveForm({ ...resolveForm, resolution: e.target.value })}
              placeholder="Document repair performed or write-off authorization..."
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolveTarget(null)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
            >
              {submitting ? 'Saving...' : 'Save Resolution'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Condition History Modal */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Condition History — ${historyTarget?.accessionNumber ?? ''}`}
        description={historyTarget?.bookTitle}
      >
        <div className="space-y-3">
          {(historyTarget?.conditionHistory ?? []).map((entry) => (
            <div key={entry.id} className="rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/50 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#172B3A]">{entry.recordedBy}</span>
                <span className="font-mono text-[11px] text-[#828782]">
                  {formatDateTime(entry.recordedAt)}
                </span>
              </div>
              <p className="mt-1.5 text-[#262B2D]">
                Condition: <span className="font-mono">{entry.previousCondition}</span> →{' '}
                <span className="font-mono font-semibold">{entry.newCondition}</span> · Status:{' '}
                <span className="font-mono">{entry.previousStatus}</span> →{' '}
                <span className="font-mono font-semibold">{entry.newStatus}</span>
              </p>
              <p className="mt-1 text-[#5C615D]">{entry.notes}</p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
