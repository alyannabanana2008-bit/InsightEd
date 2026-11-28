import PptxGenJS from 'pptxgenjs';
import type {
  Assessment,
  PresentationSettings,
  PresentationThemeId,
  QuestionItem,
} from '../types/assessment';

export interface PresentationThemeSpec {
  id: PresentationThemeId;
  name: string;
  description: string;
  bgHex: string;
  surfaceHex: string;
  accentHex: string;
  titleTextHex: string;
  bodyTextHex: string;
  mutedTextHex: string;
  borderHex: string;
}

export const PRESENTATION_THEMES: Record<PresentationThemeId, PresentationThemeSpec> = {
  editorial_ivory: {
    id: 'editorial_ivory',
    name: 'Academic Ivory',
    description: 'Clean white stage with cobalt header rules for bright classrooms.',
    bgHex: 'FFFFFF',
    surfaceHex: 'F8FAFC',
    accentHex: '2563EB',
    titleTextHex: '0F172A',
    bodyTextHex: '1E293B',
    mutedTextHex: '64748B',
    borderHex: 'E2E8F0',
  },
  midnight_slate: {
    id: 'midnight_slate',
    name: 'Midnight Lecture',
    description: 'Deep slate background ideal for darkened projector rooms.',
    bgHex: '0F172A',
    surfaceHex: '1E293B',
    accentHex: '38BDF8',
    titleTextHex: 'F8FAFC',
    bodyTextHex: 'E2E8F0',
    mutedTextHex: '94A3B8',
    borderHex: '334155',
  },
  sage_academic: {
    id: 'sage_academic',
    name: 'Botanical Sage',
    description: 'Soft mineral canvas paired with forest emerald accents.',
    bgHex: 'F7FAF8',
    surfaceHex: 'ECFDF5',
    accentHex: '047857',
    titleTextHex: '064E3B',
    bodyTextHex: '1F2937',
    mutedTextHex: '4B5563',
    borderHex: 'D1FAE5',
  },
  terracotta_classic: {
    id: 'terracotta_classic',
    name: 'Humanities Warm',
    description: 'Warm parchment ground with deep burgundy typographic rules.',
    bgHex: 'FDFBF7',
    surfaceHex: 'F5EFE6',
    accentHex: '9A3412',
    titleTextHex: '292524',
    bodyTextHex: '44403C',
    mutedTextHex: '78716C',
    borderHex: 'E7E5E4',
  },
};

export interface SlideModel {
  id: string;
  kind: 'title' | 'section' | 'questions' | 'answer_key';
  title: string;
  subtitle?: string;
  metaLine?: string;
  sectionTitle?: string;
  items?: { number: number; question: QuestionItem }[];
  answers?: { number: number; prompt: string; answer: string; points: number }[];
}

export function buildSlideDeckModel(
  assessment: Assessment,
  teacherName: string,
  settings: PresentationSettings
): SlideModel[] {
  const slides: SlideModel[] = [];

  const totalPoints = assessment.questions.reduce((acc, q) => acc + (q.points || 0), 0);

  slides.push({
    id: 'slide-title',
    kind: 'title',
    title: assessment.title,
    subtitle: assessment.topic || assessment.instructions,
    metaLine: settings.showTeacherAndSubjectOnTitle
      ? `${assessment.subject} · ${assessment.gradeLevel}${assessment.section ? ` (${assessment.section})` : ''} · ${teacherName}`
      : `${assessment.assessmentType} · ${assessment.questions.length} Items · ${totalPoints} pts`,
  });

  const sortedSections = [...assessment.sections].sort((a, b) => a.order - b.order);
  const perSlide = settings.questionsPerSlide || 1;
  let runningNumber = 1;

  for (const section of sortedSections) {
    const secQuestions = assessment.questions
      .filter((q) => q.sectionId === section.id)
      .sort((a, b) => a.order - b.order);

    if (secQuestions.length === 0) continue;

    if (settings.includeSectionDividers) {
      slides.push({
        id: `slide-sec-${section.id}`,
        kind: 'section',
        title: section.title,
        subtitle: section.instructions || `${secQuestions.length} assessment items`,
      });
    }

    for (let i = 0; i < secQuestions.length; i += perSlide) {
      const chunk = secQuestions.slice(i, i + perSlide).map((q) => ({
        number: runningNumber++,
        question: q,
      }));
      slides.push({
        id: `slide-q-${section.id}-${i}`,
        kind: 'questions',
        title: section.title,
        sectionTitle: section.title,
        items: chunk,
      });
    }
  }

  // Handle any unsectioned questions safely
  const knownSecIds = new Set(sortedSections.map((s) => s.id));
  const orphanQuestions = assessment.questions
    .filter((q) => !knownSecIds.has(q.sectionId))
    .sort((a, b) => a.order - b.order);
  for (let i = 0; i < orphanQuestions.length; i += perSlide) {
    const chunk = orphanQuestions.slice(i, i + perSlide).map((q) => ({
      number: runningNumber++,
      question: q,
    }));
    slides.push({
      id: `slide-q-orphan-${i}`,
      kind: 'questions',
      title: assessment.title,
      sectionTitle: assessment.title,
      items: chunk,
    });
  }

  if (settings.includeAnswerRevealSlides) {
    const keyedItems = assessment.questions
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((q, idx) => ({
        number: idx + 1,
        prompt: q.prompt,
        answer: q.correctAnswer,
        points: q.points,
      }))
      .filter((item) => item.answer && item.answer.trim().length > 0);

    const answersPerSlide = 5;
    for (let i = 0; i < keyedItems.length; i += answersPerSlide) {
      slides.push({
        id: `slide-ans-${i}`,
        kind: 'answer_key',
        title: 'Answer Key & Verification',
        subtitle: `${assessment.title}`,
        answers: keyedItems.slice(i, i + answersPerSlide),
      });
    }
  }

  return slides;
}

