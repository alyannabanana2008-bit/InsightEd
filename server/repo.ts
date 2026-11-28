// Converts between database rows (snake_case) and the app's types (camelCase).
import { randomUUID } from 'node:crypto';
import { db, HttpError } from './supabase.js';
import type {
  Assessment, AssessmentSection, AssessmentTemplate, BankQuestion,
  ExportRecord, QuestionItem, Teacher,
} from '../src/types/assessment.js';

type Db = ReturnType<typeof db>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Value for a PostgREST filter. Rejects anything that is not a UUID. */
export function id(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw new HttpError(404, 'Not found.');
  return value;
}

export const toTeacher = (r: any): Teacher => ({
  id: r.id, name: r.name, email: r.email, department: r.department,
  schoolName: r.school_name, initials: r.initials,
});

const byPosition = (a: any, b: any) => a.position - b.position;
const byCreated = (a: any, b: any) => a.created_at.localeCompare(b.created_at);

export const toAssessment = (r: any): Assessment => ({
  id: r.id, title: r.title, subject: r.subject, gradeLevel: r.grade_level, section: r.section,
  schoolYear: r.school_year, term: r.term, assessmentType: r.assessment_type, topic: r.topic,
  instructions: r.instructions, createdAt: r.created_at, updatedAt: r.updated_at,
  assessmentDate: r.assessment_date || '', archived: r.archived, ownerId: r.owner_id,
  documentSettings: r.document_settings, presentationSettings: r.presentation_settings,
  sections: [...r.assessment_sections].sort(byPosition).map((s: any) => ({
    id: s.id, title: s.title, instructions: s.instructions, order: s.position,
  })),
  questions: [...r.questions].sort(byPosition).map((q: any) => ({
    id: q.id, sectionId: q.section_id, type: q.type, prompt: q.prompt, options: q.options,
    correctAnswer: q.correct_answer, points: Number(q.points), imageUrl: q.image_url ?? undefined,
    rubricCriteria: q.rubric_criteria ?? undefined, topicTag: q.topic_tag ?? undefined, order: q.position,
  })),
  collaborators: r.collaborators.map((c: any) => ({
    teacherId: c.teacher_id, role: c.role, addedAt: c.added_at,
  })),
  comments: [...r.comments].sort(byCreated).reverse().map((c: any) => ({
    id: c.id, authorId: c.author_id, questionId: c.question_id ?? undefined,
    body: c.body, createdAt: c.created_at, resolved: c.resolved,
  })),
  revisions: [...r.revisions].sort(byCreated).map((v: any) => ({
    id: v.id, version: v.version, authorId: v.author_id, summary: v.summary,
    createdAt: v.created_at, snapshot: v.snapshot,
  })),
});

export const FULL = 'select=*,assessment_sections(*),questions(*),collaborators(*),comments(*),revisions(*)';

export async function getAssessment(d: Db, assessmentId: string): Promise<Assessment> {
  const [row] = await d.select('assessments', `${FULL}&id=eq.${id(assessmentId)}`);
  if (!row) throw new HttpError(404, 'Assessment not found.');
  return toAssessment(row);
}

/** Gives non-UUID ids (e.g. "q-123" made in the browser) real UUIDs. */
export function normalizeContent(sections: AssessmentSection[], questions: QuestionItem[]) {
  const sectionIds = new Map<string, string>();
  const nextSections = sections.map((s) => {
    const nextId = UUID.test(s.id) ? s.id : randomUUID();
    sectionIds.set(s.id, nextId);
    return { ...s, id: nextId };
  });
  if (nextSections.length === 0 && questions.length > 0) {
    nextSections.push({ id: randomUUID(), title: 'Part I — Questions', instructions: '', order: 0 });
  }
  const nextQuestions = questions.map((q) => ({
    ...q,
    id: UUID.test(q.id) ? q.id : randomUUID(),
    sectionId: sectionIds.get(q.sectionId) || nextSections[0].id,
  }));
  return { sections: nextSections, questions: nextQuestions };
}

