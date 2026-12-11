import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Plus, UserX } from 'lucide-react';
import type { PageResponse, Student } from '../../types/domain';
import { studentApi } from '../../services/studentApi';
import { DEPARTMENTS } from '../../utils/indiaConstants';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/forms/SearchBar';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { Modal } from '../../components/dialogs/Modal';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { ACADEMIC_YEARS, INDIAN_DEGREE_PROGRAMMES } from '../../utils/indiaConstants';
import { formatCurrency } from '../../utils/libraryRules';

export function AdminStudentsPage() {
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState('fullName');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const pageSize = 8;

  const [result, setResult] = useState<PageResponse<Student> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Student | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Student | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    studentId: '',
    fullName: '',
    email: '',
    department: DEPARTMENTS[0] as string,
    programme: INDIAN_DEGREE_PROGRAMMES[0] as string,
    course: '',
    semester: 1,
    academicYear: '2026-27',
    admissionYear: 2026,
    phone: '',
  });

  const loadStudents = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await studentApi.list(
          { search, department, status, sortBy, sortDir, page, size: pageSize },
          signal
        );
        setResult(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load student directory.');
      } finally {
        setLoading(false);
      }
    },
    [search, department, status, sortBy, sortDir, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadStudents(controller.signal);
    return () => controller.abort();
  }, [loadStudents]);

  const handleSort = (key: string) => {
    if (sortBy === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(key);
      setSortDir('asc');
    }
    setPage(0);
  };

  const openAdd = () => {
    setForm({
      studentId: '',
      fullName: '',
      email: '',
      department: DEPARTMENTS[0],
      programme: INDIAN_DEGREE_PROGRAMMES[0],
      course: '',
      semester: 1,
      academicYear: '2026-27',
      admissionYear: 2026,
      phone: '',
    });
    setAddOpen(true);
  };

  const openEdit = (stu: Student) => {
    setForm({
      studentId: stu.studentId,
      fullName: stu.fullName,
      email: stu.email,
      department: stu.department,
      programme: stu.programme || 'B.Tech',
      course: stu.course,
      semester: stu.semester,
      academicYear: stu.academicYear || '2026-27',
      admissionYear: stu.admissionYear || 2024,
      phone: stu.phone,
    });
    setEditTarget(stu);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await studentApi.create(form);
      notify({
        title: 'Student registered',
        description: `${created.fullName} (${created.studentId}) added to READORA.`,
        variant: 'success',
      });
      setAddOpen(false);
      loadStudents();
    } catch (err) {
      notify({
        title: 'Registration failed',
        description: err instanceof Error ? err.message : 'Could not add student.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSubmitting(true);
    try {
      await studentApi.update(editTarget.id, {
        fullName: form.fullName,
        email: form.email,
        department: form.department,
        programme: form.programme,
        course: form.course,
        semester: form.semester,
        academicYear: form.academicYear,
        admissionYear: form.admissionYear,
        phone: form.phone,
      });
      notify({ title: 'Student profile updated', variant: 'success' });
      setEditTarget(null);
      loadStudents();
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update student.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAccount = async () => {
    if (!toggleTarget) return;
    setSubmitting(true);
    const nextStatus = toggleTarget.accountStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await studentApi.update(toggleTarget.id, { accountStatus: nextStatus });
      notify({
        title: nextStatus === 'INACTIVE' ? 'Account deactivated' : 'Account reactivated',
        description: `${toggleTarget.fullName} is now ${nextStatus.toLowerCase()}.`,
        variant: 'success',
      });
      setToggleTarget(null);
      loadStudents();
    } catch (err) {
      notify({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update status.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnDef<Student>[] = [
    {
      key: 'fullName',
      header: 'Student',
      sortable: true,
      render: (s) => (
        <div>
          <Link to={`/admin/students/${s.id}`} className="font-semibold text-[#172B3A] hover:underline">
            {s.fullName}
          </Link>
          <p className="font-mono text-xs text-[#828782]">{s.studentId}</p>
          <p className="text-xs text-[#828782]">{s.email}</p>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department & Programme',
      sortable: true,
      render: (s) => (
        <div className="text-xs">
          <p className="font-medium text-[#262B2D]">{s.department}</p>
          <p className="text-[#828782]">
            {s.programme} · Sem {s.semester} ({s.academicYear})
          </p>
        </div>
      ),
    },
    {
      key: 'activeLoansCount',
      header: 'Active Loans',
      sortable: true,
      align: 'right',
      render: (s) => <span className="font-mono text-xs font-medium">{s.activeLoansCount}</span>,
    },
    {
      key: 'outstandingFines',
      header: 'Pending Fines',
      sortable: true,
      align: 'right',
      render: (s) => (
        <span
          className={`font-mono text-xs font-medium ${
            s.outstandingFines > 0 ? 'text-[#B6534C]' : 'text-[#828782]'
          }`}
        >
          {formatCurrency(s.outstandingFines)}
        </span>
      ),
    },
    {
      key: 'overdueRisk',
      header: 'Overdue Risk',
      align: 'center',
      render: (s) => <StatusBadge status={s.overdueRisk} />,
    },
    {
      key: 'accountStatus',
      header: 'Status',
      align: 'center',
      render: (s) => <StatusBadge status={s.accountStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <Link
            to={`/admin/students/${s.id}`}
            aria-label={`View profile for ${s.fullName}`}
            className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Profile</span>
          </Link>
          <button
            type="button"
            onClick={() => openEdit(s)}
            aria-label={`Edit ${s.fullName}`}
            className="rounded border border-[#E5E3DC] bg-white p-1.5 text-[#5C615D] hover:bg-[#F5F4EF] hover:text-[#172B3A]"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setToggleTarget(s)}
            aria-label={
              s.accountStatus === 'ACTIVE'
                ? `Deactivate ${s.fullName}`
                : `Reactivate ${s.fullName}`
            }
            className="rounded border border-[#E5E3DC] bg-white p-1.5 text-[#5C615D] hover:bg-[#FBECEB] hover:text-[#B6534C]"
          >
            <UserX className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const renderFormFields = (isEdit: boolean) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField id="stu-id" label="Student ID" required>
          <input
            id="stu-id"
            value={form.studentId}
            disabled={isEdit}
            onChange={(e) => setForm({ ...form, studentId: e.target.value })}
            placeholder="STU-2026-0220"
            className={`${INPUT_CLASS} font-mono`}
            required
          />
        </FormField>
        <FormField id="stu-name" label="Full Name" required>
          <input
            id="stu-name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className={INPUT_CLASS}
            required
          />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField id="stu-email" label="Institutional Email" required>
          <input
            id="stu-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className={INPUT_CLASS}
            required
          />
        </FormField>
        <FormField id="stu-phone" label="Indian Mobile Number" required>
          <input
            id="stu-phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+91 98765 43210"
            className={`${INPUT_CLASS} font-mono`}
            required
          />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <FormField id="stu-dept" label="Department" required>
            <select
              id="stu-dept"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className={INPUT_CLASS}
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField id="stu-prog" label="Degree Programme" required>
          <select
            id="stu-prog"
            value={form.programme}
            onChange={(e) => setForm({ ...form, programme: e.target.value })}
            className={INPUT_CLASS}
          >
            {INDIAN_DEGREE_PROGRAMMES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField id="stu-sem" label="Semester" required>
          <input
            id="stu-sem"
            type="number"
            min={1}
            max={12}
            value={form.semester}
            onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
            className={INPUT_CLASS}
            required
          />
        </FormField>
        <FormField id="stu-ay" label="Academic Year" required>
          <select
            id="stu-ay"
            value={form.academicYear}
            onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
            className={INPUT_CLASS}
          >
            {ACADEMIC_YEARS.map((ay) => (
              <option key={ay} value={ay}>
                {ay}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="stu-adm" label="Admission Year" required>
          <input
            id="stu-adm"
            type="number"
            min={2018}
            max={2030}
            value={form.admissionYear}
            onChange={(e) => setForm({ ...form, admissionYear: Number(e.target.value) })}
            className={`${INPUT_CLASS} font-mono`}
            required
          />
        </FormField>
      </div>
      <FormField id="stu-course" label="Specialization / Stream" required>
        <input
          id="stu-course"
          value={form.course}
          onChange={(e) => setForm({ ...form, course: e.target.value })}
          placeholder="e.g., B.Tech Computer Science & Engineering"
          className={INPUT_CLASS}
          required
        />
      </FormField>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Student Directory</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Manage registered university members, borrowing privileges, and rule-based overdue risk.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Student</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E5E3DC] bg-white p-4">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(0);
          }}
          placeholder="Search by student name, ID, or email..."
          ariaLabel="Search students"
          className="w-full sm:w-80"
        />
        <select
          aria-label="Filter by department"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by account status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => loadStudents()} />
      ) : (
        <DataTable
          columns={columns}
          data={result?.content ?? []}
          rowKey={(s) => s.id}
          loading={loading}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={handleSort}
          page={result?.page ?? 0}
          totalPages={result?.totalPages ?? 1}
          totalElements={result?.totalElements ?? 0}
          pageSize={pageSize}
          onPageChange={setPage}
          emptyTitle="No students found"
          emptyDescription="No registered student records matched your filters."
        />
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Student Member">
        <form onSubmit={handleCreate} className="space-y-4">
          {renderFormFields(false)}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60"
            >
              {submitting ? 'Registering...' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit ${editTarget?.fullName ?? 'Student'}`}
      >
        <form onSubmit={handleEdit} className="space-y-4">
          {renderFormFields(true)}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleAccount}
        loading={submitting}
        variant={toggleTarget?.accountStatus === 'ACTIVE' ? 'danger' : 'primary'}
        title={
          toggleTarget?.accountStatus === 'ACTIVE'
            ? 'Deactivate Student Account'
            : 'Reactivate Student Account'
        }
        message={
          toggleTarget?.accountStatus === 'ACTIVE'
            ? `Deactivating ${toggleTarget.fullName} (${toggleTarget.studentId}) will prevent new book issues and logins until reactivated.`
            : `Reactivate library access for ${toggleTarget?.fullName ?? ''}?`
        }
        confirmLabel={toggleTarget?.accountStatus === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
      />
    </div>
  );
}
