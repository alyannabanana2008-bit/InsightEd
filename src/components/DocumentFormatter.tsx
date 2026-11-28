import React, { useState } from 'react';
import { Download, FileText, ImagePlus, Loader2, Printer, Save } from 'lucide-react';
import type { Assessment, CollaboratorRole, DocumentSettings } from '../types/assessment';
import { exportAssessmentToDocx } from '../utils/exportDocx';

interface DocumentFormatterProps {
  assessment: Assessment;
  teacherName: string;
  role: CollaboratorRole;
  onSaveDocSettings: (settings: DocumentSettings) => Promise<void>;
  onRecordExport: (format: 'pptx' | 'pdf' | 'docx') => Promise<void>;
}

export const DocumentFormatter: React.FC<DocumentFormatterProps> = ({
  assessment,
  teacherName,
  role,
  onSaveDocSettings,
  onRecordExport,
}) => {
  const [ds, setDs] = useState<DocumentSettings>(() => ({ ...assessment.documentSettings }));
  const [saving, setSaving] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  React.useEffect(() => {
    setDs({ ...assessment.documentSettings });
    setStatusNote(null);
  }, [assessment.id]);

  const formatChoice = (index: number) => {
    if (ds.choiceStyle === 'numeric') return `${index + 1}.`;
    const base = ds.choiceStyle === 'alpha_lower' ? 97 : 65;
    return `${String.fromCharCode(base + index)}.`;
  };

  const handlePrintPdf = async () => {
    await onRecordExport('pdf');
    window.print();
  };

  const handleDocxDownload = async () => {
    setExportingDocx(true);
    setStatusNote(null);
    try {
      const merged: Assessment = { ...assessment, documentSettings: ds };
      const fileName = await exportAssessmentToDocx(merged, teacherName);
      await onRecordExport('docx');
      setStatusNote(`Downloaded ${fileName}`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Word export failed.');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleSaveSettings = async () => {
    if (role === 'viewer') return;
    setSaving(true);
    try {
      await onSaveDocSettings(ds);
      setStatusNote('Document layout preferences saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setDs((prev) => ({ ...prev, schoolLogoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const paddingClass =
    ds.marginSize === 'compact' ? 'p-6' : ds.marginSize === 'wide' ? 'p-12' : 'p-9';
  const spacingClass =
    ds.spacing === 'tight' ? 'space-y-3' : ds.spacing === 'airy' ? 'space-y-7' : 'space-y-5';

  const sortedSections = [...assessment.sections].sort((a, b) => a.order - b.order);
  const sortedQuestions = [...assessment.questions].sort((a, b) => a.order - b.order);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Formatting Controls */}
      <aside
        data-tour="doc-formatter-controls"
        className="no-print space-y-5 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4"
      >
        <div className="border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Document Formatter & Export</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Configure printable exam paper layout independently from PowerPoint presentation settings.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Page Columns</label>
            <div className="mt-1.5 flex rounded-lg bg-slate-100 p-1">
              {([1, 2] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setDs((p) => ({ ...p, columns: col }))}
                  className={`flex-1 rounded-md py-1 text-xs font-medium ${
                    ds.columns === col
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {col} Col
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Font Size</label>
            <select
              value={ds.fontSize}
              onChange={(e) =>
                setDs((p) => ({ ...p, fontSize: Number(e.target.value) as 10 | 11 | 12 | 13 }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
            >
              {[10, 11, 12, 13].map((sz) => (
                <option key={sz} value={sz}>
                  {sz} pt
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Margins</label>
            <select
              value={ds.marginSize}
              onChange={(e) =>
                setDs((p) => ({
                  ...p,
                  marginSize: e.target.value as DocumentSettings['marginSize'],
                }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="wide">Wide</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Item Spacing</label>
            <select
              value={ds.spacing}
              onChange={(e) =>
                setDs((p) => ({
                  ...p,
                  spacing: e.target.value as DocumentSettings['spacing'],
                }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="tight">Tight</option>
              <option value="comfortable">Comfortable</option>
              <option value="airy">Airy</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Choice Label Format</label>
          <select
            value={ds.choiceStyle}
            onChange={(e) =>
              setDs((p) => ({
                ...p,
                choiceStyle: e.target.value as DocumentSettings['choiceStyle'],
              }))
            }
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="alpha_upper">Uppercase (A. B. C. D.)</option>
            <option value="alpha_lower">Lowercase (a. b. c. d.)</option>
            <option value="numeric">Numeric (1. 2. 3. 4.)</option>
          </select>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4 text-xs">
          <label className="flex items-center justify-between text-slate-700">
            <span>Show school header & crest</span>
            <input
              type="checkbox"
              checked={ds.showSchoolHeader}
              onChange={(e) => setDs((p) => ({ ...p, showSchoolHeader: e.target.checked }))}
            />
          </label>
          {ds.showSchoolHeader && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-3">
              <input
                type="text"
                value={ds.schoolName}
                onChange={(e) => setDs((p) => ({ ...p, schoolName: e.target.value }))}
                placeholder="School Name"
                className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
                <ImagePlus className="h-3.5 w-3.5" />
                Change School Logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLogoUpload(f);
                  }}
                />
              </label>
            </div>
          )}

          <label className="flex items-center justify-between text-slate-700">
            <span>Include student info fields</span>
            <input
              type="checkbox"
              checked={ds.showStudentFields}
              onChange={(e) => setDs((p) => ({ ...p, showStudentFields: e.target.checked }))}
            />
          </label>
          {ds.showStudentFields && (
            <input
              type="text"
              value={ds.studentFields.join(', ')}
              onChange={(e) =>
                setDs((p) => ({
                  ...p,
                  studentFields: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                }))
              }
              placeholder="Name, Grade & Section, Date, Score"
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
          )}

          <label className="flex items-center justify-between text-slate-700">
            <span>Auto-number assessment items</span>
            <input
              type="checkbox"
              checked={ds.autoNumbering}
              onChange={(e) => setDs((p) => ({ ...p, autoNumbering: e.target.checked }))}
            />
          </label>

          <label className="flex items-center justify-between text-slate-700">
            <span>Append Teacher Answer Key page</span>
            <input
              type="checkbox"
              checked={ds.showAnswerKeyPage}
              onChange={(e) => setDs((p) => ({ ...p, showAnswerKeyPage: e.target.checked }))}
            />
          </label>
        </div>

        <div className="space-y-2.5 border-t border-slate-200 pt-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={handleDocxDownload}
              disabled={exportingDocx}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              {exportingDocx ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Word (.docx)
            </button>
          </div>

          {role !== 'viewer' && (
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Document Layout'}
            </button>
          )}

          {statusNote && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{statusNote}</p>
          )}
        </div>
      </aside>

      {/* Right Live Printable Paper Preview */}
      <div data-tour="doc-formatter-preview" className="xl:col-span-8">
        <div
          className={`print-only-sheet mx-auto max-w-[816px] rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm ${paddingClass}`}
          style={{ fontSize: `${ds.fontSize}pt`, lineHeight: 1.5 }}
        >
          {ds.showSchoolHeader && (
            <div className="mb-4 flex items-center justify-center gap-4 border-b border-slate-300 pb-4 text-center">
              {ds.schoolLogoUrl && (
                <img
                  src={ds.schoolLogoUrl}
                  alt="School crest"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 object-contain"
                />
              )}
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-slate-900">
                  {ds.schoolName || 'Oakhaven Academy'}
                </p>
                <p className="text-xs text-slate-600">
                  {assessment.subject} · {assessment.gradeLevel}
                  {assessment.section ? ` (${assessment.section})` : ''} · {assessment.schoolYear}{' '}
                  · {assessment.term}
                </p>
              </div>
            </div>
          )}

          <div className="text-center">
            <h1 className="text-lg font-bold text-slate-900">{assessment.title}</h1>
            <p className="text-xs text-slate-600">
              {assessment.assessmentType} · Teacher: {teacherName}
            </p>
          </div>

          {ds.showStudentFields && ds.studentFields.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border border-slate-300 p-3 text-xs">
              {ds.studentFields.map((field) => (
                <div key={field} className="flex items-end gap-2">
                  <span className="font-medium text-slate-700 whitespace-nowrap">{field}:</span>
                  <span className="flex-1 border-b border-slate-400" />
                </div>
              ))}
            </div>
          )}

          {assessment.instructions && (
            <p className="mt-4 rounded bg-slate-50 px-3 py-2 text-xs text-slate-800 border border-slate-200">
              <strong className="font-semibold">Directions: </strong>
              {assessment.instructions}
            </p>
          )}

          {/* Sections & Questions */}
          <div className={`mt-6 ${spacingClass}`}>
            {sortedSections.map((sec) => {
              const secQs = sortedQuestions.filter((q) => q.sectionId === sec.id);
              if (secQs.length === 0) return null;

              return (
                <div key={sec.id} className="space-y-3">
                  <div className="border-b border-slate-200 pb-1">
                    <h2 className="text-sm font-bold text-slate-900">{sec.title}</h2>
                    {sec.instructions && (
                      <p className="text-xs italic text-slate-600">{sec.instructions}</p>
                    )}
                  </div>

                  <div
                    className={
                      ds.columns === 2
                        ? 'columns-1 gap-8 md:columns-2'
                        : spacingClass
                    }
                  >
                    {secQs.map((q) => {
                      const num = sortedQuestions.findIndex((item) => item.id === q.id) + 1;
                      return (
                        <div key={q.id} className="mb-4 break-inside-avoid space-y-1.5">
                          <p className="font-medium text-slate-900">
                            {ds.autoNumbering && (
                              <span className="mr-1.5 font-mono font-semibold">{num}.</span>
                            )}
                            {q.prompt}{' '}
                            <span className="font-mono text-[10px] text-slate-500">
                              ({q.points} pt{q.points === 1 ? '' : 's'})
                            </span>
                          </p>
                          {q.imageUrl && (
                            <img
                              src={q.imageUrl}
                              alt={`Figure for item ${num}`}
                              referrerPolicy="no-referrer"
                              className="my-2 max-h-40 rounded border border-slate-200 object-contain"
                            />
                          )}
                          {q.options.length > 0 && (
                            <div className="space-y-0.5 pl-4">
                              {q.options.map((opt, oi) => (
                                <p key={oi} className="text-slate-800">
                                  <span className="mr-1.5 font-mono text-[10px] font-semibold">
                                    {formatChoice(oi)}
                                  </span>
                                  {opt}
                                </p>
                              ))}
                            </div>
                          )}
                          {q.type === 'identification' && (
                            <p className="pl-4 pt-1 text-xs text-slate-500">
                              Answer: ______________________________________
                            </p>
                          )}
                          {q.type === 'short_answer' && (
                            <div className="space-y-3 pl-4 pt-2">
                              <div className="border-b border-slate-300" />
                              <div className="border-b border-slate-300" />
                            </div>
                          )}
                          {q.type === 'performance_task' &&
                            q.rubricCriteria &&
                            q.rubricCriteria.length > 0 && (
                              <table className="mt-2 w-full border-collapse border border-slate-300 text-[10px]">
                                <thead>
                                  <tr className="bg-slate-100">
                                    <th className="border border-slate-300 px-2 py-1 text-left">
                                      Criterion
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1 text-center">
                                      Pts
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1 text-left">
                                      Exemplary
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1 text-left">
                                      Proficient
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1 text-left">
                                      Developing
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {q.rubricCriteria.map((c) => (
                                    <tr key={c.id}>
                                      <td className="border border-slate-300 px-2 py-1 font-semibold">
                                        {c.criterion}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1 text-center font-mono">
                                        {c.maxPoints}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1">
                                        {c.levels[0]?.descriptor}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1">
                                        {c.levels[1]?.descriptor}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1">
                                        {c.levels[2]?.descriptor}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {ds.showAnswerKeyPage && (
            <div className="mt-8 border-t-2 border-dashed border-slate-300 pt-6">
              <h3 className="text-sm font-bold text-slate-900">
                Teacher Answer Key — {assessment.title}
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs">
                {sortedQuestions.map((q, idx) => (
                  <p key={q.id}>
                    <span className="font-mono font-semibold">{idx + 1}.</span>{' '}
                    {q.correctAnswer || '(Open / Rubric)'}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
