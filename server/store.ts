import fs from 'fs';
import path from 'path';
import type {
  Assessment,
  AssessmentTemplate,
  BankQuestion,
  DocumentSettings,
  ExportRecord,
  PresentationSettings,
  Teacher,
} from '../src/types/assessment.js';

export interface DatabaseState {
  teachers: Teacher[];
  assessments: Assessment[];
  templates: AssessmentTemplate[];
  questionBank: BankQuestion[];
  exports: ExportRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'insighted-db.json');

export const DEFAULT_SCHOOL_LOGO = '/src/assets/images/school_crest_emblem_1795786763902.jpg';
export const SAMPLE_CELL_DIAGRAM = '/src/assets/images/diagram_plant_cell_1795786763885.jpg';

export const defaultDocumentSettings = (schoolName = 'Oakhaven Academy'): DocumentSettings => ({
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
  footerText: 'Oakhaven Academy · Classroom Assessment Deck',
});

function buildInitialSeed(): DatabaseState {
  const teachers: Teacher[] = [
    {
      id: 't1',
      name: 'Elena Reyes',
      email: 'elena.reyes@oakhaven.edu',
      department: 'Natural Sciences',
      schoolName: 'Oakhaven Academy',
      initials: 'ER',
    },
    {
      id: 't2',
      name: 'Marcus Vance',
      email: 'marcus.vance@oakhaven.edu',
      department: 'Mathematics',
      schoolName: 'Oakhaven Academy',
      initials: 'MV',
    },
    {
      id: 't3',
      name: 'Priya Nair',
      email: 'priya.nair@oakhaven.edu',
      department: 'English & Humanities',
      schoolName: 'Oakhaven Academy',
      initials: 'PN',
    },
    {
      id: 't4',
      name: 'David Chen',
      email: 'david.chen@oakhaven.edu',
      department: 'Social Studies',
      schoolName: 'Oakhaven Academy',
      initials: 'DC',
    },
  ];

  const assessments: Assessment[] = [
    {
      id: 'asmt-bio-midterm',
      title: 'Cellular Biology & Organelle Systems Quiz',
      subject: 'Biology',
      gradeLevel: 'Grade 10',
      section: '10-Newton & 10-Curie',
      schoolYear: '2026–2027',
      term: 'Quarter 2',
      assessmentType: 'Long Quiz',
      topic: 'Eukaryotic Cell Structure and Metabolic Organelles',
      instructions:
        'Read each question carefully. Select the single best answer for multiple-choice items and write concise scientific terms for identification items.',
      createdAt: '2026-11-18T09:15:00Z',
      updatedAt: '2026-11-26T16:40:00Z',
      assessmentDate: '2026-12-03',
      archived: false,
      ownerId: 't1',
      collaborators: [
        { teacherId: 't1', role: 'owner', addedAt: '2026-11-18T09:15:00Z' },
        { teacherId: 't2', role: 'editor', addedAt: '2026-11-20T11:30:00Z' },
        { teacherId: 't3', role: 'viewer', addedAt: '2026-11-22T14:00:00Z' },
      ],
      comments: [
        {
          id: 'cmt-1',
          authorId: 't2',
          questionId: 'q-bio-1',
          body: 'Confirmed diagram clarity — the contrast on the chloroplasts and vacuole prints cleanly in grayscale.',
          createdAt: '2026-11-24T10:15:00Z',
          resolved: false,
        },
        {
          id: 'cmt-2',
          authorId: 't3',
          body: 'Instructions read clearly for Grade 10 learners. Consider keeping 1 question per slide for projector visibility.',
          createdAt: '2026-11-25T13:45:00Z',
          resolved: true,
        },
      ],
      sections: [
        {
          id: 'sec-bio-1',
          title: 'Part I — Multiple Choice',
          instructions: 'Choose the letter of the option that best answers each question.',
          order: 0,
        },
        {
          id: 'sec-bio-2',
          title: 'Part II — True or False & Identification',
          instructions: 'Evaluate each biological statement or identify the described cellular component.',
          order: 1,
        },
      ],
      questions: [
        {
          id: 'q-bio-1',
          sectionId: 'sec-bio-1',
          type: 'multiple_choice',
          prompt:
            'Refer to the eukaryotic plant cell diagram below. Which green, stacked-thylakoid organelle converts solar energy into chemical glucose during photosynthesis?',
          options: [
            'Mitochondrion',
            'Chloroplast',
            'Golgi apparatus',
            'Rough endoplasmic reticulum',
          ],
          correctAnswer: 'Chloroplast',
          points: 2,
          imageUrl: SAMPLE_CELL_DIAGRAM,
          topicTag: 'Photosynthesis & Plastids',
          order: 0,
        },
        {
          id: 'q-bio-2',
          sectionId: 'sec-bio-1',
          type: 'multiple_choice',
          prompt:
            'Which large membrane-bound structure occupies the central volume of mature plant cells and maintains turgor pressure against the cell wall?',
          options: [
            'Central vacuole',
            'Peroxisome',
            'Nucleolus',
            'Centrosome',
          ],
          correctAnswer: 'Central vacuole',
          points: 1,
          topicTag: 'Plant Cell Physiology',
          order: 1,
        },
        {
          id: 'q-bio-3',
          sectionId: 'sec-bio-1',
          type: 'multiple_choice',
          prompt:
            'During cellular respiration, the majority of ATP synthesis via oxidative phosphorylation occurs across the inner cristae membrane of which organelle?',
          options: [
            'Lysosome',
            'Mitochondrion',
            'Smooth ER',
            'Plasmodesmata',
          ],
          correctAnswer: 'Mitochondrion',
          points: 1,
          topicTag: 'Cellular Respiration',
          order: 2,
        },
        {
          id: 'q-bio-4',
          sectionId: 'sec-bio-2',
          type: 'true_false',
          prompt:
            'Both plant cells and animal cells possess mitochondria for aerobic ATP production.',
          options: ['True', 'False'],
          correctAnswer: 'True',
          points: 1,
          topicTag: 'Comparative Cell Biology',
          order: 3,
        },
        {
          id: 'q-bio-5',
          sectionId: 'sec-bio-2',
          type: 'identification',
          prompt:
            'Identify the rigid outer structural layer composed primarily of cellulose fibers that surrounds the plasma membrane of plant cells.',
          options: [],
          correctAnswer: 'Cell wall',
          points: 2,
          topicTag: 'Plant Cell Anatomy',
          order: 4,
        },
      ],
      revisions: [
        {
          id: 'rev-bio-1',
          version: 'v1.0',
          authorId: 't1',
          summary: 'Initial draft with 4 organelle items',
          createdAt: '2026-11-18T09:15:00Z',
          snapshot: {
            title: 'Cellular Biology & Organelle Systems Quiz',
            instructions: 'Read each question carefully.',
            sections: [
              {
                id: 'sec-bio-1',
                title: 'Part I — Multiple Choice',
                instructions: 'Choose the best answer.',
                order: 0,
              },
            ],
            questions: [],
          },
        },
        {
          id: 'rev-bio-2',
          version: 'v1.1',
          authorId: 't2',
          summary: 'Added cell diagram illustration and Part II identification item',
          createdAt: '2026-11-26T16:40:00Z',
          snapshot: {
            title: 'Cellular Biology & Organelle Systems Quiz',
            instructions:
              'Read each question carefully. Select the single best answer for multiple-choice items and write concise scientific terms for identification items.',
            sections: [
              {
                id: 'sec-bio-1',
                title: 'Part I — Multiple Choice',
                instructions: 'Choose the letter of the option that best answers each question.',
                order: 0,
              },
              {
                id: 'sec-bio-2',
                title: 'Part II — True or False & Identification',
                instructions:
                  'Evaluate each biological statement or identify the described cellular component.',
                order: 1,
              },
            ],
            questions: [
              {
                id: 'q-bio-1',
                sectionId: 'sec-bio-1',
                type: 'multiple_choice',
                prompt:
                  'Refer to the eukaryotic plant cell diagram below. Which green, stacked-thylakoid organelle converts solar energy into chemical glucose during photosynthesis?',
                options: [
                  'Mitochondrion',
                  'Chloroplast',
                  'Golgi apparatus',
                  'Rough endoplasmic reticulum',
                ],
                correctAnswer: 'Chloroplast',
                points: 2,
                imageUrl: SAMPLE_CELL_DIAGRAM,
                topicTag: 'Photosynthesis & Plastids',
                order: 0,
              },
              {
                id: 'q-bio-2',
                sectionId: 'sec-bio-1',
                type: 'multiple_choice',
                prompt:
                  'Which large membrane-bound structure occupies the central volume of mature plant cells and maintains turgor pressure against the cell wall?',
                options: [
                  'Central vacuole',
                  'Peroxisome',
                  'Nucleolus',
                  'Centrosome',
                ],
                correctAnswer: 'Central vacuole',
                points: 1,
                topicTag: 'Plant Cell Physiology',
                order: 1,
              },
              {
                id: 'q-bio-3',
                sectionId: 'sec-bio-1',
                type: 'multiple_choice',
                prompt:
                  'During cellular respiration, the majority of ATP synthesis via oxidative phosphorylation occurs across the inner cristae membrane of which organelle?',
                options: [
                  'Lysosome',
                  'Mitochondrion',
                  'Smooth ER',
                  'Plasmodesmata',
                ],
                correctAnswer: 'Mitochondrion',
                points: 1,
                topicTag: 'Cellular Respiration',
                order: 2,
              },
              {
                id: 'q-bio-4',
                sectionId: 'sec-bio-2',
                type: 'true_false',
                prompt:
                  'Both plant cells and animal cells possess mitochondria for aerobic ATP production.',
                options: ['True', 'False'],
                correctAnswer: 'True',
                points: 1,
                topicTag: 'Comparative Cell Biology',
                order: 3,
              },
              {
                id: 'q-bio-5',
                sectionId: 'sec-bio-2',
                type: 'identification',
                prompt:
                  'Identify the rigid outer structural layer composed primarily of cellulose fibers that surrounds the plasma membrane of plant cells.',
                options: [],
                correctAnswer: 'Cell wall',
                points: 2,
                topicTag: 'Plant Cell Anatomy',
                order: 4,
              },
            ],
          },
        },
      ],
      documentSettings: defaultDocumentSettings(),
      presentationSettings: defaultPresentationSettings(),
    },
    {
      id: 'asmt-math-short',
      title: 'Quadratic Equations Rapid Check',
      subject: 'Mathematics',
      gradeLevel: 'Grade 9',
      section: '9-Euler',
      schoolYear: '2026–2027',
      term: 'Quarter 2',
      assessmentType: 'Short Quiz',
      topic: 'Discriminant and Roots of Quadratic Functions',
      instructions: 'Show complete factoring or quadratic formula steps in the margin.',
      createdAt: '2026-11-22T08:00:00Z',
      updatedAt: '2026-11-27T04:10:00Z',
      assessmentDate: '2026-11-30',
      archived: false,
      ownerId: 't2',
      collaborators: [
        { teacherId: 't2', role: 'owner', addedAt: '2026-11-22T08:00:00Z' },
        { teacherId: 't1', role: 'editor', addedAt: '2026-11-23T12:00:00Z' },
      ],
      comments: [],
      sections: [
        {
          id: 'sec-math-1',
          title: 'Part I — 5-Item Warmup Check',
          instructions: 'Solve each equation cleanly without a graphing calculator.',
          order: 0,
        },
      ],
      questions: [
        {
          id: 'q-math-1',
          sectionId: 'sec-math-1',
          type: 'multiple_choice',
          prompt: 'What is the value of the discriminant for 2x² - 4x + 2 = 0?',
          options: ['0', '8', '16', '-16'],
          correctAnswer: '0',
          points: 2,
          topicTag: 'Discriminant',
          order: 0,
        },
        {
          id: 'q-math-2',
          sectionId: 'sec-math-1',
          type: 'multiple_choice',
          prompt: 'Which pair represents the real roots of x² - 7x + 12 = 0?',
          options: ['x = 3 and x = 4', 'x = -3 and x = -4', 'x = 2 and x = 6', 'x = 1 and x = 12'],
          correctAnswer: 'x = 3 and x = 4',
          points: 2,
          topicTag: 'Factoring Quadratics',
          order: 1,
        },
        {
          id: 'q-math-3',
          sectionId: 'sec-math-1',
          type: 'true_false',
          prompt: 'If the discriminant b² - 4ac is negative, the quadratic equation has two distinct real roots.',
          options: ['True', 'False'],
          correctAnswer: 'False',
          points: 1,
          topicTag: 'Nature of Roots',
          order: 2,
        },
      ],
      revisions: [
        {
          id: 'rev-math-1',
          version: 'v1.0',
          authorId: 't2',
          summary: 'Created 3-item Grade 9 rapid quiz',
          createdAt: '2026-11-22T08:00:00Z',
          snapshot: {
            title: 'Quadratic Equations Rapid Check',
            instructions: 'Show complete factoring or quadratic formula steps in the margin.',
            sections: [
              {
                id: 'sec-math-1',
                title: 'Part I — 5-Item Warmup Check',
                instructions: 'Solve each equation cleanly without a graphing calculator.',
                order: 0,
              },
            ],
            questions: [],
          },
        },
      ],
      documentSettings: { ...defaultDocumentSettings(), columns: 2 },
      presentationSettings: {
        ...defaultPresentationSettings(),
        theme: 'midnight_slate',
        questionsPerSlide: 2,
      },
    },
    {
      id: 'asmt-eng-pt',
      title: 'Persuasive Policy Brief Performance Task',
      subject: 'English',
      gradeLevel: 'Grade 11',
      section: '11-Austen',
      schoolYear: '2026–2027',
      term: 'Quarter 2',
      assessmentType: 'Performance Task',
      topic: 'Evidence-Based Argumentation & Civic Rhetoric',
      instructions:
        'Compose a 600-word policy brief addressing a local sustainability issue, integrating at least three peer-reviewed or municipal data sources.',
      createdAt: '2026-11-12T10:30:00Z',
      updatedAt: '2026-11-25T15:20:00Z',
      assessmentDate: '2026-12-10',
      archived: false,
      ownerId: 't3',
      collaborators: [
        { teacherId: 't3', role: 'owner', addedAt: '2026-11-12T10:30:00Z' },
        { teacherId: 't1', role: 'viewer', addedAt: '2026-11-15T09:00:00Z' },
        { teacherId: 't4', role: 'editor', addedAt: '2026-11-19T14:15:00Z' },
      ],
      comments: [],
      sections: [
        {
          id: 'sec-eng-1',
          title: 'Task Prompt & Evaluation Rubric',
          instructions: 'Review the analytic rubric criteria prior to submitting your brief.',
          order: 0,
        },
      ],
      questions: [
        {
          id: 'q-eng-1',
          sectionId: 'sec-eng-1',
          type: 'performance_task',
          prompt:
            'Draft an executive policy brief proposing an actionable municipal waste-reduction policy for your school district. Include a clear claim, counterargument rebuttal, and cited empirical evidence.',
          options: [],
          correctAnswer: 'Graded against the 3-criterion analytic rubric (30 points total).',
          points: 30,
          topicTag: 'Persuasive Writing',
          order: 0,
          rubricCriteria: [
            {
              id: 'rub-1',
              criterion: 'Thesis & Policy Claim Clarity',
              maxPoints: 10,
              levels: [
                { label: 'Exemplary', points: 10, descriptor: 'Specific, nuanced, and actionable policy thesis.' },
                { label: 'Proficient', points: 8, descriptor: 'Clear policy position maintained throughout.' },
                { label: 'Developing', points: 5, descriptor: 'General stance with minor focus drift.' },
                { label: 'Beginning', points: 2, descriptor: 'Unclear or missing policy claim.' },
              ],
            },
            {
              id: 'rub-2',
              criterion: 'Empirical Evidence & Counterargument',
              maxPoints: 10,
              levels: [
                { label: 'Exemplary', points: 10, descriptor: '3+ credible sources woven seamlessly with strong rebuttal.' },
                { label: 'Proficient', points: 8, descriptor: '3 credible sources included with adequate rebuttal.' },
                { label: 'Developing', points: 5, descriptor: 'Limited source integration or weak counterargument.' },
                { label: 'Beginning', points: 2, descriptor: 'Unsupported claims without citations.' },
              ],
            },
            {
              id: 'rub-3',
              criterion: 'Organization, Tone & Mechanics',
              maxPoints: 10,
              levels: [
                { label: 'Exemplary', points: 10, descriptor: 'Cohesive executive structure and virtually error-free prose.' },
                { label: 'Proficient', points: 8, descriptor: 'Logical paragraph flow with minor mechanical slips.' },
                { label: 'Developing', points: 5, descriptor: 'Uneven transitions or informal tone.' },
                { label: 'Beginning', points: 2, descriptor: 'Disorganized structure obscuring meaning.' },
              ],
            },
          ],
        },
      ],
      revisions: [
        {
          id: 'rev-eng-1',
          version: 'v1.0',
          authorId: 't3',
          summary: 'Published performance task with 30-point analytic rubric',
          createdAt: '2026-11-12T10:30:00Z',
          snapshot: {
            title: 'Persuasive Policy Brief Performance Task',
            instructions:
              'Compose a 600-word policy brief addressing a local sustainability issue, integrating at least three peer-reviewed or municipal data sources.',
            sections: [
              {
                id: 'sec-eng-1',
                title: 'Task Prompt & Evaluation Rubric',
                instructions: 'Review the analytic rubric criteria prior to submitting your brief.',
                order: 0,
              },
            ],
            questions: [],
          },
        },
      ],
      documentSettings: defaultDocumentSettings(),
      presentationSettings: {
        ...defaultPresentationSettings(),
        theme: 'sage_academic',
      },
    },
    {
      id: 'asmt-hist-periodic',
      title: 'Industrial Revolution & Civic Reform Periodic Exam',
      subject: 'History',
      gradeLevel: 'Grade 10',
      section: '10-All Sections',
      schoolYear: '2026–2027',
      term: 'Quarter 1',
      assessmentType: 'Periodic Assessment',
      topic: '19th-Century Industrialization & Labor Movements',
      instructions: 'Answer all parts cleanly. Write short-answer responses in complete sentences.',
      createdAt: '2026-09-14T11:00:00Z',
      updatedAt: '2026-10-18T17:05:00Z',
      assessmentDate: '2026-10-22',
      archived: true,
      ownerId: 't4',
      collaborators: [
        { teacherId: 't4', role: 'owner', addedAt: '2026-09-14T11:00:00Z' },
        { teacherId: 't1', role: 'viewer', addedAt: '2026-09-20T08:30:00Z' },
      ],
      comments: [],
      sections: [
        {
          id: 'sec-hist-1',
          title: 'Part I — Historical Concepts',
          instructions: 'Choose the best answer.',
          order: 0,
        },
      ],
      questions: [
        {
          id: 'q-hist-1',
          sectionId: 'sec-hist-1',
          type: 'short_answer',
          prompt:
            'Explain two ways steam-powered rail networks reshaped regional trade and urban migration during the 1840s.',
          options: [],
          correctAnswer:
            'Reduced overland freight transit times between coalfields and ports while accelerating labor migration into industrial rail hubs.',
          points: 4,
          topicTag: 'Transportation & Urbanization',
          order: 0,
        },
      ],
      revisions: [],
      documentSettings: defaultDocumentSettings(),
      presentationSettings: {
        ...defaultPresentationSettings(),
        theme: 'terracotta_classic',
      },
    },
  ];

  const templates: AssessmentTemplate[] = [
    {
      id: 'tpl-short-quiz',
      name: '5-Item Exit Ticket / Short Quiz',
      description: 'Focused 1–5 question comprehension check ideal for 10-minute warmups or exit tickets.',
      category: 'Formative Check',
      isSystem: true,
      ownerId: 't1',
      assessmentType: 'Short Quiz',
      subject: 'General',
      gradeLevel: 'Grade 7–12',
      instructions: 'Answer all five items independently. Review your responses before submitting.',
      sections: [
        {
          id: 'tpl-sec-1',
          title: 'Part I — Quick Comprehension Check',
          instructions: 'Select the best response for each prompt.',
          order: 0,
        },
      ],
      questions: [
        {
          id: 'tpl-q-1',
          sectionId: 'tpl-sec-1',
          type: 'multiple_choice',
          prompt: '[Sample Prompt] Which statement accurately summarizes today’s core concept?',
          options: ['Concept A', 'Concept B', 'Concept C', 'Concept D'],
          correctAnswer: 'Concept A',
          points: 1,
          topicTag: 'Core Concept',
          order: 0,
        },
        {
          id: 'tpl-q-2',
          sectionId: 'tpl-sec-1',
          type: 'true_false',
          prompt: '[Sample Statement] Replace with a concise conceptual True or False check.',
          options: ['True', 'False'],
          correctAnswer: 'True',
          points: 1,
          topicTag: 'Verification',
          order: 1,
        },
      ],
      documentSettings: { ...defaultDocumentSettings(), columns: 2, marginSize: 'compact' },
      presentationSettings: { ...defaultPresentationSettings(), questionsPerSlide: 1 },
      createdAt: '2026-08-01T08:00:00Z',
    },
    {
      id: 'tpl-periodic-exam',
      name: 'Two-Part Periodic Examination',
      description: 'Formal quarterly exam layout with school crest header, student fields, MCQ + Identification sections.',
      category: 'Summative Exam',
      isSystem: true,
      ownerId: 't1',
      assessmentType: 'Periodic Assessment',
      subject: 'General',
      gradeLevel: 'Grade 9–12',
      instructions: 'Complete both parts neatly. Use blue or black ink and observe proper spelling in Part II.',
      sections: [
        {
          id: 'tpl-pe-1',
          title: 'Part I — Multiple Choice',
          instructions: 'Choose the letter of the best answer.',
          order: 0,
        },
        {
          id: 'tpl-pe-2',
          title: 'Part II — Identification & Short Response',
          instructions: 'Provide the exact term or brief explanation requested.',
          order: 1,
        },
      ],
      questions: [
        {
          id: 'tpl-pe-q1',
          sectionId: 'tpl-pe-1',
          type: 'multiple_choice',
          prompt: '[Replace with Part I Multiple Choice Question]',
          options: ['Option A', 'Option B', 'Option C', 'Option D'],
          correctAnswer: 'Option A',
          points: 1,
          topicTag: 'Unit 1',
          order: 0,
        },
        {
          id: 'tpl-pe-q2',
          sectionId: 'tpl-pe-2',
          type: 'identification',
          prompt: '[Replace with Part II Identification Prompt]',
          options: [],
          correctAnswer: 'Target Term',
          points: 2,
          topicTag: 'Terminology',
          order: 1,
        },
      ],
      documentSettings: { ...defaultDocumentSettings(), columns: 2, showAnswerKeyPage: true },
      presentationSettings: {
        ...defaultPresentationSettings(),
        includeSectionDividers: true,
        includeAnswerRevealSlides: true,
      },
      createdAt: '2026-08-01T08:00:00Z',
    },
    {
      id: 'tpl-performance-task',
      name: 'Performance Task with Analytic Rubric',
      description: 'Project-based classroom evaluation template pre-wired with a 4-level scoring rubric.',
      category: 'Performance & Rubric',
      isSystem: true,
      ownerId: 't3',
      assessmentType: 'Performance Task',
      subject: 'Interdisciplinary',
      gradeLevel: 'Grade 7–12',
      instructions: 'Review the task prompt and scoring rubric levels carefully prior to starting your output.',
      sections: [
        {
          id: 'tpl-pt-1',
          title: 'Performance Task Specification & Scoring Rubric',
          instructions: 'Attach final output with your reflection summary.',
          order: 0,
        },
      ],
      questions: [
        {
          id: 'tpl-pt-q1',
          sectionId: 'tpl-pt-1',
          type: 'performance_task',
          prompt: '[Describe the authentic classroom product, presentation, or lab output students will create.]',
          options: [],
          correctAnswer: 'Assessed via the analytic rubric criteria below.',
          points: 20,
          topicTag: 'Performance Rubric',
          order: 0,
          rubricCriteria: [
            {
              id: 'tpl-rub-1',
              criterion: 'Conceptual Accuracy & Content Depth',
              maxPoints: 10,
              levels: [
                { label: 'Exemplary', points: 10, descriptor: 'Thorough, accurate synthesis beyond expectations.' },
                { label: 'Proficient', points: 8, descriptor: 'Accurate application of key concepts.' },
                { label: 'Developing', points: 5, descriptor: 'Partial understanding with minor errors.' },
                { label: 'Beginning', points: 2, descriptor: 'Significant misconceptions present.' },
              ],
            },
            {
              id: 'tpl-rub-2',
              criterion: 'Clarity, Craft & Presentation',
              maxPoints: 10,
              levels: [
                { label: 'Exemplary', points: 10, descriptor: 'Polished, well-structured, and engaging.' },
                { label: 'Proficient', points: 8, descriptor: 'Clear structure and neat presentation.' },
                { label: 'Developing', points: 5, descriptor: 'Understandable but unevenly organized.' },
                { label: 'Beginning', points: 2, descriptor: 'Incomplete or difficult to follow.' },
              ],
            },
          ],
        },
      ],
      documentSettings: { ...defaultDocumentSettings(), columns: 1 },
      presentationSettings: { ...defaultPresentationSettings(), theme: 'sage_academic' },
      createdAt: '2026-08-01T08:00:00Z',
    },
  ];

  const questionBank: BankQuestion[] = [
    {
      id: 'bq-1',
      subject: 'Biology',
      topic: 'Cell Transport',
      gradeLevel: 'Grade 10',
      type: 'multiple_choice',
      prompt: 'Which cellular transport mechanism moves glucose across a membrane down its concentration gradient via a carrier protein without ATP?',
      options: ['Facilitated diffusion', 'Primary active transport', 'Exocytosis', 'Pinocytosis'],
      correctAnswer: 'Facilitated diffusion',
      points: 1,
      authorId: 't1',
      createdAt: '2026-10-12T09:00:00Z',
    },
    {
      id: 'bq-2',
      subject: 'Biology',
      topic: 'Genetics & DNA',
      gradeLevel: 'Grade 10',
      type: 'identification',
      prompt: 'Name the enzyme responsible for unwinding the DNA double helix at the replication fork.',
      options: [],
      correctAnswer: 'DNA helicase',
      points: 2,
      authorId: 't1',
      createdAt: '2026-10-19T14:20:00Z',
    },
    {
      id: 'bq-3',
      subject: 'Mathematics',
      topic: 'Linear Systems',
      gradeLevel: 'Grade 9',
      type: 'multiple_choice',
      prompt: 'If two linear equations in two variables have identical slopes and different y-intercepts, how many solutions does the system have?',
      options: ['Zero solutions', 'Exactly one solution', 'Two solutions', 'Infinitely many solutions'],
      correctAnswer: 'Zero solutions',
      points: 1,
      authorId: 't2',
      createdAt: '2026-11-02T10:15:00Z',
    },
    {
      id: 'bq-4',
      subject: 'English',
      topic: 'Rhetorical Appeals',
      gradeLevel: 'Grade 11',
      type: 'true_false',
      prompt: 'An appeal to ethos establishes the credibility, ethical character, and authority of the speaker.',
      options: ['True', 'False'],
      correctAnswer: 'True',
      points: 1,
      authorId: 't3',
      createdAt: '2026-11-05T13:00:00Z',
    },
    {
      id: 'bq-5',
      subject: 'History',
      topic: 'Constitutional History',
      gradeLevel: 'Grade 10',
      type: 'short_answer',
      prompt: 'Summarize the primary purpose of checks and balances among legislative, executive, and judicial branches.',
      options: [],
      correctAnswer: 'Prevents any single branch from concentrating unchecked authority by granting mutual oversight powers.',
      points: 3,
      authorId: 't4',
      createdAt: '2026-11-10T11:45:00Z',
    },
  ];

  const exports: ExportRecord[] = [
    {
      id: 'exp-1',
      assessmentId: 'asmt-bio-midterm',
      assessmentTitle: 'Cellular Biology & Organelle Systems Quiz',
      format: 'pptx',
      exportedBy: 't1',
      exportedAt: '2026-11-26T16:45:00Z',
    },
    {
      id: 'exp-2',
      assessmentId: 'asmt-math-short',
      assessmentTitle: 'Quadratic Equations Rapid Check',
      format: 'pdf',
      exportedBy: 't2',
      exportedAt: '2026-11-27T04:15:00Z',
    },
    {
      id: 'exp-3',
      assessmentId: 'asmt-eng-pt',
      assessmentTitle: 'Persuasive Policy Brief Performance Task',
      format: 'docx',
      exportedBy: 't3',
      exportedAt: '2026-11-25T15:30:00Z',
    },
  ];

  return { teachers, assessments, templates, questionBank, exports };
}

export function loadDatabase(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = buildInitialSeed();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw) as DatabaseState;
  } catch {
    const seed = buildInitialSeed();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

export function saveDatabase(state: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(state, null, 2), 'utf8');
}
