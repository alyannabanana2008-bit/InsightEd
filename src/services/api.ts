import type {
  Assessment,
  AssessmentTemplate,
  BankQuestion,
  BootstrapPayload,
  CollaboratorRole,
  ExportRecord,
} from '../types/assessment';

const SESSION_KEY = 'insighted.session';

export interface Session {
  accessToken: string;
  refreshToken: string;
  userId: string;
}

export function getSession(): Session | null {
  try {
    return JSON.parse(window.localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function setSession(session: Session | null) {
  if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else window.localStorage.removeItem(SESSION_KEY);
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as Session;
}

export async function signIn(email: string, password: string) {
  setSession(await post('/api/auth/login', { email, password }));
}

export function signOut() {
  setSession(null);
  window.location.reload();
}

// Shared so that parallel requests refresh the token only once.
let refreshing: Promise<void> | null = null;

function refresh() {
  refreshing ??= post('/api/auth/refresh', { refreshToken: getSession()?.refreshToken })
    .then(setSession)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// The server identifies the teacher from the token; the id argument is not sent.
async function request<T>(url: string, _teacherId: string, options?: RequestInit): Promise<T> {
  const send = () =>
    fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getSession()?.accessToken}`,
        ...(options?.headers || {}),
      },
    });
  let res = await send();
  if (res.status === 401) {
    try {
      await refresh();
    } catch {
      signOut();
    }
    res = await send();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap(teacherId: string): Promise<BootstrapPayload> {
    return request<BootstrapPayload>('/api/bootstrap', teacherId);
  },

  createAssessment(
    teacherId: string,
    payload: Partial<Assessment> & { templateId?: string }
  ): Promise<Assessment> {
    return request<Assessment>('/api/assessments', teacherId, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAssessment(
    teacherId: string,
    id: string,
    payload: Partial<Assessment> & { revisionSummary?: string }
  ): Promise<Assessment> {
    return request<Assessment>(`/api/assessments/${id}`, teacherId, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  duplicateAssessment(teacherId: string, id: string): Promise<Assessment> {
    return request<Assessment>(`/api/assessments/${id}/duplicate`, teacherId, {
      method: 'POST',
    });
  },

  toggleArchiveAssessment(teacherId: string, id: string): Promise<Assessment> {
    return request<Assessment>(`/api/assessments/${id}/archive`, teacherId, {
      method: 'POST',
    });
  },

  deleteAssessment(teacherId: string, id: string): Promise<{ deleted: boolean; id: string }> {
    return request(`/api/assessments/${id}`, teacherId, {
      method: 'DELETE',
    });
  },

  upsertCollaborator(
    teacherId: string,
    assessmentId: string,
    targetTeacherId: string,
    role: CollaboratorRole
  ): Promise<Assessment> {
    return request<Assessment>(`/api/assessments/${assessmentId}/collaborators`, teacherId, {
      method: 'POST',
      body: JSON.stringify({ targetTeacherId, role }),
    });
  },

  removeCollaborator(
    teacherId: string,
    assessmentId: string,
    targetTeacherId: string
  ): Promise<Assessment> {
    return request<Assessment>(
      `/api/assessments/${assessmentId}/collaborators/${targetTeacherId}`,
      teacherId,
      { method: 'DELETE' }
    );
  },

  addComment(
    teacherId: string,
    assessmentId: string,
    body: string,
    questionId?: string
  ): Promise<Assessment> {
    return request<Assessment>(`/api/assessments/${assessmentId}/comments`, teacherId, {
      method: 'POST',
      body: JSON.stringify({ body, questionId }),
    });
  },

  toggleCommentResolved(
    teacherId: string,
    assessmentId: string,
    commentId: string
  ): Promise<Assessment> {
    return request<Assessment>(
      `/api/assessments/${assessmentId}/comments/${commentId}`,
      teacherId,
      { method: 'PATCH' }
    );
  },

  restoreRevision(
    teacherId: string,
    assessmentId: string,
    revisionId: string
  ): Promise<Assessment> {
    return request<Assessment>(
      `/api/assessments/${assessmentId}/revisions/${revisionId}/restore`,
      teacherId,
      { method: 'POST' }
    );
  },

  saveTemplate(
    teacherId: string,
    payload: { name: string; description: string; category: string; sourceAssessmentId?: string }
  ): Promise<AssessmentTemplate> {
    return request<AssessmentTemplate>('/api/templates', teacherId, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  duplicateTemplate(teacherId: string, templateId: string): Promise<AssessmentTemplate> {
    return request<AssessmentTemplate>(`/api/templates/${templateId}/duplicate`, teacherId, {
      method: 'POST',
    });
  },

  deleteTemplate(teacherId: string, templateId: string): Promise<{ deleted: boolean }> {
    return request(`/api/templates/${templateId}`, teacherId, {
      method: 'DELETE',
    });
  },

  addToQuestionBank(
    teacherId: string,
    payload: Omit<BankQuestion, 'id' | 'authorId' | 'createdAt'>
  ): Promise<BankQuestion> {
    return request<BankQuestion>('/api/question-bank', teacherId, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteFromQuestionBank(teacherId: string, id: string): Promise<{ deleted: boolean }> {
    return request(`/api/question-bank/${id}`, teacherId, {
      method: 'DELETE',
    });
  },

  recordExport(
    teacherId: string,
    payload: { assessmentId: string; assessmentTitle: string; format: 'pptx' | 'pdf' | 'docx' }
  ): Promise<ExportRecord> {
    return request<ExportRecord>('/api/exports', teacherId, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  aiAssist<T = unknown>(
    teacherId: string,
    payload: Record<string, unknown>
  ): Promise<T> {
    return request<T>('/api/ai/assist', teacherId, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
