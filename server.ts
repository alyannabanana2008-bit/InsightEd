import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  defaultDocumentSettings,
  defaultPresentationSettings,
  loadDatabase,
  saveDatabase,
} from './server/store.js';
import { runAiAssist } from './server/ai.js';
import type {
  Assessment,
  BankQuestion,
  CollaboratorRole,
  ExportRecord,
} from './src/types/assessment.js';

const PORT = Number(process.env.PORT) || 3000;

function getTeacherId(req: Request): string {
  const headerId = req.header('x-teacher-id');
  const queryId = typeof req.query.teacherId === 'string' ? req.query.teacherId : undefined;
  return headerId || queryId || 't1';
}

function getRoleForTeacher(assessment: Assessment, teacherId: string): CollaboratorRole | null {
  if (assessment.ownerId === teacherId) return 'owner';
  const match = assessment.collaborators.find((c) => c.teacherId === teacherId);
  return match ? match.role : null;
}

function canView(assessment: Assessment, teacherId: string): boolean {
  return getRoleForTeacher(assessment, teacherId) !== null;
}

function canEdit(assessment: Assessment, teacherId: string): boolean {
  const role = getRoleForTeacher(assessment, teacherId);
  return role === 'owner' || role === 'editor';
}

function isOwner(assessment: Assessment, teacherId: string): boolean {
  return assessment.ownerId === teacherId;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/bootstrap', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const visibleAssessments = db.assessments.filter((a) => canView(a, teacherId));
    res.json({
      teachers: db.teachers,
      assessments: visibleAssessments,
      templates: db.templates,
      questionBank: db.questionBank,
      exports: db.exports.slice(0, 20),
    });
  });

  app.post('/api/assessments', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const teacher = db.teachers.find((t) => t.id === teacherId) || db.teachers[0];
    const body = req.body as Partial<Assessment> & { templateId?: string };

    const now = new Date().toISOString();
    const id = `asmt-${Date.now()}`;

    let baseSections = body.sections;
    let baseQuestions = body.questions;
    let baseInstructions = body.instructions;
    let baseDocSettings = body.documentSettings;
    let basePresSettings = body.presentationSettings;
    let baseType = body.assessmentType || 'Short Quiz';

    if (body.templateId) {
      const tpl = db.templates.find((t) => t.id === body.templateId);
      if (tpl) {
        const secIdMap = new Map<string, string>();
        baseSections = tpl.sections.map((s, idx) => {
          const newSecId = `sec-${Date.now()}-${idx}`;
          secIdMap.set(s.id, newSecId);
          return { ...s, id: newSecId };
        });
        baseQuestions = tpl.questions.map((q, idx) => ({
          ...q,
          id: `q-${Date.now()}-${idx}`,
          sectionId: secIdMap.get(q.sectionId) || baseSections![0]?.id || 'sec-default',
        }));
        baseInstructions = body.instructions ?? tpl.instructions;
        baseDocSettings = tpl.documentSettings;
        basePresSettings = tpl.presentationSettings;
        baseType = body.assessmentType || tpl.assessmentType;
      }
    }

    const defaultSecId = `sec-${Date.now()}`;
    const sections =
      baseSections && baseSections.length > 0
        ? baseSections
        : [{ id: defaultSecId, title: 'Part I — Questions', instructions: '', order: 0 }];
    const questions = baseQuestions || [];

    const newAssessment: Assessment = {
      id,
      title: (body.title || 'Untitled Classroom Assessment').trim(),
      subject: (body.subject || teacher.department).trim(),
      gradeLevel: (body.gradeLevel || 'Grade 10').trim(),
      section: (body.section || 'Section A').trim(),
      schoolYear: (body.schoolYear || '2026–2027').trim(),
      term: (body.term || 'Quarter 2').trim(),
      assessmentType: baseType,
      topic: (body.topic || '').trim(),
      instructions: baseInstructions || 'Read each item carefully and provide your best response.',
      createdAt: now,
      updatedAt: now,
      assessmentDate: body.assessmentDate || '',
      archived: false,
      ownerId: teacher.id,
      collaborators: [{ teacherId: teacher.id, role: 'owner', addedAt: now }],
      comments: [],
      revisions: [
        {
          id: `rev-${Date.now()}`,
          version: 'v1.0',
          authorId: teacher.id,
          summary: body.templateId ? 'Created from template' : 'Initial assessment draft',
          createdAt: now,
          snapshot: {
            title: (body.title || 'Untitled Classroom Assessment').trim(),
            instructions:
              baseInstructions || 'Read each item carefully and provide your best response.',
            sections,
            questions,
          },
        },
      ],
      sections,
      questions,
      documentSettings: baseDocSettings || defaultDocumentSettings(teacher.schoolName),
      presentationSettings: basePresSettings || defaultPresentationSettings(),
    };

    db.assessments.unshift(newAssessment);
    saveDatabase(db);
    res.status(201).json(newAssessment);
  });

  app.put('/api/assessments/:id', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const idx = db.assessments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const existing = db.assessments[idx];
    if (!canEdit(existing, teacherId)) {
      res.status(403).json({ error: 'Viewer permission cannot modify this assessment.' });
      return;
    }

    const body = req.body as Partial<Assessment> & { revisionSummary?: string };
    const now = new Date().toISOString();

    const updated: Assessment = {
      ...existing,
      title: body.title ?? existing.title,
      subject: body.subject ?? existing.subject,
      gradeLevel: body.gradeLevel ?? existing.gradeLevel,
      section: body.section ?? existing.section,
      schoolYear: body.schoolYear ?? existing.schoolYear,
      term: body.term ?? existing.term,
      assessmentType: body.assessmentType ?? existing.assessmentType,
      topic: body.topic ?? existing.topic,
      instructions: body.instructions ?? existing.instructions,
      assessmentDate: body.assessmentDate ?? existing.assessmentDate,
      archived: body.archived ?? existing.archived,
      sections: body.sections ?? existing.sections,
      questions: body.questions ?? existing.questions,
      documentSettings: body.documentSettings ?? existing.documentSettings,
      presentationSettings: body.presentationSettings ?? existing.presentationSettings,
      updatedAt: now,
    };

    if (body.revisionSummary) {
      const nextVersion = `v1.${existing.revisions.length}`;
      updated.revisions = [
        ...existing.revisions,
        {
          id: `rev-${Date.now()}`,
          version: nextVersion,
          authorId: teacherId,
          summary: body.revisionSummary,
          createdAt: now,
          snapshot: {
            title: updated.title,
            instructions: updated.instructions,
            sections: updated.sections,
            questions: updated.questions,
          },
        },
      ];
    }

    db.assessments[idx] = updated;
    saveDatabase(db);
    res.json(updated);
  });

  app.post('/api/assessments/:id/duplicate', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const source = db.assessments.find((a) => a.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (!canView(source, teacherId)) {
      res.status(403).json({ error: 'You do not have access to duplicate this assessment.' });
      return;
    }

    const now = new Date().toISOString();
    const copy: Assessment = {
      ...JSON.parse(JSON.stringify(source)),
      id: `asmt-${Date.now()}`,
      title: `${source.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
      archived: false,
      ownerId: teacherId,
      collaborators: [{ teacherId, role: 'owner', addedAt: now }],
      comments: [],
      revisions: [
        {
          id: `rev-${Date.now()}`,
          version: 'v1.0',
          authorId: teacherId,
          summary: `Duplicated from "${source.title}"`,
          createdAt: now,
          snapshot: {
            title: `${source.title} (Copy)`,
            instructions: source.instructions,
            sections: source.sections,
            questions: source.questions,
          },
        },
      ],
    };

    db.assessments.unshift(copy);
    saveDatabase(db);
    res.status(201).json(copy);
  });

  app.post('/api/assessments/:id/archive', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const idx = db.assessments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (!canEdit(db.assessments[idx], teacherId)) {
      res.status(403).json({ error: 'Only owners or editors can archive this assessment.' });
      return;
    }
    db.assessments[idx].archived = !db.assessments[idx].archived;
    db.assessments[idx].updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(db.assessments[idx]);
  });

  app.delete('/api/assessments/:id', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const existing = db.assessments.find((a) => a.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (!isOwner(existing, teacherId)) {
      res.status(403).json({ error: 'Only the assessment owner can delete it.' });
      return;
    }
    db.assessments = db.assessments.filter((a) => a.id !== req.params.id);
    saveDatabase(db);
    res.json({ deleted: true, id: req.params.id });
  });

  app.post('/api/assessments/:id/collaborators', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const idx = db.assessments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (!isOwner(db.assessments[idx], teacherId)) {
      res.status(403).json({ error: 'Only the owner can manage collaborators.' });
      return;
    }

    const { targetTeacherId, role } = req.body as {
      targetTeacherId: string;
      role: CollaboratorRole;
    };
    if (!targetTeacherId || !['editor', 'viewer'].includes(role)) {
      res.status(400).json({ error: 'Valid teacher and role (editor or viewer) required.' });
      return;
    }

    const existingCollab = db.assessments[idx].collaborators.find(
      (c) => c.teacherId === targetTeacherId
    );
    if (existingCollab) {
      existingCollab.role = role;
    } else {
      db.assessments[idx].collaborators.push({
        teacherId: targetTeacherId,
        role,
        addedAt: new Date().toISOString(),
      });
    }
    db.assessments[idx].updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(db.assessments[idx]);
  });

  app.delete(
    '/api/assessments/:id/collaborators/:targetTeacherId',
    (req: Request, res: Response) => {
      const db = loadDatabase();
      const teacherId = getTeacherId(req);
      const idx = db.assessments.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Assessment not found.' });
        return;
      }
      if (!isOwner(db.assessments[idx], teacherId)) {
        res.status(403).json({ error: 'Only the owner can remove collaborators.' });
        return;
      }
      if (req.params.targetTeacherId === db.assessments[idx].ownerId) {
        res.status(400).json({ error: 'Cannot remove the owner from the assessment.' });
        return;
      }
      db.assessments[idx].collaborators = db.assessments[idx].collaborators.filter(
        (c) => c.teacherId !== req.params.targetTeacherId
      );
      saveDatabase(db);
      res.json(db.assessments[idx]);
    }
  );

  app.post('/api/assessments/:id/comments', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const idx = db.assessments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (!canView(db.assessments[idx], teacherId)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const { body, questionId } = req.body as { body: string; questionId?: string };
    if (!body || !body.trim()) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    db.assessments[idx].comments.unshift({
      id: `cmt-${Date.now()}`,
      authorId: teacherId,
      questionId,
      body: body.trim(),
      createdAt: new Date().toISOString(),
      resolved: false,
    });
    saveDatabase(db);
    res.json(db.assessments[idx]);
  });

  app.patch('/api/assessments/:id/comments/:commentId', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const idx = db.assessments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (!canView(db.assessments[idx], teacherId)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const comment = db.assessments[idx].comments.find((c) => c.id === req.params.commentId);
    if (!comment) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    comment.resolved = !comment.resolved;
    saveDatabase(db);
    res.json(db.assessments[idx]);
  });

  app.post('/api/assessments/:id/revisions/:revisionId/restore', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const idx = db.assessments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    if (!canEdit(db.assessments[idx], teacherId)) {
      res.status(403).json({ error: 'Only owners or editors can restore a version.' });
      return;
    }
    const rev = db.assessments[idx].revisions.find((r) => r.id === req.params.revisionId);
    if (!rev) {
      res.status(404).json({ error: 'Revision not found.' });
      return;
    }
    const now = new Date().toISOString();
    const current = db.assessments[idx];
    current.title = rev.snapshot.title;
    current.instructions = rev.snapshot.instructions;
    current.sections = JSON.parse(JSON.stringify(rev.snapshot.sections));
    current.questions = JSON.parse(JSON.stringify(rev.snapshot.questions));
    current.updatedAt = now;
    current.revisions.push({
      id: `rev-${Date.now()}`,
      version: `v1.${current.revisions.length}`,
      authorId: teacherId,
      summary: `Restored from ${rev.version}`,
      createdAt: now,
      snapshot: JSON.parse(JSON.stringify(rev.snapshot)),
    });
    saveDatabase(db);
    res.json(current);
  });

  app.post('/api/templates', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const body = req.body as Partial<Assessment['sections']> & {
      name: string;
      description: string;
      category: string;
      sourceAssessmentId?: string;
    };

    const source = body.sourceAssessmentId
      ? db.assessments.find((a) => a.id === body.sourceAssessmentId)
      : undefined;

    const newTpl = {
      id: `tpl-${Date.now()}`,
      name: body.name || (source ? `${source.title} Template` : 'Custom Template'),
      description:
        body.description ||
        (source
          ? `Reusable structure saved from ${source.subject} (${source.gradeLevel}).`
          : 'Teacher-created assessment template.'),
      category: body.category || 'Teacher Saved',
      isSystem: false,
      ownerId: teacherId,
      assessmentType: source?.assessmentType || 'Short Quiz',
      subject: source?.subject || 'General',
      gradeLevel: source?.gradeLevel || 'Grade 10',
      instructions: source?.instructions || 'Follow all instructions carefully.',
      sections: source
        ? JSON.parse(JSON.stringify(source.sections))
        : [{ id: 'tpl-s-1', title: 'Part I', instructions: '', order: 0 }],
      questions: source ? JSON.parse(JSON.stringify(source.questions)) : [],
      documentSettings: source
        ? JSON.parse(JSON.stringify(source.documentSettings))
        : defaultDocumentSettings(),
      presentationSettings: source
        ? JSON.parse(JSON.stringify(source.presentationSettings))
        : defaultPresentationSettings(),
      createdAt: new Date().toISOString(),
    };

    db.templates.unshift(newTpl);
    saveDatabase(db);
    res.status(201).json(newTpl);
  });

  app.post('/api/templates/:id/duplicate', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const tpl = db.templates.find((t) => t.id === req.params.id);
    if (!tpl) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    const copy = {
      ...JSON.parse(JSON.stringify(tpl)),
      id: `tpl-${Date.now()}`,
      name: `${tpl.name} (Custom Copy)`,
      isSystem: false,
      ownerId: teacherId,
      createdAt: new Date().toISOString(),
    };
    db.templates.unshift(copy);
    saveDatabase(db);
    res.status(201).json(copy);
  });

  app.delete('/api/templates/:id', (req: Request, res: Response) => {
    const db = loadDatabase();
    const tpl = db.templates.find((t) => t.id === req.params.id);
    if (!tpl) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    if (tpl.isSystem) {
      res.status(403).json({ error: 'System templates cannot be deleted.' });
      return;
    }
    db.templates = db.templates.filter((t) => t.id !== req.params.id);
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.post('/api/question-bank', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const body = req.body as Partial<BankQuestion>;
    if (!body.prompt || !body.prompt.trim()) {
      res.status(400).json({ error: 'Question prompt is required.' });
      return;
    }
    const item: BankQuestion = {
      id: `bq-${Date.now()}`,
      subject: body.subject || 'General',
      topic: body.topic || 'General Topic',
      gradeLevel: body.gradeLevel || 'Grade 10',
      type: body.type || 'multiple_choice',
      prompt: body.prompt.trim(),
      options: body.options || [],
      correctAnswer: body.correctAnswer || '',
      points: body.points ?? 1,
      imageUrl: body.imageUrl,
      rubricCriteria: body.rubricCriteria,
      authorId: teacherId,
      createdAt: new Date().toISOString(),
    };
    db.questionBank.unshift(item);
    saveDatabase(db);
    res.status(201).json(item);
  });

  app.delete('/api/question-bank/:id', (req: Request, res: Response) => {
    const db = loadDatabase();
    db.questionBank = db.questionBank.filter((q) => q.id !== req.params.id);
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.post('/api/exports', (req: Request, res: Response) => {
    const db = loadDatabase();
    const teacherId = getTeacherId(req);
    const { assessmentId, assessmentTitle, format } = req.body as {
      assessmentId: string;
      assessmentTitle: string;
      format: 'pptx' | 'pdf' | 'docx';
    };
    const record: ExportRecord = {
      id: `exp-${Date.now()}`,
      assessmentId,
      assessmentTitle,
      format,
      exportedBy: teacherId,
      exportedAt: new Date().toISOString(),
    };
    db.exports.unshift(record);
    db.exports = db.exports.slice(0, 50);
    saveDatabase(db);
    res.status(201).json(record);
  });

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    try {
      const result = await runAiAssist(req.body);
      res.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'AI drafting request failed.';
      res.status(500).json({ error: message });
    }
  });

  // Serve src/assets statically in dev and production so image URLs always resolve
  app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src/assets')));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`InsightED server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start InsightED server:', err);
  process.exit(1);
});
