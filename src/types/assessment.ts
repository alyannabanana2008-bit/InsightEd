export type AssessmentType =
  | 'Short Quiz'
  | 'Long Quiz'
  | 'Long Test'
  | 'Periodic Assessment'
  | 'Classroom Evaluation'
  | 'Performance Task'
  | 'Identification'
  | 'Multiple Choice'
  | 'True or False'
  | 'Custom';

export type QuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'identification'
  | 'short_answer'
  | 'performance_task';

export type CollaboratorRole = 'owner' | 'editor' | 'viewer';

export type PresentationThemeId =
  | 'editorial_ivory'
  | 'midnight_slate'
  | 'sage_academic'
  | 'terracotta_classic';

export interface Teacher {
  id: string;
  name: string;
  email: string;
  department: string;
  schoolName: string;
  initials: string;
}

export interface RubricLevel {
  label: string;
  points: number;
  descriptor: string;
}

export interface RubricCriterion {
  id: string;
  criterion: string;
  maxPoints: number;
  levels: RubricLevel[];
}

export interface QuestionItem {
  id: string;
  sectionId: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  points: number;
  imageUrl?: string;
  rubricCriteria?: RubricCriterion[];
  topicTag?: string;
  order: number;
}

export interface AssessmentSection {
  id: string;
  title: string;
  instructions: string;
  order: number;
}

export interface DocumentSettings {
  columns: 1 | 2;
  marginSize: 'compact' | 'standard' | 'wide';
  spacing: 'tight' | 'comfortable' | 'airy';
  fontSize: 10 | 11 | 12 | 13;
  showSchoolHeader: boolean;
  schoolName: string;
  schoolLogoUrl: string;
  showStudentFields: boolean;
  studentFields: string[];
  autoNumbering: boolean;
  choiceStyle: 'alpha_upper' | 'alpha_lower' | 'numeric';
  showAnswerKeyPage: boolean;
}

export interface PresentationSettings {
  theme: PresentationThemeId;
  questionsPerSlide: 1 | 2 | 3;
  includeSectionDividers: boolean;
  includeAnswerRevealSlides: boolean;
  includePointsLabel: boolean;
  showTeacherAndSubjectOnTitle: boolean;
  slideAspect: '16x9' | '4x3';
  footerText: string;
}

export interface Collaborator {
  teacherId: string;
  role: CollaboratorRole;
  addedAt: string;
}

export interface AssessmentComment {
  id: string;
  authorId: string;
  questionId?: string;
  body: string;
  createdAt: string;
  resolved: boolean;
}

export interface RevisionSnapshot {
  id: string;
  version: string;
  authorId: string;
  summary: string;
  createdAt: string;
  snapshot: {
    title: string;
    instructions: string;
    sections: AssessmentSection[];
    questions: QuestionItem[];
  };
}

export interface Assessment {
  id: string;
  title: string;
  subject: string;
  gradeLevel: string;
  section: string;
  schoolYear: string;
  term: string;
  assessmentType: AssessmentType;
  topic: string;
  instructions: string;
  createdAt: string;
  updatedAt: string;
  assessmentDate: string;
  archived: boolean;
  ownerId: string;
  collaborators: Collaborator[];
  comments: AssessmentComment[];
  revisions: RevisionSnapshot[];
  sections: AssessmentSection[];
  questions: QuestionItem[];
  documentSettings: DocumentSettings;
  presentationSettings: PresentationSettings;
}

export interface AssessmentTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  isSystem: boolean;
  ownerId: string;
  assessmentType: AssessmentType;
  subject: string;
  gradeLevel: string;
  instructions: string;
  sections: AssessmentSection[];
  questions: QuestionItem[];
  documentSettings: DocumentSettings;
  presentationSettings: PresentationSettings;
  createdAt: string;
}

export interface BankQuestion {
  id: string;
  subject: string;
  topic: string;
  gradeLevel: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  points: number;
  imageUrl?: string;
  rubricCriteria?: RubricCriterion[];
  authorId: string;
  createdAt: string;
}

export interface ExportRecord {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  format: 'pptx' | 'pdf' | 'docx';
  exportedBy: string;
  exportedAt: string;
}

export interface BootstrapPayload {
  teachers: Teacher[];
  assessments: Assessment[];
  templates: AssessmentTemplate[];
  questionBank: BankQuestion[];
  exports: ExportRecord[];
}
