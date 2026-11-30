import { ProofreadPanel } from './ProofreadPanel';
import { useAutoCorrect } from '../utils/useAutoCorrect';
import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  BookOpen,
  Check,
  Copy,
  Eye,
  FilePlus2,
  ImagePlus,
  Library,
  Lock,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Assessment,
  AssessmentSection,
  AssessmentType,
  BankQuestion,
  CollaboratorRole,
  QuestionItem,
  QuestionType,
  RubricCriterion,
} from '../types/assessment';
import { AiAssistantDrawer } from './AiAssistantDrawer';

const ASSESSMENT_TYPES: AssessmentType[] = [
  'Short Quiz',
  'Long Quiz',
  'Long Test',
  'Periodic Assessment',
  'Classroom Evaluation',
  'Performance Task',
  'Identification',
  'Multiple Choice',
  'True or False',
  'Custom',
];

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: 'Multiple Choice',
  true_false: 'True or False',
  identification: 'Identification',
  short_answer: 'Short Answer',
  performance_task: 'Performance Task (Rubric)',
};

interface AssessmentBuilderProps {
  teacherId: string;
  assessment: Assessment;
  role: CollaboratorRole;
  questionBank: BankQuestion[];
  onSaveAssessment: (updated: Assessment, revisionSummary?: string) => Promise<void>;
  onSaveAsTemplate: (name: string, description: string, category: string) => Promise<void>;
  onSaveQuestionToBank: (question: QuestionItem) => Promise<void>;
}

