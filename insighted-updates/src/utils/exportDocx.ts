import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { FOOTER_LINES, HEADER_LINES } from '../config/schoolFormat';
import depedSeal from '../assets/images/deped_seal.png';
import schoolLogo from '../assets/images/cshs_logo.png';
import type { Assessment, DocumentSettings } from '../types/assessment';

function formatChoiceLabel(index: number, style: DocumentSettings['choiceStyle']): string {
  if (style === 'numeric') return `${index + 1}.`;
  const code = (style === 'alpha_lower' ? 97 : 65) + index;
  return `${String.fromCharCode(code)}.`;
}

async function image(url: string, width: number, height: number) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load a school logo.');
  return new ImageRun({ type: 'png', data: await res.arrayBuffer(), transformation: { width, height } });
}

async function schoolHeader() {
  return new Header({
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [await image(depedSeal, 58, 58)] }),
      ...HEADER_LINES.map(
        (line) =>
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: line.text, font: line.font, bold: line.bold, size: 20 })],
          })
      ),
      // Black line between the header and the paper
      new Paragraph({
        border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 4 } },
        spacing: { after: 160 },
        children: [],
      }),
    ],
  });
}

async function schoolFooter() {
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const line = { style: BorderStyle.SINGLE, size: 12, color: '000000' };
  const cell = (width: number, children: Paragraph[]) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: { top: line, bottom: none, left: none, right: none },
      children,
    });
  return new Footer({
    children: [
      new Table({
        width: { size: 9360, type: WidthType.DXA },
        columnWidths: [1500, 7860],
        borders: { top: line, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
        rows: [
          new TableRow({
            children: [
              cell(1500, [new Paragraph({ children: [await image(schoolLogo, 80, 76)] })]),
              cell(
                7860,
                FOOTER_LINES.map((text) => new Paragraph({ children: [new TextRun({ text, size: 18 })] }))
              ),
            ],
          }),
        ],
      }),
    ],
  });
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

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: assessment.title,
          bold: true,
          color: '000000',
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
          text: `${assessment.subject} · ${assessment.gradeLevel}${assessment.section ? ` (${assessment.section})` : ''} · ${assessment.schoolYear} · ${assessment.term} · ${assessment.assessmentType} · Teacher: ${teacherName}`,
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

  const answerKey: Paragraph[] = [];
  if (ds.showAnswerKeyPage) {
    answerKey.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [new TextRun({ text: `Teacher Answer Key — ${assessment.title}`, bold: true, size: fontHalfPt + 4 })],
      })
    );
    assessment.questions
      .slice()
      .sort((a, b) => a.order - b.order)
      .forEach((q, idx) => {
        answerKey.push(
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

  const page = {
    size: { width: 12240, height: 15840 }, // Letter
    margin: { top: marginTwips, right: marginTwips, bottom: marginTwips, left: marginTwips, header: 709, footer: 709 },
  };
  const column = ds.columns === 2 ? { count: 2, space: 480 } : undefined;

  const doc = new Document({
    styles: { default: { document: { run: { font: 'Arial' } } } },
    sections: [
      {
        properties: { page, column },
        headers: ds.showSchoolHeader ? { default: await schoolHeader() } : undefined,
        footers: ds.showSchoolHeader ? { default: await schoolFooter() } : undefined,
        children,
      },
      ...(answerKey.length
        ? [
            {
              properties: { page, column },
              // Explicitly empty, otherwise Word repeats the previous section's.
              headers: { default: new Header({ children: [new Paragraph({ children: [] })] }) },
              footers: { default: new Footer({ children: [new Paragraph({ children: [] })] }) },
              children: answerKey,
            },
          ]
        : []),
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