/** Fresh ids for every section and question (copies and templates). */
export function copyContent(sections: AssessmentSection[], questions: QuestionItem[]) {
  const sectionIds = new Map(sections.map((s) => [s.id, randomUUID()]));
  return {
    sections: sections.map((s) => ({ ...s, id: sectionIds.get(s.id)! })),
    questions: questions.map((q) => ({
      ...q, id: randomUUID(), sectionId: sectionIds.get(q.sectionId) || [...sectionIds.values()][0],
    })),
  };
}

export async function saveContent(d: Db, assessmentId: string, sections: AssessmentSection[], questions: QuestionItem[]) {
  const content = normalizeContent(sections, questions);
  await d.rpc('save_assessment_content', {
    p_id: assessmentId,
    p_sections: content.sections.map((s) => ({
      id: s.id, title: s.title || '', instructions: s.instructions || '', position: s.order ?? 0,
    })),
    p_questions: content.questions.map((q) => ({
      id: q.id, section_id: q.sectionId, type: q.type, prompt: q.prompt || '', options: q.options || [],
      correct_answer: q.correctAnswer || '', points: q.points ?? 1, image_url: q.imageUrl ?? null,
      rubric_criteria: q.rubricCriteria ?? null, topic_tag: q.topicTag ?? null, position: q.order ?? 0,
    })),
  });
}

/** Maps only the fields that were actually sent. */
export function assessmentPatch(b: Partial<Assessment>) {
  const patch: Record<string, unknown> = {
    title: b.title, subject: b.subject, grade_level: b.gradeLevel, section: b.section,
    school_year: b.schoolYear, term: b.term, assessment_type: b.assessmentType, topic: b.topic,
    instructions: b.instructions,
    assessment_date: b.assessmentDate === undefined ? undefined : b.assessmentDate || null,
    archived: b.archived, document_settings: b.documentSettings,
    presentation_settings: b.presentationSettings,
  };
  return Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
}

export async function addRevision(d: Db, a: Assessment, authorId: string, summary: string) {
  await d.insert('revisions', {
    assessment_id: a.id, version: `v1.${a.revisions.length}`, author_id: authorId, summary,
    snapshot: { title: a.title, instructions: a.instructions, sections: a.sections, questions: a.questions },
  });
}

/** Creates the assessment, its content and first revision. */
export async function createAssessment(
  d: Db, userId: string, fields: Partial<Assessment>,
  sections: AssessmentSection[], questions: QuestionItem[], summary: string,
): Promise<Assessment> {
  const [row] = await d.insert('assessments', { ...assessmentPatch(fields), owner_id: userId });
  try {
    await saveContent(d, row.id, sections, questions);
    await addRevision(d, await getAssessment(d, row.id), userId, summary);
  } catch (error) {
    await d.remove('assessments', `id=eq.${row.id}`);
    throw error;
  }
  return getAssessment(d, row.id);
}

export const toTemplate = (r: any): AssessmentTemplate => ({
  id: r.id, name: r.name, description: r.description, category: r.category, isSystem: r.is_system,
  ownerId: r.owner_id, assessmentType: r.assessment_type, subject: r.subject,
  gradeLevel: r.grade_level, instructions: r.instructions, sections: r.sections,
  questions: r.questions, documentSettings: r.document_settings,
  presentationSettings: r.presentation_settings, createdAt: r.created_at,
});

export const toBankQuestion = (r: any): BankQuestion => ({
  id: r.id, subject: r.subject, topic: r.topic, gradeLevel: r.grade_level, type: r.type,
  prompt: r.prompt, options: r.options, correctAnswer: r.correct_answer, points: Number(r.points),
  imageUrl: r.image_url ?? undefined, rubricCriteria: r.rubric_criteria ?? undefined,
  authorId: r.author_id, createdAt: r.created_at,
});

export const toExport = (r: any): ExportRecord => ({
  id: r.id, assessmentId: r.assessment_id, assessmentTitle: r.assessment_title,
  format: r.format, exportedBy: r.exported_by, exportedAt: r.exported_at,
});