export const AssessmentBuilder: React.FC<AssessmentBuilderProps> = ({
  teacherId,
  assessment,
  role,
  questionBank,
  onSaveAssessment,
  onSaveAsTemplate,
  onSaveQuestionToBank,
}) => {
  const [draft, setDraft] = useState<Assessment>(() => JSON.parse(JSON.stringify(assessment)));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [bankPickerOpen, setBankPickerOpen] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [tplName, setTplName] = useState(`${assessment.title} Template`);
  const [tplDesc, setTplDesc] = useState('');
  const [tplCategory, setTplCategory] = useState('Teacher Saved');

  // Undo / redo history of the draft
  const draftRef = React.useRef(draft);
  const past = React.useRef<Assessment[]>([]);
  const future = React.useRef<Assessment[]>([]);
  const lastEdit = React.useRef({ key: '', at: 0 });
  const autoCorrect = useAutoCorrect();

  // Keep synced when switching active assessment
  React.useEffect(() => {
    draftRef.current = JSON.parse(JSON.stringify(assessment));
    past.current = [];
    future.current = [];
    lastEdit.current = { key: '', at: 0 };
    setDraft(draftRef.current);
    setDirty(false);
    setSaveMessage(null);
  }, [assessment.id, assessment.updatedAt]);

  const readOnly = role === 'viewer';

  const show = (next: Assessment) => {
    draftRef.current = next;
    setDraft(next);
    setDirty(true);
    setSaveMessage(null);
  };

  // Quick typing with the same `key` is grouped into one undo step.
  const patchDraft = (updater: (prev: Assessment) => Assessment, key = '') => {
    if (readOnly) return;
    const prev = draftRef.current;
    const next = updater(prev);
    if (next === prev) return;
    const now = Date.now();
    if (!key || key !== lastEdit.current.key || now - lastEdit.current.at > 1000) {
      past.current = [...past.current.slice(-99), prev];
    }
    lastEdit.current = { key, at: now };
    future.current = [];
    show(next);
  };

  const step = (from: React.MutableRefObject<Assessment[]>, to: React.MutableRefObject<Assessment[]>) => {
    const next = from.current.pop();
    if (!next || readOnly) return;
    to.current.push(draftRef.current);
    lastEdit.current = { key: '', at: 0 };
    autoCorrect.forget();
    show(next);
  };
  const undo = () => step(past, future);
  const redo = () => step(future, past);

  const handleShortcut = (event: React.KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (!(event.ctrlKey || event.metaKey) || (key !== 'z' && key !== 'y')) return;
    event.preventDefault();
    if (key === 'y' || event.shiftKey) redo();
    else undo();
  };

  /** Auto-correcting props for one text box. */
  const text = (
    key: string,
    kind: 'prompt' | 'direction' | 'choice' | 'title',
    apply: (prev: Assessment, value: string) => Assessment
  ) =>
    autoCorrect.bind(kind, (value, isCorrection) =>
      patchDraft((prev) => apply(prev, value), isCorrection ? '' : key)
    );

  const withSection = (a: Assessment, id: string, fields: Partial<AssessmentSection>): Assessment => ({
    ...a,
    sections: a.sections.map((s) => (s.id === id ? { ...s, ...fields } : s)),
  });
  const withQuestion = (a: Assessment, id: string, change: (q: QuestionItem) => QuestionItem): Assessment => ({
    ...a,
    questions: a.questions.map((q) => (q.id === id ? change(q) : q)),
  });

  const handleSave = async (withRevision = false) => {
    setSaving(true);
    try {
      const summary = withRevision
        ? `Manual checkpoint (${draft.questions.length} items)`
        : undefined;
      await onSaveAssessment(draft, summary);
      setDirty(false);
      setSaveMessage(withRevision ? 'Saved + Revision checkpoint recorded' : 'Changes saved');
    } finally {
      setSaving(false);
    }
  };

  const addSection = () => {
    patchDraft((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: `sec-${Date.now()}`,
          title: `Part ${prev.sections.length + 1} — New Section`,
          instructions: '',
          order: prev.sections.length,
        },
      ],
    }));
  };

  const deleteSection = (secId: string) => {
    if (draft.sections.length <= 1) return;
    const fallbackSecId = draft.sections.find((s) => s.id !== secId)?.id || '';
    patchDraft((prev) => ({
      ...prev,
      sections: prev.sections
        .filter((s) => s.id !== secId)
        .map((s, idx) => ({ ...s, order: idx })),
      questions: prev.questions.map((q) =>
        q.sectionId === secId ? { ...q, sectionId: fallbackSecId } : q
      ),
    }));
  };

  const addQuestion = (sectionId: string, qType: QuestionType) => {
    const newQ: QuestionItem = {
      id: `q-${Date.now()}`,
      sectionId,
      type: qType,
      prompt: '',
      options:
        qType === 'multiple_choice'
          ? ['Option A', 'Option B', 'Option C', 'Option D']
          : qType === 'true_false'
            ? ['True', 'False']
            : [],
      correctAnswer: qType === 'true_false' ? 'True' : qType === 'multiple_choice' ? 'Option A' : '',
      points: qType === 'performance_task' ? 15 : 1,
      topicTag: draft.topic || draft.subject,
      order: draft.questions.length,
      rubricCriteria:
        qType === 'performance_task'
          ? [
              {
                id: `rub-${Date.now()}`,
                criterion: 'Conceptual Accuracy & Completeness',
                maxPoints: 15,
                levels: [
                  { label: 'Exemplary', points: 15, descriptor: 'Thorough and accurate mastery.' },
                  { label: 'Proficient', points: 12, descriptor: 'Solid conceptual accuracy.' },
                  { label: 'Developing', points: 8, descriptor: 'Partial understanding.' },
                  { label: 'Beginning', points: 4, descriptor: 'Needs guided review.' },
                ],
              },
            ]
          : undefined,
    };
    patchDraft((prev) => ({
      ...prev,
      questions: [...prev.questions, newQ],
    }));
  };

  const updateQuestion = (qId: string, fields: Partial<QuestionItem>) => {
    patchDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === qId ? { ...q, ...fields } : q)),
    }));
  };

  const duplicateQuestion = (q: QuestionItem) => {
    const copy: QuestionItem = {
      ...JSON.parse(JSON.stringify(q)),
      id: `q-${Date.now()}`,
      order: draft.questions.length,
    };
    patchDraft((prev) => ({
      ...prev,
      questions: [...prev.questions, copy],
    }));
  };

  const deleteQuestion = (qId: string) => {
    patchDraft((prev) => ({
      ...prev,
      questions: prev.questions
        .filter((q) => q.id !== qId)
        .map((q, idx) => ({ ...q, order: idx })),
    }));
  };

  const moveQuestion = (qId: string, direction: -1 | 1) => {
    patchDraft((prev) => {
      const sorted = [...prev.questions].sort((a, b) => a.order - b.order);
      const index = sorted.findIndex((q) => q.id === qId);
      const targetIndex = index + direction;
      if (index < 0 || targetIndex < 0 || targetIndex >= sorted.length) return prev;
      const temp = sorted[index];
      sorted[index] = sorted[targetIndex];
      sorted[targetIndex] = temp;
      return {
        ...prev,
        questions: sorted.map((q, idx) => ({ ...q, order: idx })),
      };
    });
  };

  const handleImageUpload = (qId: string, file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        updateQuestion(qId, { imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const totalPoints = draft.questions.reduce((acc, q) => acc + (q.points || 0), 0);
  const sortedSections = [...draft.sections].sort((a, b) => a.order - b.order);
  const sortedQuestions = [...draft.questions].sort((a, b) => a.order - b.order);

  const filteredBank = questionBank.filter((b) => {
    if (!bankSearch.trim()) return true;
    const q = bankSearch.toLowerCase();
    return (
      b.prompt.toLowerCase().includes(q) ||
      b.subject.toLowerCase().includes(q) ||
      b.topic.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Builder Toolbar */}
      <div
        data-tour="builder-toolbar"
        className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
            {draft.questions.length} items · {totalPoints} total pts
          </span>
          {readOnly && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <Lock className="h-3.5 w-3.5" />
              Viewer access (read-only)
            </span>
          )}
          {dirty && !readOnly && (
            <span className="text-xs font-medium text-amber-700">Unsaved edits</span>
          )}
          {saveMessage && !dirty && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              {saveMessage}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              previewMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? 'Back to Editor' : 'Preview Assessment'}
          </button>

          {!readOnly && (
            <>
              {[
                { label: 'Undo', hint: 'Ctrl+Z', run: undo, empty: past.current.length === 0 },
                { label: 'Redo', hint: 'Ctrl+Y', run: redo, empty: future.current.length === 0 },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  title={b.hint}
                  disabled={b.empty || previewMode}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={b.run}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {b.label}
                </button>
              ))}
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                <input type="checkbox" checked={autoCorrect.enabled} onChange={autoCorrect.toggle} />
                Auto-correct
              </label>

              <button
                type="button"
                onClick={() => setBankPickerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Library className="h-3.5 w-3.5" />
                Insert from Bank
              </button>

              <button
                type="button"
                onClick={() => setAiOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Draft Assistant
              </button>

              <button
                type="button"
                onClick={() => setTemplateModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Save as Template
              </button>

              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Save Checkpoint
              </button>

              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}
        </div>
      </div>

      {previewMode ? (
        /* Live Assessment Preview */
        <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="border-b border-slate-200 pb-5">
            <p className="text-xs font-medium text-slate-500">
              {draft.subject} · {draft.gradeLevel} {draft.section ? `(${draft.section})` : ''} ·{' '}
              {draft.assessmentType}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{draft.title}</h2>
            {draft.topic && <p className="mt-1 text-sm text-slate-600">Topic: {draft.topic}</p>}
            {draft.instructions && (
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                <span className="font-semibold">Instructions: </span>
                {draft.instructions}
              </p>
            )}
          </div>

          <div className="mt-6 space-y-8">
            {sortedSections.map((sec) => {
              const secQs = sortedQuestions.filter((q) => q.sectionId === sec.id);
              return (
                <div key={sec.id} className="space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{sec.title}</h3>
                    {sec.instructions && (
                      <p className="text-xs text-slate-500">{sec.instructions}</p>
                    )}
                  </div>
                  <div className="space-y-5">
                    {secQs.map((q) => {
                      const itemNum = sortedQuestions.findIndex((item) => item.id === q.id) + 1;
                      return (
                        <div key={q.id} className="space-y-2">
                          <p className="text-sm font-medium text-slate-900">
                            <span className="font-mono text-slate-500">{itemNum}.</span> {q.prompt}{' '}
                            <span className="font-mono text-xs text-slate-500">
                              ({q.points} pt{q.points === 1 ? '' : 's'})
                            </span>
                          </p>
                          {q.imageUrl && (
                            <img
                              src={q.imageUrl}
                              alt={`Illustration for question ${itemNum}`}
                              referrerPolicy="no-referrer"
                              className="max-h-56 rounded-lg border border-slate-200 object-contain"
                            />
                          )}
                          {q.options.length > 0 && (
                            <div className="grid grid-cols-1 gap-1.5 pl-5 sm:grid-cols-2">
                              {q.options.map((opt, oi) => (
                                <p key={oi} className="text-sm text-slate-700">
                                  <span className="font-mono text-xs text-slate-500">
                                    {String.fromCharCode(65 + oi)}.
                                  </span>{' '}
                                  {opt}
                                </p>
                              ))}
                            </div>
                          )}
                          {q.correctAnswer && (
                            <p className="pl-5 text-xs font-medium text-emerald-700">
                              Answer Key: {q.correctAnswer}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Editor Workspace */
        <div className="space-y-6" onKeyDown={handleShortcut}>
          <ProofreadPanel assessment={draft} />

          {/* Metadata Card */}
          <section
            data-tour="builder-metadata"
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-sm font-semibold text-slate-900">Assessment Details & Metadata</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-600">Title</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={draft.title}
                  onChange={(e) => patchDraft((p) => ({ ...p, title: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Assessment Type</label>
                <select
                  disabled={readOnly}
                  value={draft.assessmentType}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      assessmentType: e.target.value as AssessmentType,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                >
                  {ASSESSMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Subject</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={draft.subject}
                  onChange={(e) => patchDraft((p) => ({ ...p, subject: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Grade & Section</label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    disabled={readOnly}
                    value={draft.gradeLevel}
                    onChange={(e) => patchDraft((p) => ({ ...p, gradeLevel: e.target.value }))}
                    placeholder="Grade"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                  />
                  <input
                    type="text"
                    disabled={readOnly}
                    value={draft.section}
                    onChange={(e) => patchDraft((p) => ({ ...p, section: e.target.value }))}
                    placeholder="Section"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  School Year · Term · Date
                </label>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    disabled={readOnly}
                    value={draft.schoolYear}
                    onChange={(e) => patchDraft((p) => ({ ...p, schoolYear: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs text-slate-900 disabled:bg-slate-50"
                  />
                  <input
                    type="text"
                    disabled={readOnly}
                    value={draft.term}
                    onChange={(e) => patchDraft((p) => ({ ...p, term: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs text-slate-900 disabled:bg-slate-50"
                  />
                  <input
                    type="date"
                    disabled={readOnly}
                    value={draft.assessmentDate}
                    onChange={(e) => patchDraft((p) => ({ ...p, assessmentDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs text-slate-900 disabled:bg-slate-50"
                  />
                </div>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600">Topic / Lesson</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={draft.topic}
                  onChange={(e) => patchDraft((p) => ({ ...p, topic: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600">
                  General Student Instructions
                </label>
                <textarea
                  rows={2}
                  disabled={readOnly}
                  value={draft.instructions}
                  {...text('instructions', 'direction', (p, v) => ({ ...p, instructions: v }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {/* Sections & Questions */}
          {sortedSections.map((sec, secIdx) => {
            const secQuestions = sortedQuestions.filter((q) => q.sectionId === sec.id);
            return (
              <section
                key={sec.id}
                data-tour={secIdx === 0 ? 'builder-sections' : undefined}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
              >
                <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start">
                  <div className="flex-1 space-y-2">
                    <input
                      type="text"
                      disabled={readOnly}
                      value={sec.title}
                      {...text(`title-${sec.id}`, 'title', (p, v) => withSection(p, sec.id, { title: v }))}
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-base font-semibold text-slate-900 disabled:bg-slate-50"
                    />
                    <input
                      type="text"
                      disabled={readOnly}
                      value={sec.instructions}
                      {...text(`dir-${sec.id}`, 'direction', (p, v) => withSection(p, sec.id, { instructions: v }))}
                      placeholder="Section directions (optional)"
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 disabled:bg-slate-50"
                    />
                  </div>
                  {!readOnly && draft.sections.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteSection(sec.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Part
                    </button>
                  )}
                </div>

                {secQuestions.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    No questions in this section yet. Add an item below.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {secQuestions.map((q) => {
                      const globalIdx = sortedQuestions.findIndex((x) => x.id === q.id);
                      return (
                        <div key={q.id} id={`question-${q.id}`} className="py-5 first:pt-0 last:pb-0 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                Item #{globalIdx + 1}
                              </span>
                              <select
                                disabled={readOnly}
                                value={q.type}
                                onChange={(e) => {
                                  const nextType = e.target.value as QuestionType;
                                  updateQuestion(q.id, {
                                    type: nextType,
                                    options:
                                      nextType === 'multiple_choice'
                                        ? q.options.length >= 2
                                          ? q.options
                                          : ['Option A', 'Option B', 'Option C', 'Option D']
                                        : nextType === 'true_false'
                                          ? ['True', 'False']
                                          : [],
                                  });
                                }}
                                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                              >
                                {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                                  <option key={k} value={k}>
                                    {lbl}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                disabled={readOnly}
                                value={q.topicTag || ''}
                                onChange={(e) => updateQuestion(q.id, { topicTag: e.target.value })}
                                placeholder="Topic tag"
                                className="w-36 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600"
                              />
                            </div>

                            <div className="flex items-center gap-1.5">
                              <label className="text-xs text-slate-500">Pts</label>
                              <input
                                type="number"
                                min={0}
                                disabled={readOnly}
                                value={q.points}
                                onChange={(e) =>
                                  updateQuestion(q.id, { points: Number(e.target.value) || 0 })
                                }
                                className="w-14 rounded-md border border-slate-200 px-2 py-1 font-mono text-xs text-slate-900 tabular-nums"
                              />
                              {!readOnly && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => moveQuestion(q.id, -1)}
                                    title="Move up"
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveQuestion(q.id, 1)}
                                    title="Move down"
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onSaveQuestionToBank(q)}
                                    title="Save to Question Bank"
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                                  >
                                    <BookmarkPlus className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => duplicateQuestion(q)}
                                    title="Duplicate question"
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteQuestion(q.id)}
                                    title="Delete question"
                                    className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            disabled={readOnly}
                            value={q.prompt}
                            {...text(`prompt-${q.id}`, 'prompt', (p, v) => withQuestion(p, q.id, (item) => ({ ...item, prompt: v })))}
                            placeholder="Enter question prompt, activity instruction, or evaluation prompt..."
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                          />

                          {/* Image attachment */}
                          <div className="flex flex-wrap items-center gap-3">
                            {q.imageUrl ? (
                              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                                <img
                                  src={q.imageUrl}
                                  alt="Question figure"
                                  referrerPolicy="no-referrer"
                                  className="h-16 w-24 rounded object-contain bg-white"
                                />
                                {!readOnly && (
                                  <button
                                    type="button"
                                    onClick={() => updateQuestion(q.id, { imageUrl: undefined })}
                                    className="text-xs font-medium text-red-600 hover:underline"
                                  >
                                    Remove Image
                                  </button>
                                )}
                              </div>
                            ) : (
                              !readOnly && (
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50">
                                  <ImagePlus className="h-3.5 w-3.5" />
                                  Attach Figure / Diagram
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleImageUpload(q.id, f);
                                    }}
                                  />
                                </label>
                              )
                            )}
                          </div>

                          {/* Options for MCQ / True-False */}
                          {(q.type === 'multiple_choice' || q.type === 'true_false') && (
                            <div className="space-y-2 pl-2">
                              {q.options.map((opt, oi) => (
                                <div key={oi} className="flex items-center gap-2">
                                  <input
                                    type="radio"
                                    name={`key-${q.id}`}
                                    disabled={readOnly}
                                    checked={q.correctAnswer === opt && opt.length > 0}
                                    onChange={() => updateQuestion(q.id, { correctAnswer: opt })}
                                    title="Mark as answer key"
                                  />
                                  <span className="font-mono text-xs text-slate-500 w-5">
                                    {String.fromCharCode(65 + oi)}.
                                  </span>
                                  <input
                                    type="text"
                                    disabled={readOnly || q.type === 'true_false'}
                                    value={opt}
                                    {...text(`opt-${q.id}-${oi}`, 'choice', (p, v) =>
                                      withQuestion(p, q.id, (item) => ({
                                        ...item,
                                        options: item.options.map((o, n) => (n === oi ? v : o)),
                                        // keep the answer key pointing at the edited choice
                                        correctAnswer:
                                          item.correctAnswer === item.options[oi] ? v : item.correctAnswer,
                                      }))
                                    )}
                                    className="flex-1 rounded-md border border-slate-200 px-2.5 py-1 text-sm text-slate-800 disabled:bg-slate-50"
                                  />
                                  {!readOnly && q.type === 'multiple_choice' && q.options.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextOpts = q.options.filter((_, idx) => idx !== oi);
                                        updateQuestion(q.id, { options: nextOpts });
                                      }}
                                      className="text-xs text-slate-400 hover:text-red-600"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              ))}
                              {!readOnly && q.type === 'multiple_choice' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQuestion(q.id, {
                                      options: [
                                        ...q.options,
                                        `Option ${String.fromCharCode(65 + q.options.length)}`,
                                      ],
                                    })
                                  }
                                  className="text-xs font-medium text-blue-600 hover:underline"
                                >
                                  + Add Choice
                                </button>
                              )}
                            </div>
                          )}

                          {/* Rubric Editor for Performance Tasks */}
                          {q.type === 'performance_task' && q.rubricCriteria && (
                            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold text-slate-700">
                                  Evaluation Rubric Criteria
                                </p>
                                {!readOnly && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuestion(q.id, {
                                        rubricCriteria: [
                                          ...(q.rubricCriteria || []),
                                          {
                                            id: `rub-${Date.now()}`,
                                            criterion: 'New Criterion',
                                            maxPoints: 10,
                                            levels: [
                                              { label: 'Exemplary', points: 10, descriptor: 'Exceeds standard.' },
                                              { label: 'Proficient', points: 8, descriptor: 'Meets standard.' },
                                              { label: 'Developing', points: 5, descriptor: 'Approaching standard.' },
                                              { label: 'Beginning', points: 2, descriptor: 'Needs support.' },
                                            ],
                                          },
                                        ],
                                      })
                                    }
                                    className="text-xs font-medium text-blue-600 hover:underline"
                                  >
                                    + Add Criterion
                                  </button>
                                )}
                              </div>
                              {q.rubricCriteria.map((crit, ci) => (
                                <div key={crit.id} className="rounded border border-slate-200 bg-white p-2.5 text-xs space-y-1.5">
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      disabled={readOnly}
                                      value={crit.criterion}
                                      onChange={(e) => {
                                        const next = [...(q.rubricCriteria || [])];
                                        next[ci] = { ...crit, criterion: e.target.value };
                                        updateQuestion(q.id, { rubricCriteria: next });
                                      }}
                                      className="flex-1 rounded border border-slate-200 px-2 py-1 font-medium"
                                    />
                                    <input
                                      type="number"
                                      disabled={readOnly}
                                      value={crit.maxPoints}
                                      onChange={(e) => {
                                        const next = [...(q.rubricCriteria || [])];
                                        next[ci] = { ...crit, maxPoints: Number(e.target.value) || 0 };
                                        updateQuestion(q.id, { rubricCriteria: next });
                                      }}
                                      className="w-16 rounded border border-slate-200 px-2 py-1 font-mono"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Answer Key Input */}
                          <div className="flex items-center gap-2 pt-1">
                            <span className="text-xs font-medium text-slate-600">Answer Key:</span>
                            <input
                              type="text"
                              disabled={readOnly}
                              value={q.correctAnswer}
                              onChange={(e) =>
                                updateQuestion(q.id, { correctAnswer: e.target.value })
                              }
                              placeholder="Expected answer or grading note"
                              className="flex-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-emerald-700 disabled:bg-slate-50"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
                    <span className="text-xs font-medium text-slate-500">Add Item:</span>
                    {(
                      [
                        ['multiple_choice', 'Multiple Choice'],
                        ['true_false', 'True / False'],
                        ['identification', 'Identification'],
                        ['short_answer', 'Short Answer'],
                        ['performance_task', 'Performance Task'],
                      ] as const
                    ).map(([qType, lbl]) => (
                      <button
                        key={qType}
                        type="button"
                        onClick={() => addQuestion(sec.id, qType)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}

          {!readOnly && (
            <button
              type="button"
              onClick={addSection}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-3 text-sm font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600"
            >
              <Plus className="h-4 w-4" />
              Add Assessment Section / Part
            </button>
          )}
        </div>
      )}

      {/* Question Bank Picker Modal */}
      {bankPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-600" />
                <h3 className="text-base font-semibold text-slate-900">
                  Insert from Reusable Question Bank
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBankPickerOpen(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            <div className="border-b border-slate-200 px-6 py-3">
              <input
                type="text"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Search by subject, topic, or question text..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex-1 divide-y divide-slate-200 overflow-y-auto px-6">
              {filteredBank.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {item.subject} · {item.topic} · {item.gradeLevel} · {item.points} pts
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900">{item.prompt}</p>
                    {item.correctAnswer && (
                      <p className="mt-1 text-xs text-emerald-700">Key: {item.correctAnswer}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const secId = sortedSections[0]?.id || 'default';
                      patchDraft((prev) => ({
                        ...prev,
                        questions: [
                          ...prev.questions,
                          {
                            id: `q-${Date.now()}`,
                            sectionId: secId,
                            type: item.type,
                            prompt: item.prompt,
                            options: [...item.options],
                            correctAnswer: item.correctAnswer,
                            points: item.points,
                            imageUrl: item.imageUrl,
                            rubricCriteria: item.rubricCriteria,
                            topicTag: item.topic,
                            order: prev.questions.length,
                          },
                        ],
                      }));
                      setBankPickerOpen(false);
                    }}
                    className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Insert
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Save As Template Modal */}
      {templateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Save as Reusable Template</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700">Template Name</label>
              <input
                type="text"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Category</label>
              <input
                type="text"
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Description</label>
              <textarea
                rows={2}
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                placeholder="Describe when to reuse this layout..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTemplateModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onSaveAsTemplate(tplName, tplDesc, tplCategory);
                  setTemplateModalOpen(false);
                }}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}

      <AiAssistantDrawer
        open={aiOpen}
        teacherId={teacherId}
        assessment={draft}
        onClose={() => setAiOpen(false)}
        onInsertQuestions={(newItems) => {
          patchDraft((prev) => ({
            ...prev,
            questions: [
              ...prev.questions,
              ...newItems.map((item, idx) => ({
                ...item,
                id: `q-ai-${Date.now()}-${idx}`,
                order: prev.questions.length + idx,
              })),
            ],
          }));
        }}
        onApplyInstructions={(instructions) => {
          patchDraft((prev) => ({ ...prev, instructions }));
        }}
        onApplyFormatSections={(newSections) => {
          patchDraft((prev) => ({
            ...prev,
            sections: [
              ...prev.sections,
              ...newSections.map((s, idx) => ({
                id: `sec-ai-${Date.now()}-${idx}`,
                title: s.title,
                instructions: s.instructions,
                order: prev.sections.length + idx,
              })),
            ],
          }));
        }}
        onInsertRubricTask={(prompt, criteria) => {
          const secId = sortedSections[0]?.id || 'default';
          patchDraft((prev) => ({
            ...prev,
            questions: [
              ...prev.questions,
              {
                id: `q-rub-${Date.now()}`,
                sectionId: secId,
                type: 'performance_task',
                prompt,
                options: [],
                correctAnswer: 'Graded using attached analytic rubric.',
                points: criteria.reduce((sum, c) => sum + c.maxPoints, 0),
                rubricCriteria: criteria,
                topicTag: prev.topic || 'Performance Task',
                order: prev.questions.length,
              },
            ],
          }));
        }}
        onApplyTopicTags={(assignments) => {
          const map = new Map(assignments.map((a) => [a.questionId, a.topicTag]));
          patchDraft((prev) => ({
            ...prev,
            questions: prev.questions.map((q) => ({
              ...q,
              topicTag: map.get(q.id) || q.topicTag,
            })),
          }));
        }}
      />
    </div>
  );
};
