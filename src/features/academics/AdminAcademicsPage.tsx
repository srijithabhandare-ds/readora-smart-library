import React, { useCallback, useEffect, useState } from 'react';
import { BookOpenCheck, Plus, UserCheck } from 'lucide-react';
import type {
  Course,
  DegreeProgramme,
  Department,
  Faculty,
  ReadingCollection,
  Subject,
} from '../../types/domain';
import { academicApi } from '../../services/academicApi';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { Modal } from '../../components/dialogs/Modal';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { ACADEMIC_YEARS, INDIAN_DEGREE_PROGRAMMES } from '../../utils/indiaConstants';
import { formatDate } from '../../utils/libraryRules';

type AcademicTab = 'courses' | 'departments' | 'programmes' | 'subjects' | 'faculty' | 'collections';

export function AdminAcademicsPage() {
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<AcademicTab>('courses');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [programmes, setProgrammes] = useState<DegreeProgramme[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [collections, setCollections] = useState<ReadingCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [deptModal, setDeptModal] = useState(false);
  const [progModal, setProgModal] = useState(false);
  const [courseModal, setCourseModal] = useState(false);
  const [subjectModal, setSubjectModal] = useState(false);
  const [facultyModal, setFacultyModal] = useState(false);

  // Form states
  const [deptForm, setDeptForm] = useState({ code: '', name: '', headOfDepartment: '' });
  const [progForm, setProgForm] = useState({
    code: INDIAN_DEGREE_PROGRAMMES[0] as string,
    customCode: '',
    name: '',
    departmentId: '',
    totalSemesters: 8,
  });
  const [courseForm, setCourseForm] = useState({
    code: '',
    title: '',
    departmentId: '',
    programmeId: '',
    semester: 3,
    academicYear: ACADEMIC_YEARS[2] as string,
    assignedFacultyId: '',
  });
  const [subjectForm, setSubjectForm] = useState({
    code: '',
    name: '',
    courseId: '',
    semester: 3,
    assignedFacultyId: '',
  });
  const [facultyForm, setFacultyForm] = useState({
    facultyId: '',
    fullName: '',
    email: '',
    department: '',
    designation: 'Assistant Professor',
    phone: '+91 ',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, p, c, s, f, cols] = await Promise.all([
        academicApi.listDepartments(),
        academicApi.listProgrammes(),
        academicApi.listCourses(),
        academicApi.listSubjects(),
        academicApi.listFaculty(),
        academicApi.listAdminCollections(),
      ]);
      setDepartments(d);
      setProgrammes(p);
      setCourses(c);
      setSubjects(s);
      setFaculty(f);
      setCollections(cols);
      if (d[0]) {
        setProgForm((prev) => ({ ...prev, departmentId: prev.departmentId || d[0].id }));
        setCourseForm((prev) => ({ ...prev, departmentId: prev.departmentId || d[0].id }));
        setFacultyForm((prev) => ({ ...prev, department: prev.department || d[0].name }));
      }
      if (p[0]) {
        setCourseForm((prev) => ({ ...prev, programmeId: prev.programmeId || p[0].id }));
      }
      if (c[0]) {
        setSubjectForm((prev) => ({ ...prev, courseId: prev.courseId || c[0].id }));
      }
      if (f[0]) {
        setCourseForm((prev) => ({ ...prev, assignedFacultyId: prev.assignedFacultyId || f[0].id }));
        setSubjectForm((prev) => ({ ...prev, assignedFacultyId: prev.assignedFacultyId || f[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load academic structure.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await academicApi.createDepartment(deptForm);
      notify({ title: 'Department added', description: `${deptForm.name} saved.`, variant: 'success' });
      setDeptModal(false);
      setDeptForm({ code: '', name: '', headOfDepartment: '' });
      await load();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  const handleCreateProg = async (e: React.FormEvent) => {
    e.preventDefault();
    const isCustom = progForm.code === 'CUSTOM';
    const finalCode = isCustom ? progForm.customCode.trim() : progForm.code;
    if (!finalCode) return;
    try {
      await academicApi.createProgramme({
        code: finalCode,
        name: progForm.name,
        departmentId: progForm.departmentId,
        totalSemesters: progForm.totalSemesters,
        isCustom,
      });
      notify({ title: 'Degree programme added', description: `${progForm.name} saved.`, variant: 'success' });
      setProgModal(false);
      setProgForm((prev) => ({ ...prev, name: '', customCode: '' }));
      await load();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await academicApi.createCourse(courseForm);
      notify({ title: 'Course created', description: `${courseForm.code} · ${courseForm.title} saved.`, variant: 'success' });
      setCourseModal(false);
      setCourseForm((prev) => ({ ...prev, code: '', title: '' }));
      await load();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  const handleAssignFaculty = async (courseId: string, facultyId: string) => {
    if (!facultyId) return;
    try {
      await academicApi.assignFacultyToCourse(courseId, facultyId);
      notify({ title: 'Faculty assigned', description: 'Course instructor updated.', variant: 'success' });
      await load();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await academicApi.createSubject(subjectForm);
      notify({ title: 'Subject added', description: `${subjectForm.code} saved.`, variant: 'success' });
      setSubjectModal(false);
      setSubjectForm((prev) => ({ ...prev, code: '', name: '' }));
      await load();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  const handleCreateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await academicApi.createFaculty(facultyForm);
      notify({ title: 'Faculty account created', description: `${facultyForm.fullName} can now sign in to the Faculty Portal.`, variant: 'success' });
      setFacultyModal(false);
      setFacultyForm((prev) => ({ ...prev, facultyId: '', fullName: '', email: '', phone: '+91 ' }));
      await load();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  if (loading) return <LoadingSkeleton variant="table" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">
            Academics, Faculty &amp; Course Reading Collections
          </h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Manage Indian university departments, degree programmes, courses, faculty assignments,
            and oversee published reading lists.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTab === 'courses' && (
            <button
              type="button"
              onClick={() => setCourseModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Course
            </button>
          )}
          {activeTab === 'departments' && (
            <button
              type="button"
              onClick={() => setDeptModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Department
            </button>
          )}
          {activeTab === 'programmes' && (
            <button
              type="button"
              onClick={() => setProgModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Programme
            </button>
          )}
          {activeTab === 'subjects' && (
            <button
              type="button"
              onClick={() => setSubjectModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Subject
            </button>
          )}
          {activeTab === 'faculty' && (
            <button
              type="button"
              onClick={() => setFacultyModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
            >
              <Plus className="h-3.5 w-3.5" /> Provision Faculty Account
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E3DC] pb-3">
        {(
          [
            { id: 'courses', label: `Courses (${courses.length})` },
            { id: 'collections', label: `Reading Collections (${collections.length})` },
            { id: 'faculty', label: `Faculty (${faculty.length})` },
            { id: 'departments', label: `Departments (${departments.length})` },
            { id: 'programmes', label: `Degree Programmes (${programmes.length})` },
            { id: 'subjects', label: `Subjects (${subjects.length})` },
          ] as { id: AcademicTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[#172B3A] text-white'
                : 'border border-[#E5E3DC] bg-white text-[#5C615D] hover:text-[#172B3A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'courses' && (
        <div className="overflow-x-auto rounded-md border border-[#E5E3DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[#828782]">
              <tr>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Course Title</th>
                <th className="px-4 py-3 font-semibold">Department &amp; Programme</th>
                <th className="px-4 py-3 font-semibold">Semester / AY</th>
                <th className="px-4 py-3 font-semibold">Assigned Faculty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {courses.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">{c.code}</td>
                  <td className="px-4 py-3 font-medium text-[#262B2D]">{c.title}</td>
                  <td className="px-4 py-3 text-[#5C615D]">
                    <p>{c.departmentName}</p>
                    <p className="text-[11px] text-[#828782]">{c.programmeName}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[#5C615D]">
                    Sem {c.semester} · {c.academicYear}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <UserCheck className="h-3.5 w-3.5 text-[#55796F] shrink-0" />
                      <select
                        aria-label={`Assign faculty to ${c.title}`}
                        value={c.assignedFacultyId || ''}
                        onChange={(e) => handleAssignFaculty(c.id, e.target.value)}
                        className="rounded border border-[#E5E3DC] bg-white px-2 py-1 text-xs text-[#262B2D]"
                      >
                        <option value="">Unassigned</option>
                        {faculty.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.fullName} ({f.facultyId})
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'collections' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {collections.map((col) => (
            <div key={col.id} className="rounded-md border border-[#E5E3DC] bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#55796F]">
                    {col.courseCode} · Sem {col.semester} ({col.academicYear})
                  </span>
                  <h3 className="mt-1 text-sm font-semibold text-[#172B3A]">{col.title}</h3>
                  <p className="mt-0.5 text-xs text-[#5C615D]">
                    {col.departmentName} · Curated by {col.facultyName}
                  </p>
                </div>
                <StatusBadge status={col.status} />
              </div>
              <p className="mt-2 text-xs text-[#5C615D] leading-relaxed">{col.description}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[#E5E3DC] pt-3 text-xs text-[#828782]">
                <span className="inline-flex items-center gap-1 font-medium text-[#172B3A]">
                  <BookOpenCheck className="h-3.5 w-3.5 text-[#55796F]" />
                  {col.items.length} curated books
                </span>
                <span>Updated {formatDate(col.updatedAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'faculty' && (
        <div className="overflow-x-auto rounded-md border border-[#E5E3DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[#828782]">
              <tr>
                <th className="px-4 py-3 font-semibold">Faculty ID</th>
                <th className="px-4 py-3 font-semibold">Name &amp; Designation</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Assigned Courses</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {faculty.map((f) => (
                <tr key={f.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">{f.facultyId}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#262B2D]">{f.fullName}</p>
                    <p className="text-[11px] text-[#828782]">{f.designation}</p>
                  </td>
                  <td className="px-4 py-3 text-[#5C615D]">{f.department}</td>
                  <td className="px-4 py-3 text-[#5C615D]">
                    <p>{f.email}</p>
                    <p className="font-mono text-[11px] text-[#828782]">{f.phone}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-medium text-[#172B3A]">
                    {courses.filter((c) => c.assignedFacultyId === f.id).length}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={f.accountStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'departments' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <div key={d.id} className="rounded-md border border-[#E5E3DC] bg-white p-5">
              <span className="rounded bg-[#E8EFEA] px-2 py-0.5 font-mono text-xs font-semibold text-[#172B3A]">
                {d.code}
              </span>
              <h3 className="mt-2 text-sm font-semibold text-[#172B3A]">{d.name}</h3>
              {d.headOfDepartment && (
                <p className="mt-1 text-xs text-[#5C615D]">HoD: {d.headOfDepartment}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'programmes' && (
        <div className="overflow-x-auto rounded-md border border-[#E5E3DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[#828782]">
              <tr>
                <th className="px-4 py-3 font-semibold">Degree</th>
                <th className="px-4 py-3 font-semibold">Programme Name</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Semesters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {programmes.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">
                    {p.code}
                    {p.isCustom && (
                      <span className="ml-1.5 text-[10px] font-normal text-[#55796F]">(Custom)</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#262B2D]">{p.name}</td>
                  <td className="px-4 py-3 text-[#5C615D]">{p.departmentName}</td>
                  <td className="px-4 py-3 tabular-nums text-[#5C615D]">{p.totalSemesters}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'subjects' && (
        <div className="overflow-x-auto rounded-md border border-[#E5E3DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-[#828782]">
              <tr>
                <th className="px-4 py-3 font-semibold">Subject Code</th>
                <th className="px-4 py-3 font-semibold">Subject Name</th>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Semester</th>
                <th className="px-4 py-3 font-semibold">Faculty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">{s.code}</td>
                  <td className="px-4 py-3 font-medium text-[#262B2D]">{s.name}</td>
                  <td className="px-4 py-3 text-[#5C615D]">{s.courseTitle}</td>
                  <td className="px-4 py-3 tabular-nums text-[#5C615D]">Sem {s.semester}</td>
                  <td className="px-4 py-3 text-[#5C615D]">{s.assignedFacultyName || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals */}
      <Modal open={deptModal} onClose={() => setDeptModal(false)} title="Add Academic Department">
        <form onSubmit={handleCreateDept} className="space-y-4">
          <FormField id="d-code" label="Department Code" required>
            <input
              id="d-code"
              value={deptForm.code}
              onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
              placeholder="MECH"
              className={`${INPUT_CLASS} font-mono`}
              required
            />
          </FormField>
          <FormField id="d-name" label="Department Name" required>
            <input
              id="d-name"
              value={deptForm.name}
              onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
              placeholder="Mechanical Engineering"
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="d-hod" label="Head of Department">
            <input
              id="d-hod"
              value={deptForm.headOfDepartment}
              onChange={(e) => setDeptForm({ ...deptForm, headOfDepartment: e.target.value })}
              placeholder="Prof. Raghavendra Rao"
              className={INPUT_CLASS}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeptModal(false)} className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white">
              Save Department
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={progModal} onClose={() => setProgModal(false)} title="Add Degree Programme">
        <form onSubmit={handleCreateProg} className="space-y-4">
          <FormField id="p-code" label="Indian Degree Level" required>
            <select
              id="p-code"
              value={progForm.code}
              onChange={(e) => setProgForm({ ...progForm, code: e.target.value })}
              className={INPUT_CLASS}
            >
              {INDIAN_DEGREE_PROGRAMMES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
              <option value="CUSTOM">Custom Institutional Degree...</option>
            </select>
          </FormField>
          {progForm.code === 'CUSTOM' && (
            <FormField id="p-custom" label="Custom Degree Code" required>
              <input
                id="p-custom"
                value={progForm.customCode}
                onChange={(e) => setProgForm({ ...progForm, customCode: e.target.value })}
                placeholder="B.Des / Integrated M.Tech"
                className={INPUT_CLASS}
                required
              />
            </FormField>
          )}
          <FormField id="p-name" label="Full Programme Name" required>
            <input
              id="p-name"
              value={progForm.name}
              onChange={(e) => setProgForm({ ...progForm, name: e.target.value })}
              placeholder="B.Tech Artificial Intelligence"
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="p-dept" label="Department" required>
              <select
                id="p-dept"
                value={progForm.departmentId}
                onChange={(e) => setProgForm({ ...progForm, departmentId: e.target.value })}
                className={INPUT_CLASS}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </FormField>
            <FormField id="p-sems" label="Total Semesters" required>
              <input
                id="p-sems"
                type="number"
                min={2}
                max={12}
                value={progForm.totalSemesters}
                onChange={(e) => setProgForm({ ...progForm, totalSemesters: Number(e.target.value) })}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setProgModal(false)} className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white">
              Save Programme
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={courseModal} onClose={() => setCourseModal(false)} title="Create University Course">
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <FormField id="c-code" label="Course Code" required>
              <input
                id="c-code"
                value={courseForm.code}
                onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                placeholder="CS503"
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
            <div className="col-span-2">
              <FormField id="c-title" label="Course Title" required>
                <input
                  id="c-title"
                  value={courseForm.title}
                  onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                  placeholder="Computer Networks"
                  className={INPUT_CLASS}
                  required
                />
              </FormField>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="c-dept" label="Department" required>
              <select
                id="c-dept"
                value={courseForm.departmentId}
                onChange={(e) => setCourseForm({ ...courseForm, departmentId: e.target.value })}
                className={INPUT_CLASS}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </FormField>
            <FormField id="c-prog" label="Degree Programme" required>
              <select
                id="c-prog"
                value={courseForm.programmeId}
                onChange={(e) => setCourseForm({ ...courseForm, programmeId: e.target.value })}
                className={INPUT_CLASS}
              >
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField id="c-sem" label="Semester" required>
              <select
                id="c-sem"
                value={courseForm.semester}
                onChange={(e) => setCourseForm({ ...courseForm, semester: Number(e.target.value) })}
                className={INPUT_CLASS}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
            </FormField>
            <FormField id="c-ay" label="Academic Year" required>
              <select
                id="c-ay"
                value={courseForm.academicYear}
                onChange={(e) => setCourseForm({ ...courseForm, academicYear: e.target.value })}
                className={INPUT_CLASS}
              >
                {ACADEMIC_YEARS.map((ay) => (
                  <option key={ay} value={ay}>{ay}</option>
                ))}
              </select>
            </FormField>
            <FormField id="c-fac" label="Assign Faculty">
              <select
                id="c-fac"
                value={courseForm.assignedFacultyId}
                onChange={(e) => setCourseForm({ ...courseForm, assignedFacultyId: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="">Unassigned</option>
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>{f.fullName}</option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCourseModal(false)} className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white">
              Create Course
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={subjectModal} onClose={() => setSubjectModal(false)} title="Add Subject Module">
        <form onSubmit={handleCreateSubject} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <FormField id="s-code" label="Subject Code" required>
              <input
                id="s-code"
                value={subjectForm.code}
                onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                placeholder="CS301-B"
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
            <div className="col-span-2">
              <FormField id="s-name" label="Subject Title" required>
                <input
                  id="s-name"
                  value={subjectForm.name}
                  onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                  placeholder="Graph Algorithms & Heaps"
                  className={INPUT_CLASS}
                  required
                />
              </FormField>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="s-course" label="Parent Course" required>
              <select
                id="s-course"
                value={subjectForm.courseId}
                onChange={(e) => setSubjectForm({ ...subjectForm, courseId: e.target.value })}
                className={INPUT_CLASS}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
                ))}
              </select>
            </FormField>
            <FormField id="s-sem" label="Semester" required>
              <input
                id="s-sem"
                type="number"
                min={1}
                max={10}
                value={subjectForm.semester}
                onChange={(e) => setSubjectForm({ ...subjectForm, semester: Number(e.target.value) })}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSubjectModal(false)} className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white">
              Add Subject
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={facultyModal} onClose={() => setFacultyModal(false)} title="Provision Faculty Account">
        <form onSubmit={handleCreateFaculty} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField id="f-id" label="Faculty ID" required>
              <input
                id="f-id"
                value={facultyForm.facultyId}
                onChange={(e) => setFacultyForm({ ...facultyForm, facultyId: e.target.value })}
                placeholder="FAC-2026-005"
                className={`${INPUT_CLASS} font-mono`}
                required
              />
            </FormField>
            <FormField id="f-name" label="Full Name" required>
              <input
                id="f-name"
                value={facultyForm.fullName}
                onChange={(e) => setFacultyForm({ ...facultyForm, fullName: e.target.value })}
                placeholder="Dr. Kavita Subramanian"
                className={INPUT_CLASS}
                required
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="f-email" label="Institutional Email" required>
              <input
                id="f-email"
                type="email"
                value={facultyForm.email}
                onChange={(e) => setFacultyForm({ ...facultyForm, email: e.target.value })}
                placeholder="kavita.s@readora.edu"
                className={INPUT_CLASS}
                required
              />
            </FormField>
            <FormField id="f-phone" label="Indian Mobile (+91)" required>
              <input
                id="f-phone"
                value={facultyForm.phone}
                onChange={(e) => setFacultyForm({ ...facultyForm, phone: e.target.value })}
                placeholder="+91 9845011224"
                className={INPUT_CLASS}
                required
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="f-dept" label="Department" required>
              <select
                id="f-dept"
                value={facultyForm.department}
                onChange={(e) => setFacultyForm({ ...facultyForm, department: e.target.value })}
                className={INPUT_CLASS}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
            </FormField>
            <FormField id="f-desig" label="Designation" required>
              <input
                id="f-desig"
                value={facultyForm.designation}
                onChange={(e) => setFacultyForm({ ...facultyForm, designation: e.target.value })}
                placeholder="Associate Professor"
                className={INPUT_CLASS}
                required
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFacultyModal(false)} className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white">
              Provision Faculty
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