async function resolveImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportAssessmentToPptx(
  assessment: Assessment,
  teacherName: string,
  settings: PresentationSettings
): Promise<string> {
  const theme = PRESENTATION_THEMES[settings.theme] || PRESENTATION_THEMES.editorial_ivory;
  const slideModels = buildSlideDeckModel(assessment, teacherName, settings);

  const pptx = new PptxGenJS();
  pptx.layout = settings.slideAspect === '4x3' ? 'LAYOUT_4x3' : 'LAYOUT_16x9';
  pptx.author = teacherName;
  pptx.company = assessment.documentSettings.schoolName || 'InsightED';
  pptx.subject = assessment.subject;
  pptx.title = assessment.title;

  const slideW = settings.slideAspect === '4x3' ? 10 : 13.333;
  const slideH = settings.slideAspect === '4x3' ? 7.5 : 7.5;

  const choiceLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

  for (let sIdx = 0; sIdx < slideModels.length; sIdx++) {
    const model = slideModels[sIdx];
    const slide = pptx.addSlide();
    slide.background = { color: theme.bgHex };

    if (model.kind === 'title') {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.7,
        y: 1.5,
        w: 1.1,
        h: 0.08,
        fill: { color: theme.accentHex },
      });

      slide.addText(assessment.assessmentType.toUpperCase(), {
        x: 0.7,
        y: 1.75,
        w: slideW - 1.4,
        h: 0.4,
        fontFace: 'Plus Jakarta Sans',
        fontSize: 13,
        bold: true,
        color: theme.accentHex,
      });

      slide.addText(model.title, {
        x: 0.7,
        y: 2.25,
        w: slideW - 1.4,
        h: 1.8,
        fontFace: 'Plus Jakarta Sans',
        fontSize: 34,
        bold: true,
        color: theme.titleTextHex,
        valign: 'top',
      });

      if (model.subtitle) {
        slide.addText(model.subtitle, {
          x: 0.7,
          y: 4.15,
          w: slideW - 1.8,
          h: 1.0,
          fontFace: 'DM Sans',
          fontSize: 16,
          color: theme.mutedTextHex,
          valign: 'top',
        });
      }

      if (model.metaLine) {
        slide.addText(model.metaLine, {
          x: 0.7,
          y: slideH - 1.1,
          w: slideW - 1.4,
          h: 0.45,
          fontFace: 'DM Sans',
          fontSize: 13,
          color: theme.bodyTextHex,
        });
      }
    } else if (model.kind === 'section') {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 0.22,
        h: slideH,
        fill: { color: theme.accentHex },
      });

      slide.addText('SECTION', {
        x: 1.0,
        y: 2.4,
        w: slideW - 2.0,
        h: 0.35,
        fontFace: 'IBM Plex Mono',
        fontSize: 12,
        bold: true,
        color: theme.accentHex,
      });

      slide.addText(model.title, {
        x: 1.0,
        y: 2.85,
        w: slideW - 2.0,
        h: 1.1,
        fontFace: 'Plus Jakarta Sans',
        fontSize: 30,
        bold: true,
        color: theme.titleTextHex,
      });

      if (model.subtitle) {
        slide.addText(model.subtitle, {
          x: 1.0,
          y: 4.05,
          w: slideW - 2.0,
          h: 1.0,
          fontFace: 'DM Sans',
          fontSize: 16,
          color: theme.mutedTextHex,
        });
      }
    } else if (model.kind === 'questions' && model.items) {
      // Top bar
      slide.addText(model.sectionTitle || assessment.title, {
        x: 0.65,
        y: 0.38,
        w: slideW - 2.2,
        h: 0.35,
        fontFace: 'Plus Jakarta Sans',
        fontSize: 12,
        bold: true,
        color: theme.accentHex,
      });

      slide.addShape(pptx.ShapeType.line, {
        x: 0.65,
        y: 0.8,
        w: slideW - 1.3,
        h: 0,
        line: { color: theme.borderHex, width: 1 },
      });

      const count = model.items.length;
      const availableH = slideH - 1.5;
      const blockH = availableH / count;

      for (let i = 0; i < count; i++) {
        const { number, question } = model.items[i];
        const topY = 0.98 + i * blockH;
        const hasImage = Boolean(question.imageUrl) && count === 1;
        const textW = hasImage ? slideW - 5.2 : slideW - 1.3;

        const ptsLabel = settings.includePointsLabel
          ? `  [${question.points} ${question.points === 1 ? 'pt' : 'pts'}]`
          : '';

        slide.addText(`${number}. ${question.prompt}${ptsLabel}`, {
          x: 0.65,
          y: topY,
          w: textW,
          h: count === 1 ? 1.6 : count === 2 ? 1.15 : 0.85,
          fontFace: 'DM Sans',
          fontSize: count === 1 ? 20 : count === 2 ? 15 : 12.5,
          bold: true,
          color: theme.titleTextHex,
          valign: 'top',
        });

        if (question.options && question.options.length > 0) {
          const optsTop = topY + (count === 1 ? 1.75 : count === 2 ? 1.2 : 0.9);
          const optText = question.options
            .map((opt, idx) => `${choiceLetters[idx] || idx + 1}.  ${opt}`)
            .join('\n');

          slide.addText(optText, {
            x: 0.9,
            y: optsTop,
            w: textW - 0.3,
            h: blockH - (optsTop - topY) - 0.1,
            fontFace: 'DM Sans',
            fontSize: count === 1 ? 17 : count === 2 ? 13 : 11,
            color: theme.bodyTextHex,
            valign: 'top',
            lineSpacingMultiple: 1.25,
          });
        } else if (question.type === 'performance_task' && question.rubricCriteria?.length) {
          const rubricLines = question.rubricCriteria
            .map((c) => `• ${c.criterion} (${c.maxPoints} pts)`)
            .join('\n');
          slide.addText(`Evaluation Criteria:\n${rubricLines}`, {
            x: 0.9,
            y: topY + 1.8,
            w: textW - 0.3,
            h: 2.5,
            fontFace: 'DM Sans',
            fontSize: 15,
            color: theme.bodyTextHex,
            valign: 'top',
          });
        }

        if (hasImage && question.imageUrl) {
          const imgData = await resolveImageAsDataUrl(question.imageUrl);
          if (imgData) {
            slide.addImage({
              data: imgData,
              x: slideW - 4.2,
              y: 1.15,
              w: 3.55,
              h: 2.8,
              sizing: { type: 'contain', w: 3.55, h: 2.8 },
            });
          }
        }
      }
    } else if (model.kind === 'answer_key' && model.answers) {
      slide.addText('ANSWER KEY', {
        x: 0.65,
        y: 0.38,
        w: 4,
        h: 0.3,
        fontFace: 'IBM Plex Mono',
        fontSize: 11,
        bold: true,
        color: theme.accentHex,
      });

      slide.addText(model.title, {
        x: 0.65,
        y: 0.72,
        w: slideW - 1.3,
        h: 0.55,
        fontFace: 'Plus Jakarta Sans',
        fontSize: 22,
        bold: true,
        color: theme.titleTextHex,
      });

      const rows = model.answers.map((a) => [
        { text: `#${a.number}`, options: { bold: true, color: theme.accentHex } },
        { text: a.prompt.slice(0, 85) + (a.prompt.length > 85 ? '…' : ''), options: { color: theme.bodyTextHex } },
        { text: a.answer, options: { bold: true, color: theme.titleTextHex } },
        { text: `${a.points} pt${a.points === 1 ? '' : 's'}`, options: { color: theme.mutedTextHex } },
      ]);

      slide.addTable(
        [
          [
            { text: 'Item', options: { bold: true, fill: { color: theme.surfaceHex }, color: theme.titleTextHex } },
            { text: 'Question Summary', options: { bold: true, fill: { color: theme.surfaceHex }, color: theme.titleTextHex } },
            { text: 'Answer Key', options: { bold: true, fill: { color: theme.surfaceHex }, color: theme.titleTextHex } },
            { text: 'Pts', options: { bold: true, fill: { color: theme.surfaceHex }, color: theme.titleTextHex } },
          ],
          ...rows,
        ],
        {
          x: 0.65,
          y: 1.45,
          w: slideW - 1.3,
          colW: [0.8, slideW - 5.1, 2.2, 0.8],
          border: { pt: 0.5, color: theme.borderHex },
          fontFace: 'DM Sans',
          fontSize: 12,
          margin: 0.08,
        }
      );
    }

    // Slide footer
    if (model.kind !== 'title') {
      slide.addText(settings.footerText || assessment.title, {
        x: 0.65,
        y: slideH - 0.45,
        w: slideW - 2.0,
        h: 0.28,
        fontFace: 'DM Sans',
        fontSize: 9.5,
        color: theme.mutedTextHex,
      });
      slide.addText(`${sIdx + 1} / ${slideModels.length}`, {
        x: slideW - 1.4,
        y: slideH - 0.45,
        w: 0.75,
        h: 0.28,
        align: 'right',
        fontFace: 'IBM Plex Mono',
        fontSize: 9.5,
        color: theme.mutedTextHex,
      });
    }
  }

  const safeName = assessment.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const fileName = `${safeName || 'assessment'}-insighted.pptx`;
  await pptx.writeFile({ fileName });
  return fileName;
}
