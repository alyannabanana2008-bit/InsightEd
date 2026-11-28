export type FeatureTutorialId =
  | 'dashboard'
  | 'new_assessment'
  | 'builder'
  | 'pptx'
  | 'formatter'
  | 'collab'
  | 'templates'
  | 'bank';

export interface FeatureStep {
  id: string;
  title: string;
  description: string;
  targetSelector: string;
  preferredPlacement: 'top' | 'bottom' | 'left' | 'right';
  needsSidebarOnMobile?: boolean;
}

export interface FeatureTutorialConfig {
  id: FeatureTutorialId;
  title: string;
  shortLabel: string;
  purpose: string;
  capabilities: string[];
  basicSteps: string[];
  steps: FeatureStep[];
}

export const FEATURE_TUTORIAL_STORAGE_KEY = 'insighted_feature_tutorials_v1';

export const FEATURE_TUTORIALS: Record<FeatureTutorialId, FeatureTutorialConfig> = {
  dashboard: {
    id: 'dashboard',
    title: 'Teacher Dashboard & Assessment Management',
    shortLabel: 'Dashboard',
    purpose:
      'Your central workspace to organize classroom assessments, track upcoming test dates, and jump directly to editing or exporting.',
    capabilities: [
      'Monitor total assessments created, shared items, saved templates, and recent exports.',
      'Filter assessments by ownership scope, subject, assessment type, or academic term.',
      'Open, duplicate, archive, or delete assessments from each row.',
    ],
    basicSteps: [
      'Review your workspace summary metrics and upcoming dates.',
      'Use the filter tabs and dropdowns to locate an assessment.',
      'Click Edit, PowerPoint, or Print / Word on any assessment row.',
    ],
    steps: [
      {
        id: 'dash-kpis',
        title: 'Workspace Summary Metrics',
        description:
          'See how many assessments you own, items shared by co-teachers, collaborative drafts, saved templates, and recent exports.',
        targetSelector: '[data-tour="dashboard-kpis"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'dash-filters',
        title: 'Search & Filter Repository',
        description:
          'Switch between All Active, My Assessments, Shared with Me, or Archived, and narrow by Subject, Type, or Term.',
        targetSelector: '[data-tour="dashboard-filters"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'dash-new',
        title: 'Create New Assessment',
        description:
          'Click New Assessment anytime to create a quiz, periodic exam, or performance task from scratch or a template.',
        targetSelector: '[data-tour="new-assessment-btn"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'dash-switcher',
        title: 'Switch Teacher Accounts',
        description:
          'Switch between faculty profiles here to preview co-teacher sharing, Editor vs. Viewer permissions, and shared dashboards.',
        targetSelector: '[data-tour="teacher-switcher"]',
        preferredPlacement: 'right',
        needsSidebarOnMobile: true,
      },
    ],
  },

  new_assessment: {
    id: 'new_assessment',
    title: 'Assessment Creation',
    shortLabel: 'Create Assessment',
    purpose:
      'Set up the foundational details for a new classroom assessment—from a 5-item short quiz to a full periodic exam or performance task.',
    capabilities: [
      'Choose an assessment type (Short Quiz, Long Quiz, Periodic Assessment, Performance Task, etc.).',
      'Optionally pre-fill sections and sample items from a reusable classroom template.',
      'Set subject, grade level, section, school year, term, and scheduled date.',
    ],
    basicSteps: [
      'Enter a clear Assessment Title.',
      'Pick an Assessment Type and an optional Starting Template.',
      'Confirm class details and click Create Assessment to open the Builder.',
    ],
    steps: [
      {
        id: 'new-type-tpl',
        title: 'Choose Type & Starting Template',
        description:
          'Select the assessment format and optionally load sections, print settings, and sample items from a saved template.',
        targetSelector: '[data-tour="new-assessment-type-template"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'new-fields',
        title: 'Class, Term & Schedule Details',
        description:
          'Assign the subject, grade, section, school year, term, and target assessment date for dashboard tracking.',
        targetSelector: '[data-tour="new-assessment-fields"]',
        preferredPlacement: 'top',
      },
      {
        id: 'new-submit',
        title: 'Launch into the Builder',
        description:
          'Click Create Assessment to generate your draft and jump straight into adding questions and rubrics.',
        targetSelector: '[data-tour="new-assessment-submit"]',
        preferredPlacement: 'top',
      },
    ],
  },

  builder: {
    id: 'builder',
    title: 'Assessment Builder',
    shortLabel: 'Assessment Builder',
    purpose:
      'Author, structure, and preview your assessment content—supporting multiple question types, diagrams, answer keys, and grading rubrics.',
    capabilities: [
      'Add, duplicate, reorder, and organize items across multiple assessment parts/sections.',
      'Insert vetted questions from the Question Bank or save any new question for reuse.',
      'Open the AI Draft Assistant to generate editable draft questions, options, instructions, and rubrics.',
    ],
    basicSteps: [
      'Verify metadata and general student instructions at the top.',
      'Add questions or performance task rubrics within each section and set answer keys.',
      'Click Preview Assessment to review, then Save Changes or Save Checkpoint.',
    ],
    steps: [
      {
        id: 'bld-toolbar',
        title: 'Builder Actions & AI Assistant',
        description:
          'Preview your assessment, insert questions from the Question Bank, open the AI Draft Assistant, save a template, or record a version checkpoint.',
        targetSelector: '[data-tour="builder-toolbar"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'bld-metadata',
        title: 'Assessment Details & Instructions',
        description:
          'Update the title, type, class section, scheduled date, topic, and student directions here.',
        targetSelector: '[data-tour="builder-metadata"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'bld-sections',
        title: 'Sections, Questions & Answer Keys',
        description:
          'Edit prompts, attach diagrams, reorder items with arrows, set point values, mark answer keys, or add new question types at the bottom of each part.',
        targetSelector: '[data-tour="builder-sections"]',
        preferredPlacement: 'top',
      },
    ],
  },

  pptx: {
    id: 'pptx',
    title: 'PowerPoint Studio & .pptx Export',
    shortLabel: 'PowerPoint Studio',
    purpose:
      'Automatically convert your structured assessment into a classroom-ready PowerPoint presentation without altering your original assessment.',
    capabilities: [
      'Customize slide themes, aspect ratio (16:9 or 4:3), and questions per slide (1, 2, or 3).',
      'Toggle section divider slides, answer-reveal slides, and teacher/subject title details.',
      'Preview every generated slide interactively and download a real .pptx file.',
    ],
    basicSteps: [
      'Pick a presentation theme and choose how many questions appear per slide.',
      'Toggle section dividers and answer-reveal slides as needed.',
      'Inspect slides in the preview stage, then click Download .pptx Presentation.',
    ],
    steps: [
      {
        id: 'pptx-config',
        title: 'Theme & Slide Layout Controls',
        description:
          'Choose a visual theme, set 1–3 questions per slide, toggle section dividers and answer-reveal slides, and download your .pptx deck.',
        targetSelector: '[data-tour="pptx-studio-config"]',
        preferredPlacement: 'right',
      },
      {
        id: 'pptx-stage',
        title: 'Interactive Slide Deck Preview',
        description:
          'Step through every slide using Previous/Next or the bottom filmstrip. Slide adjustments here stay separate from your assessment content.',
        targetSelector: '[data-tour="pptx-studio-stage"]',
        preferredPlacement: 'left',
      },
    ],
  },

  formatter: {
    id: 'formatter',
    title: 'Document Formatter & Print / Word Export',
    shortLabel: 'Print & Word',
    purpose:
      'Format your assessment into a clean, print-ready exam paper and export it as PDF (via Print) or an editable Word (.docx) document.',
    capabilities: [
      'Switch between 1-column and 2-column layouts with custom margins, spacing, and font size.',
      'Include a school crest header, customizable student info fields, and auto-numbered choices.',
      'Print directly, save as PDF, or download a formatted .docx file.',
    ],
    basicSteps: [
      'Set columns, margins, font size, and choice numbering style on the left.',
      'Configure the school header logo, student fields, and optional Answer Key page.',
      'Inspect the live paper sheet on the right, then click Print / Save PDF or Word (.docx).',
    ],
    steps: [
      {
        id: 'fmt-controls',
        title: 'Document Layout & Export Controls',
        description:
          'Configure 1- or 2-column layout, margins, spacing, school crest logo, student fields, and trigger Print/PDF or Word (.docx) export.',
        targetSelector: '[data-tour="doc-formatter-controls"]',
        preferredPlacement: 'right',
      },
      {
        id: 'fmt-preview',
        title: 'Live Printable Paper Preview',
        description:
          'Verify exact pagination, column flow, rubric tables, and answer key pages in real time before printing or exporting.',
        targetSelector: '[data-tour="doc-formatter-preview"]',
        preferredPlacement: 'left',
      },
    ],
  },

  collab: {
    id: 'collab',
    title: 'Collaboration & Version History',
    shortLabel: 'Collaboration',
    purpose:
      'Work together with co-teachers using role-based access, item-specific feedback comments, and restorable version snapshots.',
    capabilities: [
      'Invite co-teachers as Editors (can edit) or Viewers (read-only).',
      'Post general or question-linked review comments and mark them resolved.',
      'Browse version checkpoints and restore earlier snapshots when needed.',
    ],
    basicSteps: [
      'Invite co-teachers and assign Editor or Viewer permissions (Owners only).',
      'Leave review notes linked to specific items or the overall assessment.',
      'Use Revision History to inspect or restore a saved checkpoint.',
    ],
    steps: [
      {
        id: 'col-access',
        title: 'Co-Teacher Access & Roles',
        description:
          'Owners can invite department peers, switch permissions between Editor and Viewer, or remove collaborators.',
        targetSelector: '[data-tour="collab-access"]',
        preferredPlacement: 'right',
      },
      {
        id: 'col-comments',
        title: 'Review Comments & Suggestions',
        description:
          'Post feedback tied to a specific question item or the whole assessment, and toggle notes as Resolved.',
        targetSelector: '[data-tour="collab-comments"]',
        preferredPlacement: 'left',
      },
      {
        id: 'col-revisions',
        title: 'Revision & Version History',
        description:
          'Review every saved checkpoint with author and timestamp, and click Restore Version to roll back safely.',
        targetSelector: '[data-tour="collab-revisions"]',
        preferredPlacement: 'top',
      },
    ],
  },

  templates: {
    id: 'templates',
    title: 'Assessment Template Library',
    shortLabel: 'Template Library',
    purpose:
      'Speed up preparation by reusing pre-built classroom blueprints or saving and customizing your own assessment formats.',
    capabilities: [
      'Search curated templates for exit tickets, periodic exams, and rubric-based tasks.',
      'Launch a new assessment pre-filled with a template’s sections, items, and print/slide settings.',
      'Duplicate any blueprint to customize and save your own department template.',
    ],
    basicSteps: [
      'Search or browse available classroom assessment blueprints.',
      'Click Duplicate to customize a template copy for your classes.',
      'Click Use Template to create a new editable assessment from that blueprint.',
    ],
    steps: [
      {
        id: 'tpl-header',
        title: 'Search Blueprints',
        description:
          'Filter templates quickly by name, category, or assessment type.',
        targetSelector: '[data-tour="templates-header"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'tpl-grid',
        title: 'Use or Duplicate Templates',
        description:
          'Click Use Template to start an assessment immediately, or Duplicate to create your own editable custom copy.',
        targetSelector: '[data-tour="templates-grid"]',
        preferredPlacement: 'top',
      },
    ],
  },

  bank: {
    id: 'bank',
    title: 'Reusable Question Bank',
    shortLabel: 'Question Bank',
    purpose:
      'Maintain a shared, searchable library of vetted questions organized by subject and topic for instant reuse across assessments.',
    capabilities: [
      'Add new multiple-choice, true/false, identification, or short-answer questions directly.',
      'Search by keyword or filter by subject to find existing items quickly.',
      'Insert any banked question straight into an active editable assessment.',
    ],
    basicSteps: [
      'Click Add Bank Question to store a new reusable item.',
      'Select your target assessment in the Insert Target dropdown.',
      'Click Insert into Assessment on any question to add it immediately.',
    ],
    steps: [
      {
        id: 'bnk-controls',
        title: 'Filter & Choose Target Assessment',
        description:
          'Search by topic or subject, and pick which active assessment will receive questions you insert.',
        targetSelector: '[data-tour="bank-controls"]',
        preferredPlacement: 'bottom',
      },
      {
        id: 'bnk-list',
        title: 'Insert Saved Questions',
        description:
          'Review each item’s prompt, options, and answer key, then click Insert into Assessment to copy it directly into your draft.',
        targetSelector: '[data-tour="bank-list"]',
        preferredPlacement: 'top',
      },
    ],
  },
};

export const FEATURE_ORDER: FeatureTutorialId[] = [
  'dashboard',
  'new_assessment',
  'builder',
  'pptx',
  'formatter',
  'collab',
  'templates',
  'bank',
];
