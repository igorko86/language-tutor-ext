const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export interface VocabularyItem {
    word: string;
    translation: string;
    context_sentence: string;
}

export interface LessonData {
    vocabulary: VocabularyItem[];
    scenario_intro: string;
    first_question: string;
}

export interface ChatMessage {
    role: 'user' | 'tutor';
    text: string;
}

export interface ChatTurnResponse {
    tutor_reply: string;
    used_words: string[];
    grammar_feedback: string | null;
    suggested_reply: string;
}

export async function generateLesson(articleText: string, level: string): Promise<LessonData> {
    const res = await fetch(`${API_URL}/api/ai`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'generateLesson',
            articleText,
            level,
        }),
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to generate lesson (${res.status}): ${errorText}`);
    }

    return (await res.json()) as LessonData;
}

export async function sendChatMessage(
    articleText: string,
    targetWords: string[],
    chatHistory: ChatMessage[],
    userMessage: string
): Promise<ChatTurnResponse> {
    const res = await fetch(`${API_URL}/api/ai`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'chat',
            articleText,
            targetWords,
            chatHistory,
            userMessage,
        }),
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to send chat message (${res.status}): ${errorText}`);
    }

    return (await res.json()) as ChatTurnResponse;
}