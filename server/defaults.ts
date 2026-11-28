import type { DocumentSettings, PresentationSettings } from '../src/types/assessment.js';

export const DEFAULT_SCHOOL_LOGO = '/src/assets/images/school_crest_emblem_1795786763902.jpg';

export const defaultDocumentSettings = (schoolName = ''): DocumentSettings => ({
  columns: 1,
  marginSize: 'standard',
  spacing: 'comfortable',
  fontSize: 11,
  showSchoolHeader: true,
  schoolName,
  schoolLogoUrl: DEFAULT_SCHOOL_LOGO,
  showStudentFields: true,
  studentFields: ['Name', 'Grade & Section', 'Date', 'Score'],
  autoNumbering: true,
  choiceStyle: 'alpha_upper',
  showAnswerKeyPage: false,
});

export const defaultPresentationSettings = (): PresentationSettings => ({
  theme: 'editorial_ivory',
  questionsPerSlide: 1,
  includeSectionDividers: true,
  includeAnswerRevealSlides: true,
  includePointsLabel: true,
  showTeacherAndSubjectOnTitle: true,
  slideAspect: '16x9',
  footerText: 'Classroom Assessment Deck',
});

