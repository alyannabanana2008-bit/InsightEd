import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  History,
  MessageSquare,
  RotateCcw,
  Send,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Assessment,
  CollaboratorRole,
  Teacher,
} from '../types/assessment';

interface CollaborationPanelProps {
  activeTeacher: Teacher;
  teachers: Teacher[];
  assessment: Assessment;
  myRole: CollaboratorRole;
  onUpsertCollaborator: (targetTeacherId: string, role: CollaboratorRole) => Promise<void>;
  onRemoveCollaborator: (targetTeacherId: string) => Promise<void>;
  onAddComment: (body: string, questionId?: string) => Promise<void>;
  onToggleCommentResolved: (commentId: string) => Promise<void>;
  onRestoreRevision: (revisionId: string) => Promise<void>;
}

export const CollaborationPanel: React.FC<CollaborationPanelProps> = ({
  teachers,
  assessment,
  myRole,
  onUpsertCollaborator,
  onRemoveCollaborator,
  onAddComment,
  onToggleCommentResolved,
  onRestoreRevision,
}) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [commentBody, setCommentBody] = useState('');
  const [commentQuestionId, setCommentQuestionId] = useState('');

  const teacherMap = useMemo(() => {
    const m = new Map<string, Teacher>();
    teachers.forEach((t) => m.set(t.id, t));
    return m;
  }, [teachers]);

  const uninvitedTeachers = teachers.filter(
    (t) => !assessment.collaborators.some((c) => c.teacherId === t.id)
  );

  const isOwner = myRole === 'owner';
  const canEdit = myRole === 'owner' || myRole === 'editor';

  const formatStamp = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Collaborators & Permissions */}
      <section
        data-tour="collab-access"
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Co-Teacher Access</h2>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {assessment.collaborators.length} members
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {assessment.collaborators.map((collab) => {
            const person = teacherMap.get(collab.teacherId);
            return (
              <div
                key={collab.teacherId}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {person?.name || collab.teacherId}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {person?.department} · {person?.email}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isOwner && collab.role !== 'owner' ? (
                    <>
                      <select
                        value={collab.role}
                        onChange={(e) =>
                          onUpsertCollaborator(
                            collab.teacherId,
                            e.target.value as CollaboratorRole
                          )
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onRemoveCollaborator(collab.teacherId)}
                        title="Remove collaborator"
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="font-mono text-xs font-medium capitalize text-slate-600">
                      {collab.role}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {isOwner ? (
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold text-slate-700">Invite Co-Teacher</p>
            {uninvitedTeachers.length === 0 ? (
              <p className="text-xs text-slate-500">
                All department faculty members already have access to this assessment.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="min-w-[160px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">Select teacher...</option>
                  {uninvitedTeachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.department})
                    </option>
                  ))}
                </select>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'editor' | 'viewer')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="editor">Can Edit</option>
                  <option value="viewer">View Only</option>
                </select>
                <button
                  type="button"
                  disabled={!selectedTeacherId}
                  onClick={async () => {
                    if (!selectedTeacherId) return;
                    await onUpsertCollaborator(selectedTeacherId, inviteRole);
                    setSelectedTeacherId('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="border-t border-slate-200 pt-4 text-xs text-slate-500">
            Only the assessment owner can add or modify collaborator roles.
          </p>
        )}
      </section>

      {/* Comments & Suggestions */}
      <section
        data-tour="collab-comments"
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Teacher Comments & Review Notes
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {assessment.comments.length} notes
          </span>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!commentBody.trim()) return;
            await onAddComment(commentBody, commentQuestionId || undefined);
            setCommentBody('');
            setCommentQuestionId('');
          }}
          className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <textarea
            rows={2}
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder="Leave a review suggestion or formatting note for co-teachers..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={commentQuestionId}
              onChange={(e) => setCommentQuestionId(e.target.value)}
              className="max-w-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">General assessment note</option>
              {assessment.questions.map((q, idx) => (
                <option key={q.id} value={q.id}>
                  Item #{idx + 1}: {q.prompt.slice(0, 42)}...
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!commentBody.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Post Note
            </button>
          </div>
        </form>

        <div className="divide-y divide-slate-100">
          {assessment.comments.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No comments yet. Co-teachers can post suggestions here.
            </p>
          ) : (
            assessment.comments.map((cmt) => {
              const author = teacherMap.get(cmt.authorId);
              const linkedQIdx = cmt.questionId
                ? assessment.questions.findIndex((q) => q.id === cmt.questionId)
                : -1;
              return (
                <div
                  key={cmt.id}
                  className={`py-3.5 ${cmt.resolved ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="font-semibold text-slate-900">
                        {author?.name || 'Teacher'}
                      </span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-mono text-slate-500">
                        {formatStamp(cmt.createdAt)}
                      </span>
                      {linkedQIdx >= 0 && (
                        <>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="font-mono text-blue-700">Item #{linkedQIdx + 1}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleCommentResolved(cmt.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {cmt.resolved ? 'Resolved' : 'Mark Resolved'}
                    </button>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-800">{cmt.body}</p>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Version History */}
      <section
        data-tour="collab-revisions"
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-12"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Revision & Version History
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {assessment.revisions.length} saved versions
          </span>
        </div>

        {assessment.revisions.length === 0 ? (
          <p className="py-4 text-xs text-slate-500">
            No version checkpoints recorded yet. Use "Save Checkpoint" in the Builder to record a snapshot.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {assessment.revisions
              .slice()
              .reverse()
              .map((rev) => {
                const author = teacherMap.get(rev.authorId);
                return (
                  <div
                    key={rev.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-900">
                          {rev.version}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-slate-800">{rev.summary}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">{author?.name || 'Teacher'}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-500">
                          {formatStamp(rev.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Snapshot contains {rev.snapshot.questions.length} items across{' '}
                        {rev.snapshot.sections.length} section(s).
                      </p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onRestoreRevision(rev.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore Version
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </section>
    </div>
  );
};
