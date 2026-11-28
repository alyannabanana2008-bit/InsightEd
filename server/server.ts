import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { defaultDocumentSettings, defaultPresentationSettings } from './server/defaults.js';
import { auth, db, HttpError } from './server/supabase.js';
import * as repo from './server/repo.js';
import { runAiAssist } from './server/ai.js';

const PORT = Number(process.env.PORT) || 3000;

type Ctx = { userId: string; d: ReturnType<typeof db> };

/** Runs a handler and turns errors into JSON responses. */
const wrap =
  (handler: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };

/** Like wrap, for the signed-in teacher set by requireUser. */
const route = (handler: (ctx: Ctx, req: Request, res: Response) => Promise<unknown>) =>
  wrap((req, res) => handler(res.locals.ctx as Ctx, req, res));

const requireUser = (req: Request, res: Response, next: NextFunction) => {
  (async () => {
  const token = req.header('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, 'Please sign in.');
  const user = await auth.user(token).catch((e) => {
    throw e.status >= 500 ? e : new HttpError(401, 'Your session expired. Please sign in again.');
  });
  res.locals.ctx = { userId: user.id, d: db(token) } satisfies Ctx;
  })().then(() => next(), next);
};

const session = (s: any) => ({
  accessToken: s.access_token,
  refreshToken: s.refresh_token,
  userId: s.user.id,
});

/** RLS silently skips rows you may not change, so an empty result means "not allowed". */
function allowed<T>(rows: T[], message: string): T {
  if (!rows[0]) throw new HttpError(403, message);
  return rows[0];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/auth/login', wrap(async (req, res) => {
    const { email, password } = req.body ?? {};
    res.json(session(await auth.token('password', { email, password })));
  }));

  app.post('/api/auth/refresh', wrap(async (req, res) => {
    res.json(session(await auth.token('refresh_token', { refresh_token: req.body?.refreshToken })));
  }));

  // Everything under /api below this line needs a valid login.
  app.use('/api', requireUser);

  app.get('/api/bootstrap', route(async ({ d }, _req, res) => {
    const [teachers, assessments, templates, bank, exports] = await Promise.all([
      d.select('profiles', 'select=*&order=name'),
      d.select('assessments', `${repo.FULL}&order=created_at.desc`),
      d.select('templates', 'select=*&order=created_at.desc'),
      d.select('question_bank', 'select=*&order=created_at.desc'),
      d.select('export_records', 'select=*&order=exported_at.desc&limit=20'),
    ]);
    res.json({
      teachers: teachers.map(repo.toTeacher),
      assessments: assessments.map(repo.toAssessment),
      templates: templates.map(repo.toTemplate),
      questionBank: bank.map(repo.toBankQuestion),
      exports: exports.map(repo.toExport),
    });
  }));

  app.post('/api/assessments', route(async ({ d, userId }, req, res) => {
    const body = req.body;
    const [me] = await d.select('profiles', `select=*&id=eq.${userId}`);
    const [tpl] = body.templateId
      ? await d.select('templates', `select=*&id=eq.${repo.id(body.templateId)}`)
      : [];
    const template = tpl ? repo.toTemplate(tpl) : undefined;

    const content = template
      ? repo.copyContent(template.sections, template.questions)
      : {
          sections: body.sections?.length
            ? body.sections
            : [{ id: 'new', title: 'Part I — Questions', instructions: '', order: 0 }],
          questions: body.questions || [],
        };

    const created = await repo.createAssessment(
      d,
      userId,
      {
        title: (body.title || 'Untitled Classroom Assessment').trim(),
        subject: (body.subject || me.department).trim(),
        gradeLevel: (body.gradeLevel || 'Grade 10').trim(),
        section: (body.section || 'Section A').trim(),
        schoolYear: (body.schoolYear || '2026–2027').trim(),
        term: (body.term || 'Quarter 2').trim(),
        assessmentType: body.assessmentType || template?.assessmentType || 'Short Quiz',
        topic: (body.topic || '').trim(),
        instructions:
          body.instructions ?? template?.instructions ?? 'Read each item carefully and provide your best response.',
        assessmentDate: body.assessmentDate || '',
        documentSettings: template?.documentSettings || body.documentSettings || defaultDocumentSettings(me.school_name),
        presentationSettings:
          template?.presentationSettings || body.presentationSettings || defaultPresentationSettings(),
      },
      content.sections,
      content.questions,
      template ? 'Created from template' : 'Initial assessment draft',
    );
    res.status(201).json(created);
  }));

  app.put('/api/assessments/:id', route(async ({ d, userId }, req, res) => {
    const existing = await repo.getAssessment(d, req.params.id as string);
    const body = req.body;
    const patch = repo.assessmentPatch(body);
    const denied = 'Viewer permission cannot modify this assessment.';
    // Always touch the row: it checks edit permission before anything else changes.
    allowed(
      await d.update('assessments', `id=eq.${existing.id}`, { updated_at: new Date().toISOString(), ...patch }),
      denied,
    );
    if (body.sections || body.questions) {
      await repo.saveContent(d, existing.id, body.sections ?? existing.sections, body.questions ?? existing.questions);
    }
    if (body.revisionSummary) {
      await repo.addRevision(d, await repo.getAssessment(d, existing.id), userId, body.revisionSummary);
    }
    res.json(await repo.getAssessment(d, existing.id));
  }));

  app.post('/api/assessments/:id/duplicate', route(async ({ d, userId }, req, res) => {
    const source = await repo.getAssessment(d, req.params.id as string);
    const content = repo.copyContent(source.sections, source.questions);
    const copy = await repo.createAssessment(
      d,
      userId,
      { ...source, title: `${source.title} (Copy)`, archived: false },
      content.sections,
      content.questions,
      `Duplicated from "${source.title}"`,
    );
    res.status(201).json(copy);
  }));

  app.post('/api/assessments/:id/archive', route(async ({ d }, req, res) => {
    const a = await repo.getAssessment(d, req.params.id as string);
    allowed(
      await d.update('assessments', `id=eq.${a.id}`, { archived: !a.archived }),
      'Only owners or editors can archive this assessment.',
    );
    res.json(await repo.getAssessment(d, a.id));
  }));

  app.delete('/api/assessments/:id', route(async ({ d }, req, res) => {
    const assessmentId = repo.id(req.params.id);
    allowed(await d.remove('assessments', `id=eq.${assessmentId}`), 'Only the assessment owner can delete it.');
    res.json({ deleted: true, id: assessmentId });
  }));

  app.post('/api/assessments/:id/collaborators', route(async ({ d, userId }, req, res) => {
    const a = await repo.getAssessment(d, req.params.id as string);
    if (a.ownerId !== userId) throw new HttpError(403, 'Only the owner can manage collaborators.');
    const { targetTeacherId, role } = req.body;
    if (!targetTeacherId || !['editor', 'viewer'].includes(role)) {
      throw new HttpError(400, 'Valid teacher and role (editor or viewer) required.');
    }
    const teacher = repo.id(targetTeacherId);
    if (a.collaborators.some((c) => c.teacherId === teacher)) {
      allowed(
        await d.update('collaborators', `assessment_id=eq.${a.id}&teacher_id=eq.${teacher}`, { role }),
        'That role cannot be changed.',
      );
    } else {
      await d.insert('collaborators', { assessment_id: a.id, teacher_id: teacher, role });
    }
    await d.update('assessments', `id=eq.${a.id}`, { updated_at: new Date().toISOString() });
    res.json(await repo.getAssessment(d, a.id));
  }));

  app.delete('/api/assessments/:id/collaborators/:targetTeacherId', route(async ({ d }, req, res) => {
    const assessmentId = repo.id(req.params.id);
    allowed(
      await d.remove(
        'collaborators',
        `assessment_id=eq.${assessmentId}&teacher_id=eq.${repo.id(req.params.targetTeacherId)}`,
      ),
      'Only the owner can remove collaborators, and the owner cannot be removed.',
    );
    res.json(await repo.getAssessment(d, assessmentId));
  }));

  app.post('/api/assessments/:id/comments', route(async ({ d, userId }, req, res) => {
    const assessmentId = repo.id(req.params.id);
    const { body, questionId } = req.body;
    if (!body?.trim()) throw new HttpError(400, 'Comment text is required.');
    await d.insert('comments', {
      assessment_id: assessmentId,
      author_id: userId,
      question_id: questionId ? repo.id(questionId) : null,
      body: body.trim(),
    });
    res.json(await repo.getAssessment(d, assessmentId));
  }));

  app.patch('/api/assessments/:id/comments/:commentId', route(async ({ d }, req, res) => {
    const a = await repo.getAssessment(d, req.params.id as string);
    const comment = a.comments.find((c) => c.id === req.params.commentId);
    if (!comment) throw new HttpError(404, 'Comment not found.');
    await d.update('comments', `id=eq.${repo.id(comment.id)}`, { resolved: !comment.resolved });
    res.json(await repo.getAssessment(d, a.id));
  }));

  app.post('/api/assessments/:id/revisions/:revisionId/restore', route(async ({ d, userId }, req, res) => {
    const a = await repo.getAssessment(d, req.params.id as string);
    const rev = a.revisions.find((r) => r.id === req.params.revisionId);
    if (!rev) throw new HttpError(404, 'Revision not found.');
    const { title, instructions, sections, questions } = rev.snapshot;
    allowed(
      await d.update('assessments', `id=eq.${a.id}`, { title, instructions }),
      'Only owners or editors can restore a version.',
    );
    await repo.saveContent(d, a.id, sections, questions);
    await repo.addRevision(d, await repo.getAssessment(d, a.id), userId, `Restored from ${rev.version}`);
    res.json(await repo.getAssessment(d, a.id));
  }));

  app.post('/api/templates', route(async ({ d, userId }, req, res) => {
    const body = req.body;
    const source = body.sourceAssessmentId ? await repo.getAssessment(d, body.sourceAssessmentId) : undefined;
    const [row] = await d.insert('templates', {
      owner_id: userId,
      name: body.name || (source ? `${source.title} Template` : 'Custom Template'),
      description:
        body.description ||
        (source
          ? `Reusable structure saved from ${source.subject} (${source.gradeLevel}).`
          : 'Teacher-created assessment template.'),
      category: body.category || 'Teacher Saved',
      assessment_type: source?.assessmentType || 'Short Quiz',
      subject: source?.subject || 'General',
      grade_level: source?.gradeLevel || 'Grade 10',
      instructions: source?.instructions || 'Follow all instructions carefully.',
      sections: source?.sections || [{ id: 'tpl-s-1', title: 'Part I', instructions: '', order: 0 }],
      questions: source?.questions || [],
      document_settings: source?.documentSettings || defaultDocumentSettings(),
      presentation_settings: source?.presentationSettings || defaultPresentationSettings(),
    });
    res.status(201).json(repo.toTemplate(row));
  }));

  app.post('/api/templates/:id/duplicate', route(async ({ d, userId }, req, res) => {
    const [tpl] = await d.select('templates', `select=*&id=eq.${repo.id(req.params.id)}`);
    if (!tpl) throw new HttpError(404, 'Template not found.');
    const { id: _id, created_at: _created, ...rest } = tpl;
    const [row] = await d.insert('templates', {
      ...rest, name: `${tpl.name} (Custom Copy)`, is_system: false, owner_id: userId,
    });
    res.status(201).json(repo.toTemplate(row));
  }));

  app.delete('/api/templates/:id', route(async ({ d }, req, res) => {
    allowed(
      await d.remove('templates', `id=eq.${repo.id(req.params.id)}`),
      'You can only delete your own templates.',
    );
    res.json({ deleted: true });
  }));

  app.post('/api/question-bank', route(async ({ d, userId }, req, res) => {
    const body = req.body;
    if (!body.prompt?.trim()) throw new HttpError(400, 'Question prompt is required.');
    const [row] = await d.insert('question_bank', {
      author_id: userId,
      subject: body.subject || 'General',
      topic: body.topic || 'General Topic',
      grade_level: body.gradeLevel || 'Grade 10',
      type: body.type || 'multiple_choice',
      prompt: body.prompt.trim(),
      options: body.options || [],
      correct_answer: body.correctAnswer || '',
      points: body.points ?? 1,
      image_url: body.imageUrl ?? null,
      rubric_criteria: body.rubricCriteria ?? null,
    });
    res.status(201).json(repo.toBankQuestion(row));
  }));

  app.delete('/api/question-bank/:id', route(async ({ d }, req, res) => {
    allowed(
      await d.remove('question_bank', `id=eq.${repo.id(req.params.id)}`),
      'You can only delete your own questions.',
    );
    res.json({ deleted: true });
  }));

  app.post('/api/exports', route(async ({ d, userId }, req, res) => {
    const { assessmentId, assessmentTitle, format } = req.body;
    const [row] = await d.insert('export_records', {
      assessment_id: repo.id(assessmentId), assessment_title: assessmentTitle, format, exported_by: userId,
    });
    res.status(201).json(repo.toExport(row));
  }));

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

  // API errors as JSON
  app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ error: error instanceof HttpError ? error.message : 'Request failed.' });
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
