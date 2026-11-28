import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Copy,
  FilePlus2,
  Library,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  Assessment,
  AssessmentTemplate,
  BankQuestion,
  QuestionType,
  Teacher,
} from '../types/assessment';

interface TemplatesViewProps {
  templates: AssessmentTemplate[];
  teachers: Teacher[];
  onUseTemplate: (template: AssessmentTemplate) => Promise<void>;
  onDuplicateTemplate: (templateId: string) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  teachers,
  onUseTemplate,
  onDuplicateTemplate,
  onDeleteTemplate,
}) => {
  const [search, setSearch] = useState('');
  const teacherMap = useMemo(() => {
    const m = new Map<string, Teacher>();
    teachers.forEach((t) => m.set(t.id, t));
    return m;
  }, [teachers]);

  const filtered = templates.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.assessmentType.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div
        data-tour="templates-header"
        className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Assessment Template Library</h1>
          <p className="mt-1 text-sm text-slate-600">
            Start assessments from curated classroom blueprints or duplicate and customize saved templates.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      <div
        data-tour="templates-grid"
        className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
      >
        {filtered.map((tpl) => {
          const author = teacherMap.get(tpl.ownerId);
          return (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {tpl.category} · {tpl.assessmentType} · {tpl.questions.length} sample items
                </p>
                <h2 className="mt-1.5 text-base font-semibold text-slate-900">{tpl.name}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{tpl.description}</p>
                <p className="mt-3 text-xs text-slate-500">
                  {tpl.isSystem ? 'InsightED Curated Blueprint' : `Saved by ${author?.name || 'Teacher'}`}{' '}
                  · {tpl.documentSettings.columns}-column print layout
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Use Template
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateTemplate(tpl.id)}
                  title="Duplicate and customize"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </button>
                {!tpl.isSystem && (
                  <button
                    type="button"
                    onClick={() => onDeleteTemplate(tpl.id)}
                    title="Delete custom template"
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface QuestionBankViewProps {
  questionBank: BankQuestion[];
  assessments: Assessment[];
  activeTeacherId: string;
  onAddBankQuestion: (payload: Omit<BankQuestion, 'id' | 'authorId' | 'createdAt'>) => Promise<void>;
  onDeleteBankQuestion: (id: string) => Promise<void>;
  onInsertIntoAssessment: (assessmentId: string, question: BankQuestion) => Promise<void>;
}

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  questionBank,
  assessments,
  activeTeacherId,
  onAddBankQuestion,
  onDeleteBankQuestion,
  onInsertIntoAssessment,
}) => {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [addingOpen, setAddingOpen] = useState(false);
  const [targetAssessmentId, setTargetAssessmentId] = useState(
    assessments.find((a) => !a.archived)?.id || ''
  );

  // New question form state
  const [subject, setSubject] = useState('Biology');
  const [topic, setTopic] = useState('');
  const [gradeLevel, setGradeLevel] = useState('Grade 10');
  const [qType, setQType] = useState<QuestionType>('multiple_choice');
  const [prompt, setPrompt] = useState('');
  const [optionsText, setOptionsText] = useState('Option A\nOption B\nOption C\nOption D');
  const [correctAnswer, setCorrectAnswer] = useState('Option A');
  const [points, setPoints] = useState(1);

  const editableAssessments = assessments.filter(
    (a) =>
      !a.archived &&
      (a.ownerId === activeTeacherId ||
        a.collaborators.some((c) => c.teacherId === activeTeacherId && c.role === 'editor'))
  );

  const subjects = useMemo(
    () => Array.from(new Set(questionBank.map((q) => q.subject))).sort(),
    [questionBank]
  );

  const filtered = questionBank.filter((q) => {
    if (subjectFilter !== 'all' && q.subject !== subjectFilter) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      return (
        q.prompt.toLowerCase().includes(s) ||
        q.topic.toLowerCase().includes(s) ||
        q.subject.toLowerCase().includes(s)
      );
    }
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const opts =
      qType === 'multiple_choice'
        ? optionsText
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean)
        : qType === 'true_false'
          ? ['True', 'False']
          : [];
    await onAddBankQuestion({
      subject: subject.trim() || 'General',
      topic: topic.trim() || 'General',
      gradeLevel: gradeLevel.trim() || 'Grade 10',
      type: qType,
      prompt: prompt.trim(),
      options: opts,
      correctAnswer: correctAnswer.trim(),
      points,
    });
    setPrompt('');
    setTopic('');
    setAddingOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reusable Question Bank</h1>
          <p className="mt-1 text-sm text-slate-600">
            Organize saved questions by subject and topic, then insert them directly into active assessments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddingOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Bank Question
        </button>
      </div>

      {addingOpen && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 className="text-sm font-semibold text-slate-900">New Reusable Question</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              placeholder="Grade Level"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={qType}
              onChange={(e) => setQType(e.target.value as QuestionType)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="multiple_choice">Multiple Choice</option>
              <option value="true_false">True / False</option>
              <option value="identification">Identification</option>
              <option value="short_answer">Short Answer</option>
            </select>
          </div>
          <textarea
            rows={2}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Question prompt..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          {qType === 'multiple_choice' && (
            <textarea
              rows={3}
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              placeholder="One option per line"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono"
            />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input
              type="text"
              value={correctAnswer}
              onChange={(e) => setCorrectAnswer(e.target.value)}
              placeholder="Answer key"
              className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              value={points}
              onChange={(e) => setPoints(Number(e.target.value) || 1)}
              className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddingOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            >
              Save to Bank
            </button>
          </div>
        </form>
      )}

      {/* Filters & Target Assessment Selector */}
      <div
        data-tour="bank-controls"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topic or prompt..."
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Insert target:
          </span>
          <select
            value={targetAssessmentId}
            onChange={(e) => setTargetAssessmentId(e.target.value)}
            className="max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
          >
            {editableAssessments.length === 0 ? (
              <option value="">No editable assessment</option>
            ) : (
              editableAssessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Bank List */}
      <div
        data-tour="bank-list"
        className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white"
      >
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Library className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No saved questions match</p>
          </div>
        ) : (
          filtered.map((q) => (
            <div
              key={q.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start"
            >
              <div className="space-y-1.5">
                <p className="text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{q.subject}</span> · {q.topic} ·{' '}
                  {q.gradeLevel} · {q.type.replace('_', ' ')} ·{' '}
                  <span className="font-mono">{q.points} pts</span>
                </p>
                <p className="text-sm font-medium text-slate-900">{q.prompt}</p>
                {q.options.length > 0 && (
                  <p className="text-xs text-slate-600">Options: {q.options.join(' / ')}</p>
                )}
                {q.correctAnswer && (
                  <p className="text-xs font-medium text-emerald-700">
                    Answer Key: {q.correctAnswer}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!targetAssessmentId}
                  onClick={() => onInsertIntoAssessment(targetAssessmentId, q)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-40 whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Insert into Assessment
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBankQuestion(q.id)}
                  title="Delete from bank"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
