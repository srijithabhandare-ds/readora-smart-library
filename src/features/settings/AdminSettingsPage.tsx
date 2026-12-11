import React, { useCallback, useEffect, useState } from 'react';
import { Info, ShieldPlus } from 'lucide-react';
import type { AdminAccount, LibraryPolicy } from '../../types/domain';
import { policyApi } from '../../services/policyApi';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { Modal } from '../../components/dialogs/Modal';
import { useToast } from '../../components/feedback/ToastProvider';
import { ACADEMIC_YEARS, WEEKDAYS_MON_FIRST } from '../../utils/indiaConstants';
import { formatDateTime } from '../../utils/libraryRules';

export function AdminSettingsPage() {
  const { notify } = useToast();
  const [policy, setPolicy] = useState<LibraryPolicy | null>(null);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [form, setForm] = useState({
    universityName: 'Nalanda Institute of Technology & Sciences (Demo)',
    libraryName: 'Dr. S. R. Ranganathan Central Library',
    buildingName: 'Central Knowledge Block',
    academicYear: '2026-27',
    standardBorrowDays: 14,
    finePerOverdueDay: 5,
    gracePeriodDays: 0,
    maxBorrowLimit: 3,
    maxRenewals: 2,
    reservationPickupHours: 24,
    seatBookingDurationMinutes: 120,
    dailySeatBookingLimit: 2,
    openingTime: '08:00',
    closingTime: '21:00',
    weeklyHolidays: ['Sunday'] as string[],
    academicVacationPeriods: 'Summer Break: 15-05-2026 to 30-06-2026; Winter Break: 24-12-2026 to 02-01-2027',
    autoAdjustDueDateForHolidays: true,
  });

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [newAdmin, setNewAdmin] = useState({
    fullName: '',
    email: '',
    staffTitle: '',
    phone: '',
    password: '',
  });
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pol, admList] = await Promise.all([policyApi.getPolicy(), policyApi.listAdmins()]);
      setPolicy(pol);
      setAdmins(admList);
      setForm({
        universityName: pol.universityName,
        libraryName: pol.libraryName,
        buildingName: pol.buildingName,
        academicYear: pol.academicYear,
        standardBorrowDays: pol.standardBorrowDays,
        finePerOverdueDay: pol.finePerOverdueDay,
        gracePeriodDays: pol.gracePeriodDays,
        maxBorrowLimit: pol.maxBorrowLimit,
        maxRenewals: pol.maxRenewals,
        reservationPickupHours: pol.reservationPickupHours,
        seatBookingDurationMinutes: pol.seatBookingDurationMinutes,
        dailySeatBookingLimit: pol.dailySeatBookingLimit,
        openingTime: pol.openingTime,
        closingTime: pol.closingTime,
        weeklyHolidays: pol.weeklyHolidays,
        academicVacationPeriods: pol.academicVacationPeriods,
        autoAdjustDueDateForHolidays: pol.autoAdjustDueDateForHolidays,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load library settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleHoliday = (day: string) => {
    setForm((prev) => {
      const exists = prev.weeklyHolidays.includes(day);
      return {
        ...prev,
        weeklyHolidays: exists
          ? prev.weeklyHolidays.filter((d) => d !== day)
          : [...prev.weeklyHolidays, day],
      };
    });
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const updated = await policyApi.updatePolicy(form);
      setPolicy(updated);
      notify({
        title: 'Institutional library policy saved',
        description: 'INR fine rates, borrowing limits, IST library timings, and holiday rules updated.',
        variant: 'success',
      });
    } catch (err) {
      notify({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not update policy.',
        variant: 'error',
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      const created = await policyApi.createAdmin({
        ...newAdmin,
        phone: newAdmin.phone.trim() || undefined,
      });
      notify({
        title: 'Administrator provisioned',
        description: `${created.fullName} (${created.email}) granted administrator portal access.`,
        variant: 'success',
      });
      setAdminModalOpen(false);
      setNewAdmin({ fullName: '', email: '', staffTitle: '', phone: '', password: '' });
      load();
    } catch (err) {
      notify({
        title: 'Provisioning failed',
        description: err instanceof Error ? err.message : 'Unable to create admin account.',
        variant: 'error',
      });
    } finally {
      setCreatingAdmin(false);
    }
  };

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !policy) return <ErrorState message={error || 'Unable to load settings.'} onRetry={load} />;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">
          Institutional Library Policy &amp; Administration
        </h2>
        <p className="mt-0.5 text-sm text-[#828782]">
          Configure Indian university circulation rules, INR fine rates, IST reading hall timings,
          and authorized staff accounts.
        </p>
      </div>

      {/* Explicit Demo Default Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/80 px-4 py-3 text-xs text-[#5C615D]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#55796F]" />
        <p>
          <strong>Institutional Configuration Notice:</strong> Pre-populated defaults (14-day loan,
          ₹5.00/day fine, 0 grace days, 3 active loans, 24-hour reservation pickup) are sample
          configuration defaults for demonstration only and do not represent mandatory Indian
          national or UGC library regulations. Each university configures its own policy. No GST is
          automatically applied to library fines.
        </p>
      </div>

      {/* Circulation & Fine Policy Form */}
      <form
        onSubmit={handleSavePolicy}
        className="rounded-md border border-[#E5E3DC] bg-white p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DC] pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#172B3A]">
              Institution Identity &amp; Circulation Policy (INR · IST)
            </h3>
            <p className="text-xs text-[#828782]">
              Last updated by {policy.updatedBy} on {formatDateTime(policy.updatedAt)} (IST)
            </p>
          </div>
          <span className="rounded bg-[#E8EFEA] px-2.5 py-1 font-mono text-xs font-semibold text-[#172B3A]">
            Currency: INR (₹) · Timezone: Asia/Kolkata
          </span>
        </div>

        {/* Institutional Identity */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="pol-uni" label="University / College Name" required>
            <input
              id="pol-uni"
              value={form.universityName}
              onChange={(e) => setForm({ ...form, universityName: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="pol-lib" label="Library Name" required>
            <input
              id="pol-lib"
              value={form.libraryName}
              onChange={(e) => setForm({ ...form, libraryName: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="pol-bldg" label="Main Library Building" required>
            <input
              id="pol-bldg"
              value={form.buildingName}
              onChange={(e) => setForm({ ...form, buildingName: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="pol-ay" label="Active Academic Year" required>
            <select
              id="pol-ay"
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
        </div>

        {/* Borrowing & INR Fine Rules */}
        <div className="border-t border-[#E5E3DC] pt-5">
          <h4 className="mb-3 text-sm font-semibold text-[#172B3A]">
            Borrowing Limits &amp; Overdue Fine Rules
          </h4>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField
              id="pol-days"
              label="Standard Borrow Duration (Days)"
              hint="Default loan period for issued books"
              required
            >
              <input
                id="pol-days"
                type="number"
                min={1}
                max={90}
                value={form.standardBorrowDays}
                onChange={(e) => setForm({ ...form, standardBorrowDays: Number(e.target.value) })}
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>

            <FormField
              id="pol-fine"
              label="Fine per Overdue Day (INR ₹)"
              hint="No GST applied; configurable per institution"
              required
            >
              <input
                id="pol-fine"
                type="number"
                step="0.50"
                min={0}
                max={500}
                value={form.finePerOverdueDay}
                onChange={(e) => setForm({ ...form, finePerOverdueDay: Number(e.target.value) })}
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>

            <FormField
              id="pol-grace"
              label="Grace Period (Days)"
              hint="Days past due before fines begin accruing"
              required
            >
              <input
                id="pol-grace"
                type="number"
                min={0}
                max={14}
                value={form.gracePeriodDays}
                onChange={(e) => setForm({ ...form, gracePeriodDays: Number(e.target.value) })}
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>

            <FormField
              id="pol-limit"
              label="Max Active Loans per Student"
              hint="Concurrent borrowed copies allowed"
              required
            >
              <input
                id="pol-limit"
                type="number"
                min={1}
                max={20}
                value={form.maxBorrowLimit}
                onChange={(e) => setForm({ ...form, maxBorrowLimit: Number(e.target.value) })}
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>

            <FormField
              id="pol-renewals"
              label="Maximum Renewals"
              hint="Renewals permitted if no waitlist exists"
              required
            >
              <input
                id="pol-renewals"
                type="number"
                min={0}
                max={10}
                value={form.maxRenewals}
                onChange={(e) => setForm({ ...form, maxRenewals: Number(e.target.value) })}
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>

            <FormField
              id="pol-pickup"
              label="Reservation Pickup Window (Hours)"
              hint="Hours an allocated copy is held at desk"
              required
            >
              <input
                id="pol-pickup"
                type="number"
                min={6}
                max={168}
                value={form.reservationPickupHours}
                onChange={(e) =>
                  setForm({ ...form, reservationPickupHours: Number(e.target.value) })
                }
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
          </div>
        </div>

        {/* Reading Hall Timings, Seat Booking & Holidays */}
        <div className="border-t border-[#E5E3DC] pt-5 space-y-4">
          <h4 className="text-sm font-semibold text-[#172B3A]">
            Library Timings (IST), Study Spaces &amp; Academic Holidays
          </h4>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField id="pol-open" label="Opening Time (IST)" required>
              <input
                id="pol-open"
                type="time"
                value={form.openingTime}
                onChange={(e) => setForm({ ...form, openingTime: e.target.value })}
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
            <FormField id="pol-close" label="Closing Time (IST)" required>
              <input
                id="pol-close"
                type="time"
                value={form.closingTime}
                onChange={(e) => setForm({ ...form, closingTime: e.target.value })}
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
            <FormField id="pol-seat-dur" label="Seat Slot Duration (Mins)" required>
              <input
                id="pol-seat-dur"
                type="number"
                min={30}
                max={360}
                step={30}
                value={form.seatBookingDurationMinutes}
                onChange={(e) =>
                  setForm({ ...form, seatBookingDurationMinutes: Number(e.target.value) })
                }
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
            <FormField id="pol-seat-limit" label="Daily Seat Limit / Student" required>
              <input
                id="pol-seat-limit"
                type="number"
                min={1}
                max={6}
                value={form.dailySeatBookingLimit}
                onChange={(e) =>
                  setForm({ ...form, dailySeatBookingLimit: Number(e.target.value) })
                }
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-[#262B2D]">
              Weekly Library Holidays (Week starts Monday)
            </p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS_MON_FIRST.map((day) => {
                const checked = form.weeklyHolidays.includes(day);
                return (
                  <label
                    key={day}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      checked
                        ? 'border-[#172B3A] bg-[#172B3A] text-white'
                        : 'border-[#E5E3DC] bg-white text-[#5C615D] hover:bg-[#F5F4EF]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleHoliday(day)}
                      className="sr-only"
                    />
                    <span>{day}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <FormField
            id="pol-vac"
            label="Academic Vacation & Gazette Holiday Schedule"
            hint="Use DD-MM-YYYY format for institutional calendar notices"
          >
            <textarea
              id="pol-vac"
              rows={2}
              value={form.academicVacationPeriods}
              onChange={(e) => setForm({ ...form, academicVacationPeriods: e.target.value })}
              className={INPUT_CLASS}
            />
          </FormField>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#172B3A]">
            <input
              type="checkbox"
              checked={form.autoAdjustDueDateForHolidays}
              onChange={(e) =>
                setForm({ ...form, autoAdjustDueDateForHolidays: e.target.checked })
              }
              className="h-4 w-4 accent-[#55796F]"
            />
            <span>
              Automatically shift book due dates falling on weekly holidays to the next working day
            </span>
          </label>
        </div>

        <div className="flex justify-end border-t border-[#E5E3DC] pt-4">
          <button
            type="submit"
            disabled={savingPolicy}
            className="rounded-md bg-[#172B3A] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60"
          >
            {savingPolicy ? 'Saving Policy...' : 'Save Library Policy'}
          </button>
        </div>
      </form>

      {/* Authorized Administrator Provisioning */}
      <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DC] px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-[#172B3A]">Authorized Administrators</h3>
            <p className="text-xs text-[#828782]">
              Public administrator self-registration is disabled. Only an active administrator can
              provision another staff account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAdminModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#172B3A] bg-white px-3.5 py-2 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF] whitespace-nowrap"
          >
            <ShieldPlus className="h-4 w-4" />
            <span>Provision Admin Account</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
              <tr>
                <th className="px-6 py-3 font-semibold">Administrator</th>
                <th className="px-6 py-3 font-semibold">Institutional Email</th>
                <th className="px-6 py-3 font-semibold">Role Title</th>
                <th className="px-6 py-3 font-semibold">Mobile</th>
                <th className="px-6 py-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {admins.map((adm) => (
                <tr key={adm.id}>
                  <td className="px-6 py-3 font-semibold text-[#172B3A]">{adm.fullName}</td>
                  <td className="px-6 py-3 font-mono text-[#5C615D]">{adm.email}</td>
                  <td className="px-6 py-3 text-[#262B2D]">{adm.staffTitle}</td>
                  <td className="px-6 py-3 font-mono text-[#5C615D]">{adm.phone || '—'}</td>
                  <td className="px-6 py-3 text-right">
                    <StatusBadge status={adm.accountStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        title="Provision Administrator Account"
        description="Creates a new staff administrator authorized to access the READORA Admin Portal."
      >
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <FormField id="adm-name" label="Full Name" required>
            <input
              id="adm-name"
              value={newAdmin.fullName}
              onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })}
              placeholder="e.g., Dr. Kavita Deshmukh"
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="adm-email" label="Institutional Email" required>
            <input
              id="adm-email"
              type="email"
              value={newAdmin.email}
              onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
              placeholder="librarian@readora.edu.in"
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="adm-title" label="Staff Title" required>
              <input
                id="adm-title"
                value={newAdmin.staffTitle}
                onChange={(e) => setNewAdmin({ ...newAdmin, staffTitle: e.target.value })}
                placeholder="Assistant University Librarian"
                className={INPUT_CLASS}
                required
              />
            </FormField>
            <FormField id="adm-phone" label="Indian Mobile Number">
              <input
                id="adm-phone"
                value={newAdmin.phone}
                onChange={(e) => setNewAdmin({ ...newAdmin, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className={`${INPUT_CLASS} font-mono`}
              />
            </FormField>
          </div>
          <FormField id="adm-pass" label="Initial Temporary Password" required>
            <input
              id="adm-pass"
              type="password"
              minLength={8}
              value={newAdmin.password}
              onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdminModalOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingAdmin}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
            >
              {creatingAdmin ? 'Provisioning...' : 'Create Administrator'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
