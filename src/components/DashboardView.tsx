import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  Copy,
  FileText,
  FolderOpen,
  Plus,
  Presentation,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  Assessment,
  AssessmentTemplate,
  ExportRecord,
  Teacher,
} from '../types/assessment';

interface DashboardViewProps {
  activeTeacher: Teacher;
  teachers: Teacher[];
  assessments: Assessment[];
  templates: AssessmentTemplate[];
  exportsList: ExportRecord[];
  onOpenNewModal: () => void;
  onOpenAssessment: (assessmentId: string, tab: 'builder' | 'formatter' | 'pptx' | 'collab') => void;
  onDuplicateAssessment: (assessmentId: string) => void;
  onToggleArchive: (assessmentId: string) => void;
  onDeleteAssessment: (assessmentId: string) => void;
  onNavigateSection: (view: 'templates' | 'bank') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  activeTeacher,
  teachers,
  assessments,
  templates,
  exportsList,
  onOpenNewModal,
  onOpenAssessment,
  onDuplicateAssessment,
  onToggleArchive,
  onDeleteAssessment,
  onNavigateSection,
}) => {
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'active' | 'owned' | 'shared' | 'archived'>('active');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [termFilter, setTermFilter] = useState('all');

  const teacherMap = useMemo(() => {
    const map = new Map<string, Teacher>();
    teachers.forEach((t) => map.set(t.id, t));
    return map;
  }, [teachers]);

  const subjects = useMemo(
    () => Array.from(new Set(assessments.map((a) => a.subject).filter(Boolean))).sort(),
    [assessments]
  );
  const assessmentTypes = useMemo(
    () => Array.from(new Set(assessments.map((a) => a.assessmentType))).sort(),
    [assessments]
  );
  const terms = useMemo(
    () => Array.from(new Set(assessments.map((a) => a.term).filter(Boolean))).sort(),
    [assessments]
  );

  const metrics = useMemo(() => {
    const active = assessments.filter((a) => !a.archived);
    const owned = active.filter((a) => a.ownerId === activeTeacher.id);
    const shared = active.filter((a) => a.ownerId !== activeTeacher.id);
    const collaborative = active.filter((a) => a.collaborators.length > 1);
    const upcoming = active
      .filter((a) => Boolean(a.assessmentDate))
      .sort((a, b) => a.assessmentDate.localeCompare(b.assessmentDate));
    const recentlyEdited = [...active].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    return {
      totalOwned: owned.length,
      totalActive: active.length,
      sharedCount: shared.length,
      collaborativeCount: collaborative.length,
      templatesCount: templates.length,
      upcoming,
      recentlyEdited: recentlyEdited.slice(0, 4),
    };
  }, [assessments, activeTeacher.id, templates.length]);

  const filteredAssessments = useMemo(() => {
    return assessments
      .filter((a) => {
        if (scopeFilter === 'active' && a.archived) return false;
        if (scopeFilter === 'owned' && (a.archived || a.ownerId !== activeTeacher.id)) return false;
        if (scopeFilter === 'shared' && (a.archived || a.ownerId === activeTeacher.id)) return false;
        if (scopeFilter === 'archived' && !a.archived) return false;
        if (subjectFilter !== 'all' && a.subject !== subjectFilter) return false;
        if (typeFilter !== 'all' && a.assessmentType !== typeFilter) return false;
        if (termFilter !== 'all' && a.term !== termFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            a.title.toLowerCase().includes(q) ||
            a.subject.toLowerCase().includes(q) ||
            a.topic.toLowerCase().includes(q) ||
            a.gradeLevel.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [assessments, scopeFilter, subjectFilter, typeFilter, termFilter, search, activeTeacher.id]);

  const formatDate = (iso: string) => {
    if (!iso) return 'Unscheduled';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="space-y-8">
      {/* Top Hero Summary */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {activeTeacher.schoolName} · {activeTeacher.department}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {activeTeacher.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Organize classroom assessments, collaborate with co-teachers, and export formatted documents or PowerPoint slide decks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateSection('templates')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Browse Templates
          </button>
          <button
            type="button"
            onClick={onOpenNewModal}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Assessment
          </button>
        </div>
      </div>

      {/* KPI Strip — Clean Single-Elevation Hairline Grid */}
      <div data-tour="dashboard-kpis" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Created by You</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalOwned}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.totalActive} active in workspace
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Shared with You</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.sharedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">From department peers</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Collaborative</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.collaborativeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Multi-teacher drafts</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Saved Templates</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.templatesCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigateSection('templates')}
            className="mt-1 text-xs font-medium text-blue-600 hover:underline"
          >
            Open template library
          </button>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Recent Exports</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {exportsList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">PPTX, PDF & Word files</p>
        </div>
      </div>

      {/* Main Repository + Filters */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div
          data-tour="dashboard-filters"
          className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['active', 'All Active'],
                ['owned', 'My Assessments'],
                ['shared', 'Shared with Me'],
                ['archived', 'Archived'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScopeFilter(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, topic, grade..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by assessment type"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Types</option>
              {assessmentTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={termFilter}
              onChange={(e) => setTermFilter(e.target.value)}
              aria-label="Filter by term"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Terms</option>
              {terms.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredAssessments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <FolderOpen className="h-9 w-9 text-slate-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No matching assessments found
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Adjust your search filters or create a new classroom assessment to begin authoring questions and PowerPoint slides.
            </p>
            <button
              type="button"
              onClick={onOpenNewModal}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Create First Assessment
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredAssessments.map((asmt) => {
              const owner = teacherMap.get(asmt.ownerId);
              const myRole =
                asmt.ownerId === activeTeacher.id
                  ? 'owner'
                  : asmt.collaborators.find((c) => c.teacherId === activeTeacher.id)?.role ||
                    'viewer';
              const totalPoints = asmt.questions.reduce((sum, q) => sum + (q.points || 0), 0);

              return (
                <div
                  key={asmt.id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70 lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenAssessment(asmt.id, 'builder')}
                      className="text-left text-base font-semibold text-slate-900 hover:text-blue-600"
                    >
                      {asmt.title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{asmt.assessmentType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{asmt.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {asmt.gradeLevel}
                        {asmt.section ? ` (${asmt.section})` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {asmt.term} · {asmt.schoolYear}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {asmt.questions.length} items / {totalPoints} pts
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span>Owner: {owner?.name || 'Teacher'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">Your access: {myRole}</span>
                      {asmt.collaborators.length > 1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{asmt.collaborators.length} collaborators</span>
                        </>
                      )}
                      {asmt.assessmentDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-amber-700">
                            Scheduled {formatDate(asmt.assessmentDate)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenAssessment(asmt.id, 'builder')}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAssessment(asmt.id, 'pptx')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                    >
                      <Presentation className="h-3.5 w-3.5" />
                      PowerPoint
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAssessment(asmt.id, 'formatter')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Print / Word
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAssessment(asmt.id, 'collab')}
                      aria-label="Collaboration and revisions"
                      title="Collaboration & History"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Users className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateAssessment(asmt.id)}
                      aria-label="Duplicate assessment"
                      title="Duplicate"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    {myRole !== 'viewer' && (
                      <button
                        type="button"
                        onClick={() => onToggleArchive(asmt.id)}
                        aria-label={asmt.archived ? 'Restore from archive' : 'Archive assessment'}
                        title={asmt.archived ? 'Restore from archive' : 'Archive'}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    )}
                    {myRole === 'owner' && (
                      <button
                        type="button"
                        onClick={() => onDeleteAssessment(asmt.id)}
                        aria-label="Delete assessment"
                        title="Delete"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Secondary Activity Row: Recently Edited, Upcoming Dates, Recent Exports */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recently Edited</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {metrics.recentlyEdited.length}
            </span>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {metrics.recentlyEdited.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenAssessment(item.id, 'builder')}
                className="flex w-full items-start justify-between gap-3 py-2.5 text-left hover:text-blue-600"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    {item.subject} · {item.assessmentType}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                  {formatDate(item.updatedAt)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Assessment Dates</h2>
            <Calendar className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {metrics.upcoming.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No upcoming assessment dates scheduled.</p>
            ) : (
              metrics.upcoming.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenAssessment(item.id, 'builder')}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-blue-600"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{item.title}</p>
                    <p className="text-xs text-slate-500">
                      {item.gradeLevel} · {item.section || item.subject}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-medium text-amber-700 tabular-nums">
                    {formatDate(item.assessmentDate)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recently Exported</h2>
            <button
              type="button"
              onClick={() => onNavigateSection('bank')}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Question Bank
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {exportsList.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No presentations or documents exported yet.</p>
            ) : (
              exportsList.slice(0, 4).map((exp) => (
                <div key={exp.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {exp.assessmentTitle}
                    </p>
                    <p className="text-xs text-slate-500">
                      {exp.format.toUpperCase()} · By{' '}
                      {teacherMap.get(exp.exportedBy)?.name || 'Teacher'}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                    {formatDate(exp.exportedAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
