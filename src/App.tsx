import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  Menu,
  Plus,
  Presentation,
  Users,
  X,
} from 'lucide-react';
import { AssessmentBuilder } from './components/AssessmentBuilder';
import { CollaborationPanel } from './components/CollaborationPanel';
import { DashboardView } from './components/DashboardView';
import { DocumentFormatter } from './components/DocumentFormatter';
import { QuestionBankView, TemplatesView } from './components/LibraryViews';
import { ConfirmModal, NewAssessmentModal } from './components/Modals';
import { OnboardingTutorial, type TutorialMode } from './components/OnboardingTutorial';
import { PowerPointStudio } from './components/PowerPointStudio';
import {
  FEATURE_TUTORIAL_STORAGE_KEY,
  type FeatureTutorialId,
} from './config/tutorialSteps';
import { api } from './services/api';
import type {
  Assessment,
  AssessmentTemplate,
  BankQuestion,
  CollaboratorRole,
  DocumentSettings,
  ExportRecord,
  PresentationSettings,
  QuestionItem,
  Teacher,
} from './types/assessment';

type MainSection = 'dashboard' | 'assessment' | 'templates' | 'bank';
type AssessmentTab = 'builder' | 'pptx' | 'formatter' | 'collab';

export default function App() {
  const [teacherId, setTeacherId] = useState<string>('t1');
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [templates, setTemplates] = useState<AssessmentTemplate[]>([]);
  const [questionBank, setQuestionBank] = useState<BankQuestion[]>([]);
  const [exportsList, setExportsList] = useState<ExportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [mainSection, setMainSection] = useState<MainSection>('dashboard');
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(null);
  const [assessmentTab, setAssessmentTab] = useState<AssessmentTab>('builder');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [tutorialMode, setTutorialMode] = useState<TutorialMode>('closed');
  const [completedTutorials, setCompletedTutorials] = useState<
    Partial<Record<FeatureTutorialId, 'completed' | 'skipped'>>
  >(() => {
    try {
      const raw = window.localStorage.getItem(FEATURE_TUTORIAL_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Partial<Record<FeatureTutorialId, 'completed' | 'skipped'>>) : {};
    } catch {
      return {};
    }
  });
  const forcedTutorialRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const loadWorkspace = useCallback(async (tid: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.bootstrap(tid);
      setTeachers(data.teachers);
      setAssessments(data.assessments);
      setTemplates(data.templates);
      setQuestionBank(data.questionBank);
      setExportsList(data.exports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace(teacherId);
  }, [teacherId, loadWorkspace]);

  const activeFeatureId: FeatureTutorialId = useMemo(() => {
    if (newModalOpen) return 'new_assessment';
    if (mainSection === 'assessment') return assessmentTab;
    return mainSection;
  }, [newModalOpen, mainSection, assessmentTab]);

  const prevFeatureRef = useRef<FeatureTutorialId | null>(null);

  // Trigger per-feature tutorial automatically ONLY the first time the user accesses that feature
  useEffect(() => {
    if (loading || teachers.length === 0) return;
    if (prevFeatureRef.current === activeFeatureId) return;
    prevFeatureRef.current = activeFeatureId;

    if (forcedTutorialRef.current) {
      forcedTutorialRef.current = false;
      return;
    }

    if (!completedTutorials[activeFeatureId]) {
      setTutorialMode('feature_intro');
    } else {
      setTutorialMode((prev) => (prev === 'help_menu' ? prev : 'closed'));
    }
  }, [loading, teachers.length, activeFeatureId, completedTutorials]);

  const handleTutorialCompleteOrSkip = useCallback(
    (featureId: FeatureTutorialId, status: 'completed' | 'skipped') => {
      setCompletedTutorials((prev) => {
        const next = { ...prev, [featureId]: status };
        try {
          window.localStorage.setItem(FEATURE_TUTORIAL_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage restrictions
        }
        return next;
      });
      setTutorialMode('closed');
      setMobileNavOpen(false);
      if (status === 'completed') {
        showToast('Guide saved — replay anytime from "How to Use".');
      }
    },
    [showToast]
  );

  const handleLaunchFeatureTutorial = useCallback(
    (
      targetFeatureId: FeatureTutorialId,
      startMode: 'feature_intro' | 'feature_tour'
    ) => {
      if (targetFeatureId !== activeFeatureId) {
        forcedTutorialRef.current = true;
      }
      setMobileNavOpen(false);

      if (targetFeatureId === 'new_assessment') {
        setNewModalOpen(true);
      } else {
        setNewModalOpen(false);
        if (
          targetFeatureId === 'dashboard' ||
          targetFeatureId === 'templates' ||
          targetFeatureId === 'bank'
        ) {
          setMainSection(targetFeatureId);
        } else {
          const targetId =
            activeAssessmentId ||
            assessments.find((a) => !a.archived)?.id ||
            assessments[0]?.id ||
            null;
          if (targetId) {
            setActiveAssessmentId(targetId);
            setMainSection('assessment');
            setAssessmentTab(targetFeatureId);
          }
        }
      }

      setTutorialMode(startMode);
    },
    [activeFeatureId, activeAssessmentId, assessments]
  );

  const activeTeacher = useMemo(
    () => teachers.find((t) => t.id === teacherId) || teachers[0],
    [teachers, teacherId]
  );

  const activeAssessment = useMemo(
    () => assessments.find((a) => a.id === activeAssessmentId) || null,
    [assessments, activeAssessmentId]
  );

  const activeRole: CollaboratorRole = useMemo(() => {
    if (!activeAssessment || !activeTeacher) return 'viewer';
    if (activeAssessment.ownerId === activeTeacher.id) return 'owner';
    return (
      activeAssessment.collaborators.find((c) => c.teacherId === activeTeacher.id)?.role ||
      'viewer'
    );
  }, [activeAssessment, activeTeacher]);

  const replaceAssessmentInState = (updated: Assessment) => {
    setAssessments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleOpenAssessment = (id: string, tab: AssessmentTab) => {
    setActiveAssessmentId(id);
    setAssessmentTab(tab);
    setMainSection('assessment');
    setMobileNavOpen(false);
  };

  const handleSwitchTeacher = (nextId: string) => {
    setTeacherId(nextId);
    setMainSection('dashboard');
    setActiveAssessmentId(null);
    setMobileNavOpen(false);
  };

  const handleCreateAssessment = async (payload: Parameters<typeof api.createAssessment>[1]) => {
    const created = await api.createAssessment(teacherId, payload);
    setAssessments((prev) => [created, ...prev]);
    setActiveAssessmentId(created.id);
    setAssessmentTab('builder');
    setMainSection('assessment');
    showToast(`Created "${created.title}"`);
  };

  const handleDuplicateAssessment = async (id: string) => {
    try {
      const copy = await api.duplicateAssessment(teacherId, id);
      setAssessments((prev) => [copy, ...prev]);
      showToast(`Duplicated as "${copy.title}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Duplicate failed.');
    }
  };

  const handleToggleArchive = async (id: string) => {
    try {
      const updated = await api.toggleArchiveAssessment(teacherId, id);
      replaceAssessmentInState(updated);
      showToast(updated.archived ? 'Assessment archived' : 'Assessment restored');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Archive action failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await api.deleteAssessment(teacherId, deleteTargetId);
      setAssessments((prev) => prev.filter((a) => a.id !== deleteTargetId));
      if (activeAssessmentId === deleteTargetId) {
        setActiveAssessmentId(null);
        setMainSection('dashboard');
      }
      showToast('Assessment deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleteTargetId(null);
    }
  };

  const handleSaveAssessment = async (updated: Assessment, revisionSummary?: string) => {
    const saved = await api.updateAssessment(teacherId, updated.id, {
      ...updated,
      revisionSummary,
    });
    replaceAssessmentInState(saved);
  };

  const handleSaveDocSettings = async (settings: DocumentSettings) => {
    if (!activeAssessment) return;
    const saved = await api.updateAssessment(teacherId, activeAssessment.id, {
      documentSettings: settings,
    });
    replaceAssessmentInState(saved);
  };

  const handleSavePresSettings = async (settings: PresentationSettings) => {
    if (!activeAssessment) return;
    const saved = await api.updateAssessment(teacherId, activeAssessment.id, {
      presentationSettings: settings,
    });
    replaceAssessmentInState(saved);
  };

  const handleRecordExport = async (format: 'pptx' | 'pdf' | 'docx') => {
    if (!activeAssessment) return;
    const rec = await api.recordExport(teacherId, {
      assessmentId: activeAssessment.id,
      assessmentTitle: activeAssessment.title,
      format,
    });
    setExportsList((prev) => [rec, ...prev]);
  };

  const handleSaveAsTemplate = async (name: string, description: string, category: string) => {
    if (!activeAssessment) return;
    const tpl = await api.saveTemplate(teacherId, {
      name,
      description,
      category,
      sourceAssessmentId: activeAssessment.id,
    });
    setTemplates((prev) => [tpl, ...prev]);
    showToast(`Saved template "${tpl.name}"`);
  };

  const handleSaveQuestionToBank = async (q: QuestionItem) => {
    if (!activeAssessment) return;
    const item = await api.addToQuestionBank(teacherId, {
      subject: activeAssessment.subject,
      topic: q.topicTag || activeAssessment.topic || 'General',
      gradeLevel: activeAssessment.gradeLevel,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      correctAnswer: q.correctAnswer,
      points: q.points,
      imageUrl: q.imageUrl,
      rubricCriteria: q.rubricCriteria,
    });
    setQuestionBank((prev) => [item, ...prev]);
    showToast('Question added to reusable Question Bank');
  };

  const handleInsertBankQuestionIntoAssessment = async (
    targetId: string,
    bankItem: BankQuestion
  ) => {
    const target = assessments.find((a) => a.id === targetId);
    if (!target) return;
    const secId = target.sections[0]?.id || 'default';
    const nextQ: QuestionItem = {
      id: `q-${Date.now()}`,
      sectionId: secId,
      type: bankItem.type,
      prompt: bankItem.prompt,
      options: [...bankItem.options],
      correctAnswer: bankItem.correctAnswer,
      points: bankItem.points,
      imageUrl: bankItem.imageUrl,
      rubricCriteria: bankItem.rubricCriteria,
      topicTag: bankItem.topic,
      order: target.questions.length,
    };
    const saved = await api.updateAssessment(teacherId, target.id, {
      questions: [...target.questions, nextQ],
    });
    replaceAssessmentInState(saved);
    showToast(`Inserted question into "${target.title}"`);
  };

  const activeAssessmentsList = assessments.filter((a) => !a.archived);

  if (loading && !activeTeacher) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Loading InsightED Workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
        />
      )}

      {/* Persistent Left Workspace Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => {
              setMainSection('dashboard');
              setMobileNavOpen(false);
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
          >
            InsightED
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded p-1 text-slate-500 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto p-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setMainSection('dashboard');
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                mainSection === 'dashboard'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setMainSection('templates');
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                mainSection === 'templates'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FolderKanban className="h-4 w-4 shrink-0" />
              Template Library
            </button>
            <button
              type="button"
              onClick={() => {
                setMainSection('bank');
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                mainSection === 'bank'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              Question Bank
            </button>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between px-3">
              <span className="text-xs font-semibold text-slate-500">Active Assessments</span>
              <button
                type="button"
                onClick={() => setNewModalOpen(true)}
                title="Create new assessment"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2 space-y-1">
              {activeAssessmentsList.slice(0, 7).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleOpenAssessment(a.id, 'builder')}
                  className={`flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors ${
                    mainSection === 'assessment' && activeAssessmentId === a.id
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate text-xs font-medium">{a.title}</span>
                  <span className="truncate text-[11px] text-slate-400">
                    {a.subject} · {a.assessmentType}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </nav>

        {/* Multi-Teacher Account Switcher */}
        <div
          data-tour="teacher-switcher"
          className="border-t border-slate-200 bg-slate-50/70 p-4"
        >
          <label
            htmlFor="teacher-switcher"
            className="block text-[11px] font-semibold text-slate-500"
          >
            Active Teacher Account
          </label>
          <select
            id="teacher-switcher"
            value={teacherId}
            onChange={(e) => handleSwitchTeacher(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.department})
              </option>
            ))}
          </select>
          {activeTeacher && (
            <p className="mt-1.5 truncate text-[11px] text-slate-500">{activeTeacher.email}</p>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm text-slate-500">
              <button
                type="button"
                onClick={() => setMainSection('dashboard')}
                className="hover:text-slate-900 whitespace-nowrap"
              >
                Workspace
              </button>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-slate-900">
                {mainSection === 'dashboard' && 'Teacher Dashboard'}
                {mainSection === 'templates' && 'Template Library'}
                {mainSection === 'bank' && 'Question Bank'}
                {mainSection === 'assessment' && (activeAssessment?.title || 'Assessment')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              data-tour="new-assessment-btn"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New Assessment
            </button>
          </div>
        </header>

        {/* Sub-Navigation Bar for Active Assessment */}
        {mainSection === 'assessment' && activeAssessment && (
          <div className="no-print border-b border-slate-200 bg-white px-4 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    ['builder', 'Assessment Builder', FileText],
                    ['pptx', 'PowerPoint Studio', Presentation],
                    ['formatter', 'Document Formatter & Print', FileText],
                    ['collab', 'Collaboration & History', Users],
                  ] as const
                ).map(([tabKey, label, Icon]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setAssessmentTab(tabKey)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      assessmentTab === tabKey
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <p className="text-xs text-slate-500">
                {activeAssessment.subject} · {activeAssessment.gradeLevel} ·{' '}
                <span className="capitalize">Access: {activeRole}</span>
              </p>
            </div>
          </div>
        )}

        {/* Toast Notification (positioned cleanly above floating How-to-Use button) */}
        {toast && (
          <div className="no-print fixed bottom-20 right-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg sm:right-6">
            {toast}
          </div>
        )}

        {/* Active Viewport */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 pb-24 sm:p-8 sm:pb-24">
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {mainSection === 'dashboard' && activeTeacher && (
            <DashboardView
              activeTeacher={activeTeacher}
              teachers={teachers}
              assessments={assessments}
              templates={templates}
              exportsList={exportsList}
              onOpenNewModal={() => setNewModalOpen(true)}
              onOpenAssessment={handleOpenAssessment}
              onDuplicateAssessment={handleDuplicateAssessment}
              onToggleArchive={handleToggleArchive}
              onDeleteAssessment={(id) => setDeleteTargetId(id)}
              onNavigateSection={(sec) => setMainSection(sec)}
            />
          )}

          {mainSection === 'templates' && (
            <TemplatesView
              templates={templates}
              teachers={teachers}
              onUseTemplate={async (tpl) => {
                await handleCreateAssessment({
                  title: `${tpl.name}`,
                  subject: activeTeacher?.department || tpl.subject,
                  gradeLevel: tpl.gradeLevel,
                  assessmentType: tpl.assessmentType,
                  templateId: tpl.id,
                });
              }}
              onDuplicateTemplate={async (id) => {
                const copy = await api.duplicateTemplate(teacherId, id);
                setTemplates((prev) => [copy, ...prev]);
                showToast(`Duplicated "${copy.name}"`);
              }}
              onDeleteTemplate={async (id) => {
                await api.deleteTemplate(teacherId, id);
                setTemplates((prev) => prev.filter((t) => t.id !== id));
                showToast('Custom template deleted');
              }}
            />
          )}

          {mainSection === 'bank' && (
            <QuestionBankView
              questionBank={questionBank}
              assessments={assessments}
              activeTeacherId={teacherId}
              onAddBankQuestion={async (payload) => {
                const item = await api.addToQuestionBank(teacherId, payload);
                setQuestionBank((prev) => [item, ...prev]);
                showToast('Added question to bank');
              }}
              onDeleteBankQuestion={async (id) => {
                await api.deleteFromQuestionBank(teacherId, id);
                setQuestionBank((prev) => prev.filter((q) => q.id !== id));
                showToast('Removed question from bank');
              }}
              onInsertIntoAssessment={handleInsertBankQuestionIntoAssessment}
            />
          )}

          {mainSection === 'assessment' && activeAssessment && activeTeacher && (
            <>
              {assessmentTab === 'builder' && (
                <AssessmentBuilder
                  teacherId={teacherId}
                  assessment={activeAssessment}
                  role={activeRole}
                  questionBank={questionBank}
                  onSaveAssessment={handleSaveAssessment}
                  onSaveAsTemplate={handleSaveAsTemplate}
                  onSaveQuestionToBank={handleSaveQuestionToBank}
                />
              )}
              {assessmentTab === 'pptx' && (
                <PowerPointStudio
                  assessment={activeAssessment}
                  teacherName={activeTeacher.name}
                  role={activeRole}
                  onSaveSettings={handleSavePresSettings}
                  onRecordExport={handleRecordExport}
                />
              )}
              {assessmentTab === 'formatter' && (
                <DocumentFormatter
                  assessment={activeAssessment}
                  teacherName={activeTeacher.name}
                  role={activeRole}
                  onSaveDocSettings={handleSaveDocSettings}
                  onRecordExport={handleRecordExport}
                />
              )}
              {assessmentTab === 'collab' && (
                <CollaborationPanel
                  activeTeacher={activeTeacher}
                  teachers={teachers}
                  assessment={activeAssessment}
                  myRole={activeRole}
                  onUpsertCollaborator={async (targetId, r) => {
                    const updated = await api.upsertCollaborator(
                      teacherId,
                      activeAssessment.id,
                      targetId,
                      r
                    );
                    replaceAssessmentInState(updated);
                    showToast('Updated collaborator access');
                  }}
                  onRemoveCollaborator={async (targetId) => {
                    const updated = await api.removeCollaborator(
                      teacherId,
                      activeAssessment.id,
                      targetId
                    );
                    replaceAssessmentInState(updated);
                    showToast('Collaborator removed');
                  }}
                  onAddComment={async (body, questionId) => {
                    const updated = await api.addComment(
                      teacherId,
                      activeAssessment.id,
                      body,
                      questionId
                    );
                    replaceAssessmentInState(updated);
                  }}
                  onToggleCommentResolved={async (commentId) => {
                    const updated = await api.toggleCommentResolved(
                      teacherId,
                      activeAssessment.id,
                      commentId
                    );
                    replaceAssessmentInState(updated);
                  }}
                  onRestoreRevision={async (revisionId) => {
                    const updated = await api.restoreRevision(
                      teacherId,
                      activeAssessment.id,
                      revisionId
                    );
                    replaceAssessmentInState(updated);
                    showToast('Restored assessment version');
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      <NewAssessmentModal
        open={newModalOpen}
        templates={templates}
        defaultSubject={activeTeacher?.department || 'Biology'}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateAssessment}
      />

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        title="Delete Assessment"
        description="Are you sure you want to permanently delete this assessment? Collaborators will also lose access, and this action cannot be undone."
        confirmLabel="Delete Assessment"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />

      <OnboardingTutorial
        activeFeatureId={activeFeatureId}
        mode={tutorialMode}
        completedMap={completedTutorials}
        onSetMode={setTutorialMode}
        onCompleteOrSkip={handleTutorialCompleteOrSkip}
        onEnsureSidebarForMobile={setMobileNavOpen}
        onLaunchFeatureTutorial={handleLaunchFeatureTutorial}
      />
    </div>
  );
}
