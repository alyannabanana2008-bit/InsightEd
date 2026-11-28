import { GoogleGenAI, Type } from '@google/genai';

export type AiAssistMode =
  | 'generate_questions'
  | 'suggest_options'
  | 'draft_instructions'
  | 'suggest_format'
  | 'generate_rubric'
  | 'organize_by_topic';

export interface AiAssistRequest {
  mode: AiAssistMode;
  subject?: string;
  gradeLevel?: string;
  assessmentType?: string;
  topic?: string;
  sourceMaterial?: string;
  questionType?: 'multiple_choice' | 'true_false' | 'identification' | 'short_answer';
  count?: number;
  promptText?: string;
  existingQuestions?: { id: string; prompt: string; topicTag?: string }[];
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to use AI drafting.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function runAiAssist(payload: AiAssistRequest): Promise<unknown> {
  const ai = getClient();
  const model = 'gemini-4-hydrogen';

  switch (payload.mode) {
    case 'generate_questions': {
      const count = Math.min(Math.max(payload.count || 3, 1), 8);
      const qType = payload.questionType || 'multiple_choice';
      const response = await ai.models.generateContent({
        model,
        contents: `Create ${count} classroom ${qType.replace('_', ' ')} assessment questions for ${payload.gradeLevel || 'High School'} ${payload.subject || 'General Studies'}.
Topic: ${payload.topic || 'General topic'}
Reference material: ${payload.sourceMaterial || 'Use standard curriculum knowledge for this grade level.'}
Rules:
- For multiple_choice, always provide 4 plausible options and set correctAnswer to the exact text of the right option.
- For true_false, provide ["True", "False"] as options and set correctAnswer to "True" or "False".
- For identification or short_answer, leave options as an empty array [] and provide a concise correctAnswer.
- Assign reasonable point values (1 to 3) and a concise topicTag.`,
        config: {
          systemInstruction:
            'You are an expert curriculum designer assisting teachers with clear, grade-appropriate classroom assessments.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctAnswer: { type: Type.STRING },
                    points: { type: Type.INTEGER },
                    topicTag: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      return JSON.parse((response.text ?? '{"questions":[]}').trim());
    }

    case 'suggest_options': {
      const response = await ai.models.generateContent({
        model,
        contents: `Given this classroom question prompt in ${payload.subject || 'the subject'} (${payload.gradeLevel || 'Secondary'}):
"${payload.promptText || ''}"
Suggest 4 clear multiple-choice options (one accurate answer and three plausible, distinct distractors) and identify the exact correctAnswer string.`,
        config: {
          systemInstruction:
            'You write pedagogically sound multiple-choice options without obvious giveaways.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
          },
        },
      });
      return JSON.parse((response.text ?? '{"options":[],"correctAnswer":""}').trim());
    }

    case 'draft_instructions': {
      const response = await ai.models.generateContent({
        model,
        contents: `Write concise, supportive student-facing instructions for a ${payload.assessmentType || 'Quiz'} in ${payload.subject || 'Class'} (${payload.gradeLevel || 'Grade 10'}) on "${payload.topic || 'the current unit'}". Include an overall instruction paragraph and a short section instruction.`,
        config: {
          systemInstruction:
            'Write clear, direct classroom assessment instructions in 2-3 sentences.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assessmentInstructions: { type: Type.STRING },
              sectionInstructions: { type: Type.STRING },
            },
          },
        },
      });
      return JSON.parse((response.text ?? '{}').trim());
    }

    case 'suggest_format': {
      const response = await ai.models.generateContent({
        model,
        contents: `Recommend an assessment format for teaching "${payload.topic || payload.sourceMaterial || 'Unit Topic'}" in ${payload.subject || 'Subject'} (${payload.gradeLevel || 'Grade 10'}). Suggest an assessmentType, recommended sections with item counts, and estimated classroom time.`,
        config: {
          systemInstruction:
            'Advise teachers on practical classroom assessment structures.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedType: { type: Type.STRING },
              estimatedMinutes: { type: Type.INTEGER },
              rationale: { type: Type.STRING },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    instructions: { type: Type.STRING },
                    suggestedItemCount: { type: Type.INTEGER },
                    questionMix: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      return JSON.parse((response.text ?? '{}').trim());
    }

    case 'generate_rubric': {
      const response = await ai.models.generateContent({
        model,
        contents: `Create an analytic grading rubric for this classroom performance task (${payload.gradeLevel || 'Grade 10'} ${payload.subject || ''}):
"${payload.promptText || payload.topic || 'Classroom performance task'}"
Provide 3 distinct evaluation criteria, each worth 10 points, with 4 proficiency levels (Exemplary: 10, Proficient: 8, Developing: 5, Beginning: 2).`,
        config: {
          systemInstruction:
            'Design clear, observable performance-task rubrics with concrete level descriptors.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              criteria: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    criterion: { type: Type.STRING },
                    maxPoints: { type: Type.INTEGER },
                    levels: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          points: { type: Type.INTEGER },
                          descriptor: { type: Type.STRING },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
      return JSON.parse((response.text ?? '{"criteria":[]}').trim());
    }

    case 'organize_by_topic': {
      const list = (payload.existingQuestions || [])
        .map((q) => `- [${q.id}] ${q.prompt}`)
        .join('\n');
      const response = await ai.models.generateContent({
        model,
        contents: `Group and tag these assessment questions by curriculum sub-topic so the teacher can organize them cleanly into sections:\n${list}`,
        config: {
          systemInstruction:
            'Categorize assessment items into concise sub-topic labels and logical section names.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assignments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionId: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    suggestedSection: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      return JSON.parse((response.text ?? '{"assignments":[]}').trim());
    }

    default:
      throw new Error(`Unsupported AI assist mode: ${payload.mode}`);
  }
}
