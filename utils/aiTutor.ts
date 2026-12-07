import { GoogleGenAI, Type } from '@google/genai';

function getAiClient() {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error('Не знайдено VITE_GEMINI_API_KEY у файлі .env');
    }
    return new GoogleGenAI({ apiKey });
}

// Список моделей по пріоритету: якщо перша перевантажена (503), пробуємо наступну
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'];

async function generateWithFallback(prompt: string, schema: any) {
    const ai = getAiClient();
    let lastError: any;

    for (const modelName of MODELS) {
        try {
            const response = await ai.models.generateContent({
                model: modelName,
                contents: prompt,
                config: {
                    responseMimeType: 'application/json',
                    responseSchema: schema,
                },
            });
            return JSON.parse(response.text!);
        } catch (err: any) {
            lastError = err;
            // Якщо модель перевантажена (503) або не знайдена (404), йдемо до наступної
            if (err?.status === 503 || err?.status === 404 || String(err).includes('503')) {
                console.warn(`Модель ${modelName} недоступна, переключаюсь на резервну...`);
                continue;
            }
            throw err;
        }
    }
    throw lastError;
}

export interface LessonData {
    vocabulary: {
        word: string;
        translation: string;
        context_sentence: string;
    }[];
    scenario_intro: string;
    first_question: string;
}

export interface ChatTurnResponse {
    tutor_reply: string;
    used_words: string[];
    grammar_feedback: string | null;
    suggested_reply: string;
}

export async function generateLesson(articleText: string, level: string): Promise<LessonData> {
    const prompt = `
    You are an expert English language tutor. Analyze the following article and prepare an interactive speaking/writing lesson for a student at CEFR level ${level}.
    1. Select 5 useful words or idioms directly from the text that match level ${level}. Provide their Ukrainian translation and the exact sentence from the text where they appear.
    2. Write a short, engaging 1-sentence intro in English setting up a discussion about the article.
    3. Ask an interesting opening question about the article that encourages the student to use at least one of the selected words.

    Article text:
    ${articleText}
  `;

    const schema = {
        type: Type.OBJECT,
        properties: {
            vocabulary: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        word: { type: Type.STRING },
                        translation: { type: Type.STRING },
                        context_sentence: { type: Type.STRING },
                    },
                    required: ['word', 'translation', 'context_sentence'],
                },
            },
            scenario_intro: { type: Type.STRING },
            first_question: { type: Type.STRING },
        },
        required: ['vocabulary', 'scenario_intro', 'first_question'],
    };

    return generateWithFallback(prompt, schema);
}

export async function sendChatMessage(
    articleText: string,
    targetWords: string[],
    chatHistory: { role: 'user' | 'tutor'; text: string }[],
    userMessage: string
): Promise<ChatTurnResponse> {
    const prompt = `
    You are an English tutor discussing an article with a student.
    Target vocabulary to practice: ${targetWords.join(', ')}.
    Article context: ${articleText.slice(0, 3000)}

    Conversation history:
    ${chatHistory.map((m) => `${m.role}: ${m.text}`).join('\n')}
    Student's new message: "${userMessage}"

    Tasks:
    1. Check if the student used any of the target vocabulary words (even in a different grammatical form, e.g., past tense or plural). List the base words from the target list in 'used_words'.
    2. If the student made a noticeable grammar or vocabulary mistake, explain it briefly in Ukrainian in 'grammar_feedback'. Otherwise return null.
    3. Reply naturally in English ('tutor_reply'), reacting to their thought and asking a follow-up question to keep the discussion going and nudge them to use remaining target words.
    4. Provide one good example response ('suggested_reply') in English that uses one of the remaining unused target words.
  `;

    const schema = {
        type: Type.OBJECT,
        properties: {
            tutor_reply: { type: Type.STRING },
            used_words: { type: Type.ARRAY, items: { type: Type.STRING } },
            grammar_feedback: { type: Type.STRING, nullable: true },
            suggested_reply: { type: Type.STRING },
        },
        required: ['tutor_reply', 'used_words', 'suggested_reply'],
    };

    return generateWithFallback(prompt, schema);
}
