import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Presentation,
  Save,
} from 'lucide-react';
import type {
  Assessment,
  CollaboratorRole,
  PresentationSettings,
  PresentationThemeId,
} from '../types/assessment';
import {
  buildSlideDeckModel,
  exportAssessmentToPptx,
  PRESENTATION_THEMES,
} from '../utils/exportPptx';

interface PowerPointStudioProps {
  assessment: Assessment;
  teacherName: string;
  role: CollaboratorRole;
  onSaveSettings: (settings: PresentationSettings) => Promise<void>;
  onRecordExport: (format: 'pptx' | 'pdf' | 'docx') => Promise<void>;
}

export const PowerPointStudio: React.FC<PowerPointStudioProps> = ({
  assessment,
  teacherName,
  role,
  onSaveSettings,
  onRecordExport,
}) => {
  const [settings, setSettings] = useState<PresentationSettings>(() => ({
    ...assessment.presentationSettings,
  }));
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  React.useEffect(() => {
    setSettings({ ...assessment.presentationSettings });
    setCurrentSlideIdx(0);
    setStatusNote(null);
  }, [assessment.id]);

  const slides = useMemo(
    () => buildSlideDeckModel(assessment, teacherName, settings),
    [assessment, teacherName, settings]
  );

  const safeIdx = Math.min(currentSlideIdx, Math.max(slides.length - 1, 0));
  const activeSlide = slides[safeIdx];
  const theme = PRESENTATION_THEMES[settings.theme] || PRESENTATION_THEMES.editorial_ivory;
  const choiceLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

  const handleDownload = async () => {
    setExporting(true);
    setStatusNote(null);
    try {
      const fileName = await exportAssessmentToPptx(assessment, teacherName, settings);
      await onRecordExport('pptx');
      setStatusNote(`Downloaded ${fileName}`);
    } catch (err) {
      setStatusNote(
        err instanceof Error ? err.message : 'Unable to generate PowerPoint file.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSavePrefs = async () => {
    if (role === 'viewer') return;
    setSaving(true);
    try {
      await onSaveSettings(settings);
      setStatusNote('Slide presentation settings saved (assessment content unchanged).');
    } finally {
      setSaving(false);
    }
  };

  const hasAnswerKeys = assessment.questions.some(
    (q) => q.correctAnswer && q.correctAnswer.trim().length > 0
  );

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Configuration Rail */}
      <aside
        data-tour="pptx-studio-config"
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4"
      >
        <div className="border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <Presentation className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">PowerPoint Studio</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Converts this assessment into a classroom slide deck while preserving question order and original content.
          </p>
        </div>

        {/* Theme Picker */}
        <div>
          <label className="block text-xs font-semibold text-slate-700">Presentation Theme</label>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {(Object.keys(PRESENTATION_THEMES) as PresentationThemeId[]).map((tid) => {
              const t = PRESENTATION_THEMES[tid];
              const selected = settings.theme === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, theme: tid }))}
                  className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-colors ${
                    selected
                      ? 'border-blue-600 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex w-full items-center gap-2">
                    <span
                      className="h-4 w-4 rounded border border-slate-300 shrink-0"
                      style={{ backgroundColor: `#${t.bgHex}` }}
                    />
                    <span
                      className="h-4 w-2 rounded-sm shrink-0"
                      style={{ backgroundColor: `#${t.accentHex}` }}
                    />
                    <span className="truncate text-xs font-semibold text-slate-800">{t.name}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Questions per Slide & Aspect Ratio */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Questions per Slide
            </label>
            <div className="mt-1.5 flex rounded-lg bg-slate-100 p-1">
              {([1, 2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setSettings((s) => ({ ...s, questionsPerSlide: n }));
                    setCurrentSlideIdx(0);
                  }}
                  className={`flex-1 rounded-md py-1 font-mono text-xs font-medium ${
                    settings.questionsPerSlide === n
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Slide Aspect</label>
            <div className="mt-1.5 flex rounded-lg bg-slate-100 p-1">
              {(['16x9', '4x3'] as const).map((asp) => (
                <button
                  key={asp}
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, slideAspect: asp }))}
                  className={`flex-1 rounded-md py-1 font-mono text-xs font-medium ${
                    settings.slideAspect === asp
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {asp === '16x9' ? '16:9' : '4:3'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Slide Content Toggles */}
        <div className="space-y-2.5 border-t border-slate-200 pt-4 text-xs">
          <label className="flex items-center justify-between gap-2 text-slate-700">
            <span>Include section divider slides</span>
            <input
              type="checkbox"
              checked={settings.includeSectionDividers}
              onChange={(e) =>
                setSettings((s) => ({ ...s, includeSectionDividers: e.target.checked }))
              }
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-slate-700">
            <span>
              Include answer-reveal slides {!hasAnswerKeys && '(no keys set)'}
            </span>
            <input
              type="checkbox"
              disabled={!hasAnswerKeys}
              checked={settings.includeAnswerRevealSlides && hasAnswerKeys}
              onChange={(e) =>
                setSettings((s) => ({ ...s, includeAnswerRevealSlides: e.target.checked }))
              }
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-slate-700">
            <span>Show teacher & subject on title slide</span>
            <input
              type="checkbox"
              checked={settings.showTeacherAndSubjectOnTitle}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  showTeacherAndSubjectOnTitle: e.target.checked,
                }))
              }
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-slate-700">
            <span>Display points value on question slides</span>
            <input
              type="checkbox"
              checked={settings.includePointsLabel}
              onChange={(e) =>
                setSettings((s) => ({ ...s, includePointsLabel: e.target.checked }))
              }
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Slide Footer Label</label>
          <input
            type="text"
            value={settings.footerText}
            onChange={(e) => setSettings((s) => ({ ...s, footerText: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800"
          />
        </div>

        <div className="space-y-2.5 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={handleDownload}
            disabled={exporting || assessment.questions.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {exporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Packaging .pptx Deck...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download .pptx Presentation
              </>
            )}
          </button>

          {role !== 'viewer' && (
            <button
              type="button"
              onClick={handleSavePrefs}
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Presentation Settings'}
            </button>
          )}

          {statusNote && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{statusNote}</p>
          )}
        </div>
      </aside>

      {/* Right Interactive Slide Preview Stage */}
      <div data-tour="pptx-studio-stage" className="space-y-4 xl:col-span-8">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3">
          <div className="text-xs text-slate-600">
            Slide <span className="font-mono font-semibold text-slate-900">{safeIdx + 1}</span> of{' '}
            <span className="font-mono font-semibold text-slate-900">{slides.length}</span> ·{' '}
            <span className="capitalize">{activeSlide?.kind.replace('_', ' ')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIdx <= 0}
              onClick={() => setCurrentSlideIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={safeIdx >= slides.length - 1}
              onClick={() => setCurrentSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Live Slide Canvas */}
        {activeSlide && (
          <div
            className={`relative mx-auto flex w-full flex-col justify-between overflow-hidden rounded-xl border shadow-sm transition-colors ${
              settings.slideAspect === '4x3' ? 'aspect-[4/3] max-w-3xl' : 'aspect-[16/9]'
            }`}
            style={{
              backgroundColor: `#${theme.bgHex}`,
              borderColor: `#${theme.borderHex}`,
              color: `#${theme.bodyTextHex}`,
            }}
          >
            {activeSlide.kind === 'title' && (
              <div className="flex h-full flex-col justify-between p-8 sm:p-12">
                <div className="my-auto max-w-3xl space-y-4">
                  <div
                    className="h-1.5 w-16"
                    style={{ backgroundColor: `#${theme.accentHex}` }}
                  />
                  <p
                    className="font-mono text-xs font-semibold uppercase tracking-wider"
                    style={{ color: `#${theme.accentHex}` }}
                  >
                    {assessment.assessmentType}
                  </p>
                  <h2
                    className="text-2xl font-bold leading-tight sm:text-4xl"
                    style={{ color: `#${theme.titleTextHex}` }}
                  >
                    {activeSlide.title}
                  </h2>
                  {activeSlide.subtitle && (
                    <p
                      className="text-sm sm:text-base"
                      style={{ color: `#${theme.mutedTextHex}` }}
                    >
                      {activeSlide.subtitle}
                    </p>
                  )}
                </div>
                {activeSlide.metaLine && (
                  <p className="text-xs sm:text-sm" style={{ color: `#${theme.bodyTextHex}` }}>
                    {activeSlide.metaLine}
                  </p>
                )}
              </div>
            )}

            {activeSlide.kind === 'section' && (
              <div className="relative flex h-full flex-col justify-center p-10 sm:p-14">
                <div
                  className="absolute inset-y-0 left-0 w-3"
                  style={{ backgroundColor: `#${theme.accentHex}` }}
                />
                <p
                  className="font-mono text-xs font-semibold uppercase tracking-wider"
                  style={{ color: `#${theme.accentHex}` }}
                >
                  Section
                </p>
                <h2
                  className="mt-2 text-2xl font-bold sm:text-4xl"
                  style={{ color: `#${theme.titleTextHex}` }}
                >
                  {activeSlide.title}
                </h2>
                {activeSlide.subtitle && (
                  <p
                    className="mt-3 max-w-2xl text-sm sm:text-base"
                    style={{ color: `#${theme.mutedTextHex}` }}
                  >
                    {activeSlide.subtitle}
                  </p>
                )}
              </div>
            )}

            {activeSlide.kind === 'questions' && activeSlide.items && (
              <div className="flex h-full flex-col justify-between p-6 sm:p-9">
                <div
                  className="border-b pb-2.5"
                  style={{ borderColor: `#${theme.borderHex}` }}
                >
                  <p
                    className="text-xs font-semibold"
                    style={{ color: `#${theme.accentHex}` }}
                  >
                    {activeSlide.sectionTitle}
                  </p>
                </div>

                <div className="my-auto flex-1 space-y-5 overflow-y-auto py-4">
                  {activeSlide.items.map(({ number, question }) => (
                    <div
                      key={question.id}
                      className={`grid gap-5 ${
                        question.imageUrl && activeSlide.items?.length === 1
                          ? 'grid-cols-1 md:grid-cols-12 items-start'
                          : 'grid-cols-1'
                      }`}
                    >
                      <div
                        className={
                          question.imageUrl && activeSlide.items?.length === 1
                            ? 'md:col-span-7 space-y-3'
                            : 'space-y-2.5'
                        }
                      >
                        <p
                          className={`font-semibold leading-snug ${
                            activeSlide.items?.length === 1
                              ? 'text-base sm:text-xl'
                              : activeSlide.items?.length === 2
                                ? 'text-sm sm:text-base'
                                : 'text-xs sm:text-sm'
                          }`}
                          style={{ color: `#${theme.titleTextHex}` }}
                        >
                          {number}. {question.prompt}
                          {settings.includePointsLabel && (
                            <span
                              className="ml-2 font-mono text-xs font-normal"
                              style={{ color: `#${theme.mutedTextHex}` }}
                            >
                              [{question.points} pt{question.points === 1 ? '' : 's'}]
                            </span>
                          )}
                        </p>

                        {question.options.length > 0 && (
                          <div className="space-y-1.5 pl-4">
                            {question.options.map((opt, oi) => (
                              <p
                                key={oi}
                                className={
                                  activeSlide.items?.length === 1
                                    ? 'text-sm sm:text-base'
                                    : 'text-xs sm:text-sm'
                                }
                              >
                                <span
                                  className="mr-2 font-mono font-semibold"
                                  style={{ color: `#${theme.accentHex}` }}
                                >
                                  {choiceLetters[oi] || oi + 1}.
                                </span>
                                {opt}
                              </p>
                            ))}
                          </div>
                        )}

                        {question.type === 'performance_task' &&
                          question.rubricCriteria &&
                          question.rubricCriteria.length > 0 && (
                            <div className="space-y-1 pl-4 text-xs sm:text-sm">
                              <p
                                className="font-semibold"
                                style={{ color: `#${theme.mutedTextHex}` }}
                              >
                                Evaluation Criteria:
                              </p>
                              {question.rubricCriteria.map((c) => (
                                <p key={c.id}>
                                  • {c.criterion} ({c.maxPoints} pts)
                                </p>
                              ))}
                            </div>
                          )}
                      </div>

                      {question.imageUrl && activeSlide.items?.length === 1 && (
                        <div className="md:col-span-5 flex justify-center">
                          <img
                            src={question.imageUrl}
                            alt={`Figure for item ${number}`}
                            referrerPolicy="no-referrer"
                            className="max-h-56 rounded-lg border object-contain bg-white p-1"
                            style={{ borderColor: `#${theme.borderHex}` }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div
                  className="flex items-center justify-between pt-2 text-[11px]"
                  style={{ color: `#${theme.mutedTextHex}` }}
                >
                  <span>{settings.footerText || assessment.title}</span>
                  <span className="font-mono">
                    {safeIdx + 1} / {slides.length}
                  </span>
                </div>
              </div>
            )}

            {activeSlide.kind === 'answer_key' && activeSlide.answers && (
              <div className="flex h-full flex-col justify-between p-6 sm:p-9">
                <div>
                  <p
                    className="font-mono text-xs font-semibold uppercase"
                    style={{ color: `#${theme.accentHex}` }}
                  >
                    Answer Key
                  </p>
                  <h3
                    className="mt-1 text-xl font-bold"
                    style={{ color: `#${theme.titleTextHex}` }}
                  >
                    {activeSlide.title}
                  </h3>
                </div>

                <div className="my-auto overflow-hidden rounded-lg border" style={{ borderColor: `#${theme.borderHex}` }}>
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead style={{ backgroundColor: `#${theme.surfaceHex}` }}>
                      <tr>
                        <th className="px-3 py-2 font-semibold">Item</th>
                        <th className="px-3 py-2 font-semibold">Prompt</th>
                        <th className="px-3 py-2 font-semibold">Answer Key</th>
                        <th className="px-3 py-2 text-right font-semibold">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: `#${theme.borderHex}` }}>
                      {activeSlide.answers.map((ans) => (
                        <tr key={ans.number}>
                          <td
                            className="px-3 py-2 font-mono font-semibold"
                            style={{ color: `#${theme.accentHex}` }}
                          >
                            #{ans.number}
                          </td>
                          <td className="px-3 py-2 max-w-xs truncate">{ans.prompt}</td>
                          <td
                            className="px-3 py-2 font-semibold"
                            style={{ color: `#${theme.titleTextHex}` }}
                          >
                            {ans.answer}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">{ans.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div
                  className="flex items-center justify-between pt-2 text-[11px]"
                  style={{ color: `#${theme.mutedTextHex}` }}
                >
                  <span>{settings.footerText || assessment.title}</span>
                  <span className="font-mono">
                    {safeIdx + 1} / {slides.length}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Slide Filmstrip Strip */}
        <div className="flex gap-2 overflow-x-auto pb-2">
          {slides.map((sl, idx) => (
            <button
              key={sl.id}
              type="button"
              onClick={() => setCurrentSlideIdx(idx)}
              className={`min-w-[130px] max-w-[150px] shrink-0 rounded-lg border p-2.5 text-left transition-colors ${
                idx === safeIdx
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="font-mono text-[10px] font-semibold text-slate-500">
                Slide {idx + 1} · {sl.kind.replace('_', ' ')}
              </p>
              <p className="mt-1 truncate text-xs font-medium text-slate-800">{sl.title}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
