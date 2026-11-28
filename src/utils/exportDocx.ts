import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { Assessment, DocumentSettings } from '../types/assessment';

function formatChoiceLabel(index: number, style: DocumentSettings['choiceStyle']): string {
  if (style === 'numeric') return `${index + 1}.`;
  const code = (style === 'alpha_lower' ? 97 : 65) + index;
  return `${String.fromCharCode(code)}.`;
}

export async function exportAssessmentToDocx(
  assessment: Assessment,
  teacherName: string
): Promise<string> {
  const ds = assessment.documentSettings;
  const marginMap = { compact: 720, standard: 1080, wide: 1440 };
  const marginTwips = marginMap[ds.marginSize] || 1080;
  const fontHalfPt = ds.fontSize * 2;

  const children: (Paragraph | Table)[] = [];

  if (ds.showSchoolHeader) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: (ds.schoolName || 'Oakhaven Academy').toUpperCase(),
            bold: true,
            size: fontHalfPt + 4,
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: assessment.title,
          bold: true,
          size: fontHalfPt + 8,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `${assessment.subject} · ${assessment.gradeLevel}${assessment.section ? ` (${assessment.section})` : ''} · ${assessment.assessmentType} · Teacher: ${teacherName}`,
          size: fontHalfPt - 2,
          color: '475569',
        }),
      ],
    })
  );

  if (ds.showStudentFields && ds.studentFields.length > 0) {
    const half = Math.ceil(ds.studentFields.length / 2);
    const rows: TableRow[] = [];
    for (let i = 0; i < half; i++) {
      const leftField = ds.studentFields[i];
      const rightField = ds.studentFields[i + half];
      rows.push(
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              },
              children: [
                new Paragraph({
                  spacing: { before: 60, after: 60 },
                  children: [new TextRun({ text: `  ${leftField}: ___________________________`, size: fontHalfPt - 2 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              },
              children: [
                new Paragraph({
                  spacing: { before: 60, after: 60 },
                  children: [
                    new TextRun({
                      text: rightField ? `  ${rightField}: ___________________________` : '',
                      size: fontHalfPt - 2,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    }
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows,
      })
    );
    children.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
  }

  if (assessment.instructions) {
    children.push(
      new Paragraph({
        spacing: { after: 180 },
        children: [
          new TextRun({ text: 'General Instructions: ', bold: true, size: fontHalfPt }),
          new TextRun({ text: assessment.instructions, size: fontHalfPt }),
        ],
      })
    );
  }

  const sortedSections = [...assessment.sections].sort((a, b) => a.order - b.order);
  const spaceAfterQ = ds.spacing === 'tight' ? 100 : ds.spacing === 'airy' ? 240 : 160;
  let runningNum = 1;

  for (const sec of sortedSections) {
    const secQs = assessment.questions
      .filter((q) => q.sectionId === sec.id)
      .sort((a, b) => a.order - b.order);
    if (secQs.length === 0) continue;

    children.push(
      new Paragraph({
        spacing: { before: 160, after: 80 },
        children: [new TextRun({ text: sec.title, bold: true, size: fontHalfPt + 2 })],
      })
    );
    if (sec.instructions) {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: sec.instructions, italics: true, size: fontHalfPt - 1, color: '475569' })],
        })
      );
    }

    for (const q of secQs) {
      const prefix = ds.autoNumbering ? `${runningNum++}. ` : '';
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({ text: `${prefix}${q.prompt} `, bold: true, size: fontHalfPt }),
            new TextRun({ text: `(${q.points} pt${q.points === 1 ? '' : 's'})`, size: fontHalfPt - 2, color: '64748B' }),
          ],
        })
      );

      if (q.options && q.options.length > 0) {
        for (let oi = 0; oi < q.options.length; oi++) {
          children.push(
            new Paragraph({
              indent: { left: 360 },
              spacing: { after: oi === q.options.length - 1 ? spaceAfterQ : 30 },
              children: [
                new TextRun({
                  text: `${formatChoiceLabel(oi, ds.choiceStyle)} ${q.options[oi]}`,
                  size: fontHalfPt,
                }),
              ],
            })
          );
        }
      } else if (q.type === 'performance_task' && q.rubricCriteria?.length) {
        const rubricRows: TableRow[] = [
          new TableRow({
            children: ['Criterion', 'Max Pts', 'Exemplary', 'Proficient', 'Developing'].map(
              (hdr) =>
                new TableCell({
                  children: [new Paragraph({ children: [new TextRun({ text: hdr, bold: true, size: fontHalfPt - 2 })] })],
                })
            ),
          }),
          ...q.rubricCriteria.map(
            (c) =>
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: c.criterion, bold: true, size: fontHalfPt - 2 })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `${c.maxPoints}`, size: fontHalfPt - 2 })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: c.levels[0]?.descriptor || '', size: fontHalfPt - 3 })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: c.levels[1]?.descriptor || '', size: fontHalfPt - 3 })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: c.levels[2]?.descriptor || '', size: fontHalfPt - 3 })] })] }),
                ],
              })
          ),
        ];
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: rubricRows,
          })
        );
        children.push(new Paragraph({ spacing: { after: spaceAfterQ }, children: [] }));
      } else {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { after: spaceAfterQ },
            children: [new TextRun({ text: 'Answer: __________________________________________', size: fontHalfPt, color: '64748B' })],
          })
        );
      }
    }
  }

  if (ds.showAnswerKeyPage) {
    children.push(
      new Paragraph({
        pageBreakBefore: true,
        spacing: { after: 120 },
        children: [new TextRun({ text: `Teacher Answer Key — ${assessment.title}`, bold: true, size: fontHalfPt + 4 })],
      })
    );
    assessment.questions
      .slice()
      .sort((a, b) => a.order - b.order)
      .forEach((q, idx) => {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `${idx + 1}. `, bold: true, size: fontHalfPt }),
              new TextRun({ text: q.correctAnswer || '(Open response)', size: fontHalfPt }),
            ],
          })
        );
      });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: marginTwips,
              right: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
            },
          },
          column: ds.columns === 2 ? { count: 2, space: 480 } : undefined,
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const safeName = assessment.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const fileName = `${safeName || 'assessment'}-insighted.docx`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return fileName;
}
