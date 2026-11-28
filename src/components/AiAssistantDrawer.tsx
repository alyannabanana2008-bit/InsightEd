import React, { useState } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { api } from '../services/api';
import type {
  Assessment,
  AssessmentSection,
  QuestionItem,
  QuestionType,
  RubricCriterion,
} from '../types/assessment';

interface AiAssistantDrawerProps {
  open: boolean;
  teacherId: string;
  assessment: Assessment;
  onClose: () => void;
  onInsertQuestions: (questions: Omit<QuestionItem, 'id' | 'order'>[]) => void;
  onApplyInstructions: (instructions: string) => void;
  onApplyFormatSections: (sections: { title: string; instructions: string }[]) => void;
  onInsertRubricTask: (prompt: string, criteria: RubricCriterion[]) => void;
  onApplyTopicTags: (assignments: { questionId: string; topicTag: string }[]) => void;
}

type Mode =
  | 'generate_questions'
  | 'suggest_options'
  | 'draft_instructions'
  | 'suggest_format'
  | 'generate_rubric'
  | 'organize_by_topic';

interface DraftQuestion {
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  points: number;
  topicTag: string;
  selected: boolean;
}

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  teacherId,
  assessment,
  onClose,
  onInsertQuestions,
  onApplyInstructions,
  onApplyFormatSections,
  onInsertRubricTask,
  onApplyTopicTags,
}) => {
  const [mode, setMode] = useState<Mode>('generate_questions');
  const [topic, setTopic] = useState(assessment.topic || '');
  const [sourceMaterial, setSourceMaterial] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>('multiple_choice');
  const [count, setCount] = useState(3);
  const [promptInput, setPromptInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Staged editable outputs
  const [stagedQuestions, setStagedQuestions] = useState<DraftQuestion[]>([]);
  const [stagedOptions, setStagedOptions] = useState<{
    options: string[];
    correctAnswer: string;
    rationale?: string;
  } | null>(null);
  const [stagedInstructions, setStagedInstructions] = useState<{
    assessmentInstructions: string;
    sectionInstructions: string;
  } | null>(null);
  const [stagedFormat, setStagedFormat] = useState<{
    recommendedType: string;
    estimatedMinutes: number;
    rationale: string;
    sections: { title: string; instructions: string; suggestedItemCount: number; questionMix: string }[];
  } | null>(null);
  const [stagedRubric, setStagedRubric] = useState<RubricCriterion[]>([]);
  const [stagedTags, setStagedTags] = useState<
    { questionId: string; topicTag: string; suggestedSection: string }[]
  >([]);

  if (!open) return null;

  const targetSectionId = assessment.sections[0]?.id || 'default';

  const runAssist = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        mode,
        subject: assessment.subject,
        gradeLevel: assessment.gradeLevel,
        assessmentType: assessment.assessmentType,
        topic: topic || assessment.topic || assessment.title,
        sourceMaterial,
        questionType: questionType === 'performance_task' ? 'short_answer' : questionType,
        count,
        promptText: promptInput,
        existingQuestions: assessment.questions.map((q) => ({
          id: q.id,
          prompt: q.prompt,
          topicTag: q.topicTag,
        })),
      };

      const res = await api.aiAssist<Record<string, unknown>>(teacherId, payload);

      if (mode === 'generate_questions') {
        const list = (res.questions as Array<Record<string, unknown>>) || [];
        setStagedQuestions(
          list.map((q) => ({
            type: (q.type as QuestionType) || questionType,
            prompt: String(q.prompt || ''),
            options: Array.isArray(q.options) ? q.options.map(String) : [],
            correctAnswer: String(q.correctAnswer || ''),
            points: Number(q.points) || 1,
            topicTag: String(q.topicTag || topic || 'Draft'),
            selected: true,
          }))
        );
      } else if (mode === 'suggest_options') {
        setStagedOptions({
          options: Array.isArray(res.options) ? res.options.map(String) : [],
          correctAnswer: String(res.correctAnswer || ''),
          rationale: res.rationale ? String(res.rationale) : undefined,
        });
      } else if (mode === 'draft_instructions') {
        setStagedInstructions({
          assessmentInstructions: String(res.assessmentInstructions || ''),
          sectionInstructions: String(res.sectionInstructions || ''),
        });
      } else if (mode === 'suggest_format') {
        setStagedFormat(res as unknown as typeof stagedFormat);
      } else if (mode === 'generate_rubric') {
        const criteria = ((res.criteria as Array<Record<string, unknown>>) || []).map(
          (c, idx) => ({
            id: `ai-rub-${Date.now()}-${idx}`,
            criterion: String(c.criterion || 'Criterion'),
            maxPoints: Number(c.maxPoints) || 10,
            levels: Array.isArray(c.levels)
              ? c.levels.map((l: Record<string, unknown>) => ({
                  label: String(l.label || ''),
                  points: Number(l.points) || 0,
                  descriptor: String(l.descriptor || ''),
                }))
              : [],
          })
        );
        setStagedRubric(criteria);
      } else if (mode === 'organize_by_topic') {
        const assignments =
          (res.assignments as {
            questionId: string;
            topicTag: string;
            suggestedSection: string;
          }[]) || [];
        setStagedTags(assignments);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete AI draft request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">AI Assessment Drafting</h2>
            <p className="text-xs text-slate-500">
              All generated drafts remain editable for teacher review before insertion.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI assistant"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(
            [
              ['generate_questions', 'Draft Questions'],
              ['suggest_options', 'Suggest Options'],
              ['draft_instructions', 'Draft Instructions'],
              ['suggest_format', 'Suggest Format'],
              ['generate_rubric', 'Draft Rubric'],
              ['organize_by_topic', 'Tag by Topic'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key);
                setError(null);
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-medium text-left transition-colors ${
                mode === key
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(mode === 'generate_questions' ||
          mode === 'draft_instructions' ||
          mode === 'suggest_format') && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Topic / Lesson Focus</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Cellular Respiration & ATP Production"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {mode === 'generate_questions' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Question Type</label>
                    <select
                      value={questionType}
                      onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="multiple_choice">Multiple Choice</option>
                      <option value="true_false">True or False</option>
                      <option value="identification">Identification</option>
                      <option value="short_answer">Short Answer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Draft Count</label>
                    <select
                      value={count}
                      onChange={(e) => setCount(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} items
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Reference Learning Material (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={sourceMaterial}
                    onChange={(e) => setSourceMaterial(e.target.value)}
                    placeholder="Paste lesson notes, key terms, or learning competencies..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>
        )}

        {(mode === 'suggest_options' || mode === 'generate_rubric') && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label className="block text-xs font-medium text-slate-700">
              {mode === 'suggest_options'
                ? 'Question Prompt (to generate 4 MCQ options)'
                : 'Performance Task Prompt'}
            </label>
            <textarea
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={
                mode === 'suggest_options'
                  ? 'Enter your question stem...'
                  : 'Describe the student task or output to grade...'
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        )}

        {mode === 'organize_by_topic' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            Analyzes the <span className="font-mono font-medium">{assessment.questions.length}</span>{' '}
            questions currently in this assessment and proposes curriculum topic tags for review.
          </div>
        )}

        <button
          type="button"
          onClick={runAssist}
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating Editable Draft...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate Draft
            </>
          )}
        </button>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Review Area: Draft Questions */}
        {mode === 'generate_questions' && stagedQuestions.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Review Draft Questions ({stagedQuestions.filter((q) => q.selected).length} selected)
              </h3>
              <button
                type="button"
                onClick={() => {
                  const chosen = stagedQuestions
                    .filter((q) => q.selected)
                    .map((q) => ({
                      sectionId: targetSectionId,
                      type: q.type,
                      prompt: q.prompt,
                      options: q.options,
                      correctAnswer: q.correctAnswer,
                      points: q.points,
                      topicTag: q.topicTag,
                    }));
                  if (chosen.length > 0) {
                    onInsertQuestions(chosen);
                    setStagedQuestions([]);
                    onClose();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Check className="h-3.5 w-3.5" />
                Insert Selected
              </button>
            </div>
            {stagedQuestions.map((dq, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={dq.selected}
                      onChange={(e) => {
                        const next = [...stagedQuestions];
                        next[idx].selected = e.target.checked;
                        setStagedQuestions(next);
                      }}
                    />
                    Draft {idx + 1} · {dq.topicTag}
                  </label>
                  <span className="font-mono text-xs text-slate-500">{dq.points} pts</span>
                </div>
                <textarea
                  rows={2}
                  value={dq.prompt}
                  onChange={(e) => {
                    const next = [...stagedQuestions];
                    next[idx].prompt = e.target.value;
                    setStagedQuestions(next);
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900"
                />
                {dq.options.length > 0 && (
                  <div className="space-y-1 pl-2 text-xs text-slate-700">
                    {dq.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <span className="font-mono text-slate-400">
                          {String.fromCharCode(65 + oi)}.
                        </span>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const next = [...stagedQuestions];
                            next[idx].options[oi] = e.target.value;
                            setStagedQuestions(next);
                          }}
                          className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium text-slate-600">Answer Key:</span>
                  <input
                    type="text"
                    value={dq.correctAnswer}
                    onChange={(e) => {
                      const next = [...stagedQuestions];
                      next[idx].correctAnswer = e.target.value;
                      setStagedQuestions(next);
                    }}
                    className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs text-emerald-700"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Review Area: Suggest Options */}
        {mode === 'suggest_options' && stagedOptions && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-slate-900">Suggested Multiple-Choice Options</h3>
            {stagedOptions.options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <span className="font-mono text-xs text-slate-500">
                  {String.fromCharCode(65 + i)}.
                </span>
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => {
                    const next = [...stagedOptions.options];
                    next[i] = e.target.value;
                    setStagedOptions({ ...stagedOptions, options: next });
                  }}
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            ))}
            <p className="text-xs text-emerald-700">
              Recommended Answer: <strong>{stagedOptions.correctAnswer}</strong>
            </p>
            <button
              type="button"
              onClick={() => {
                onInsertQuestions([
                  {
                    sectionId: targetSectionId,
                    type: 'multiple_choice',
                    prompt: promptInput || 'Draft question',
                    options: stagedOptions.options,
                    correctAnswer: stagedOptions.correctAnswer,
                    points: 1,
                    topicTag: assessment.topic || 'Draft',
                  },
                ]);
                setStagedOptions(null);
                onClose();
              }}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Insert as New Multiple-Choice Item
            </button>
          </div>
        )}

        {/* Review Area: Draft Instructions */}
        {mode === 'draft_instructions' && stagedInstructions && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-slate-900">Drafted Instructions</h3>
            <textarea
              rows={3}
              value={stagedInstructions.assessmentInstructions}
              onChange={(e) =>
                setStagedInstructions({
                  ...stagedInstructions,
                  assessmentInstructions: e.target.value,
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                onApplyInstructions(stagedInstructions.assessmentInstructions);
                setStagedInstructions(null);
                onClose();
              }}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Apply to Assessment Instructions
            </button>
          </div>
        )}

        {/* Review Area: Format Suggestion */}
        {mode === 'suggest_format' && stagedFormat && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Recommended Format: {stagedFormat.recommendedType}
            </h3>
            <p className="text-xs text-slate-600">
              Estimated classroom time: {stagedFormat.estimatedMinutes} minutes · {stagedFormat.rationale}
            </p>
            <div className="space-y-2">
              {stagedFormat.sections?.map((sec, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">
                    {sec.title} ({sec.suggestedItemCount} items · {sec.questionMix})
                  </p>
                  <p className="mt-0.5 text-slate-600">{sec.instructions}</p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                if (stagedFormat.sections?.length) {
                  onApplyFormatSections(
                    stagedFormat.sections.map((s) => ({
                      title: s.title,
                      instructions: s.instructions,
                    }))
                  );
                  setStagedFormat(null);
                  onClose();
                }
              }}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Add Suggested Sections to Assessment
            </button>
          </div>
        )}

        {/* Review Area: Rubric */}
        {mode === 'generate_rubric' && stagedRubric.length > 0 && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-slate-900">Draft Analytic Rubric</h3>
            {stagedRubric.map((crit, ci) => (
              <div key={crit.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span>
                    {ci + 1}. {crit.criterion}
                  </span>
                  <span className="font-mono">{crit.maxPoints} pts</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {crit.levels.map((lvl, li) => (
                    <div key={li} className="rounded bg-slate-50 p-2">
                      <p className="font-medium text-slate-700">
                        {lvl.label} ({lvl.points} pts)
                      </p>
                      <p className="mt-0.5 text-slate-600">{lvl.descriptor}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                onInsertRubricTask(
                  promptInput || `Performance Task: ${assessment.topic || assessment.title}`,
                  stagedRubric
                );
                setStagedRubric([]);
                onClose();
              }}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Insert Performance Task + Rubric
            </button>
          </div>
        )}

        {/* Review Area: Topic Tags */}
        {mode === 'organize_by_topic' && stagedTags.length > 0 && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-slate-900">Suggested Topic Tags</h3>
            <div className="space-y-2">
              {stagedTags.map((t, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-mono text-slate-500">{t.questionId}</span>
                  <span className="font-medium text-slate-800">{t.topicTag}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onApplyTopicTags(stagedTags.map((t) => ({ questionId: t.questionId, topicTag: t.topicTag })));
                setStagedTags([]);
                onClose();
              }}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Apply Topic Tags to Questions
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
