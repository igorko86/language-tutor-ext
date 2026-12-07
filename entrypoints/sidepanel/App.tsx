import { useState } from 'react';
import { Readability } from '@mozilla/readability';
import { generateLesson, sendChatMessage, type LessonData } from '@/utils/aiTutor.ts';

export default function App() {
    const [level, setLevel] = useState<'A2' | 'B1' | 'B2'>('B1');
    const [articleTitle, setArticleTitle] = useState('');
    const [articleText, setArticleText] = useState('');
    const [lesson, setLesson] = useState<LessonData | null>(null);
    const [masteredWords, setMasteredWords] = useState<string[]>([]);

    const [messages, setMessages] = useState<{ role: 'user' | 'tutor'; text: string }[]>([]);
    const [input, setInput] = useState('');
    const [feedback, setFeedback] = useState<string | null>(null);
    const [hint, setHint] = useState<string>('');
    const [loading, setLoading] = useState(false);

    const handleStartLesson = async () => {
        setLoading(true);
        setLesson(null);
        setMasteredWords([]);
        setFeedback(null);

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) return;

            const [{ result: html }] = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: () => document.documentElement.outerHTML,
            });
            console.log('html', html);
            const doc = new DOMParser().parseFromString(html!, 'text/html');
            const parsed = new Readability(doc).parse();
            if (!parsed?.textContent) throw new Error('Не вдалося прочитати статтю');

            const cleanText = parsed.textContent.trim().slice(0, 6000);
            setArticleTitle(parsed.title || 'Стаття');
            setArticleText(cleanText);

            const generatedLesson = await generateLesson(cleanText, level);
            setLesson(generatedLesson);
            setMessages([
                { role: 'tutor', text: `${generatedLesson.scenario_intro}\n\n${generatedLesson.first_question}` },
            ]);
        } catch (err) {
            console.error(err);
            alert('Помилка при створенні уроку. Перевірте API-ключ у .env або спробуйте іншу сторінку.');
        } finally {
            setLoading(false);
        }
    };

    const handleSend = async () => {
        if (!input.trim() || !lesson || loading) return;

        const userMsg = input.trim();
        setInput('');
        const updatedHistory = [...messages, { role: 'user' as const, text: userMsg }];
        setMessages(updatedHistory);
        setLoading(true);

        try {
            const targetWords = lesson.vocabulary.map((v) => v.word);
            const replyData = await sendChatMessage(articleText, targetWords, messages, userMsg);

            if (replyData.used_words.length > 0) {
                setMasteredWords((prev) => Array.from(new Set([...prev, ...replyData.used_words])));
            }
            setFeedback(replyData.grammar_feedback);
            setHint(replyData.suggested_reply);
            setMessages([...updatedHistory, { role: 'tutor', text: replyData.tutor_reply }]);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: '14px', fontFamily: 'system-ui, sans-serif', fontSize: '14px' }}>
            <h3 style={{ margin: '0 0 10px' }}>AI Article Tutor</h3>

            {/* Вибір рівня та старт */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as 'A2' | 'B1' | 'B2')}
                    style={{ padding: '8px', borderRadius: '6px' }}
                >
                    <option value="A2">Рівень A2</option>
                    <option value="B1">Рівень B1</option>
                    <option value="B2">Рівень B2</option>
                </select>
                <button
                    onClick={handleStartLesson}
                    disabled={loading}
                    style={{
                        flex: 1,
                        padding: '8px 12px',
                        background: '#2563eb',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 600,
                    }}
                >
                    {loading && !lesson ? 'Готую урок...' : 'Вивчити цю сторінку'}
                </button>
            </div>

            {/* Словник уроку */}
            {lesson && (
                <>
                    <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', marginBottom: '12px', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontWeight: 600, marginBottom: '6px', fontSize: '12px', color: '#475569' }}>
                            Цільові слова ({masteredWords.length}/{lesson.vocabulary.length}):
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {lesson.vocabulary.map((item) => {
                                const isUsed = masteredWords.some((w) => w.toLowerCase() === item.word.toLowerCase());
                                return (
                                    <span
                                        key={item.word}
                                        title={`${item.translation} — "${item.context_sentence}"`}
                                        style={{
                                            padding: '4px 8px',
                                            borderRadius: '12px',
                                            fontSize: '12px',
                                            cursor: 'help',
                                            background: isUsed ? '#dcfce7' : '#e2e8f0',
                                            color: isUsed ? '#166534' : '#1e293b',
                                            textDecoration: isUsed ? 'line-through' : 'none',
                                            fontWeight: 500,
                                        }}
                                    >
                    {item.word} ({item.translation})
                  </span>
                                );
                            })}
                        </div>
                    </div>

                    {/* Граматичний фідбек */}
                    {feedback && (
                        <div style={{ background: '#fef9c3', borderLeft: '3px solid #eab308', padding: '8px', marginBottom: '10px', fontSize: '12px' }}>
                            <strong>Порада:</strong> {feedback}
                        </div>
                    )}

                    {/* Чат */}
                    <div style={{ height: '280px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px', marginBottom: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {messages.map((m, idx) => (
                            <div
                                key={idx}
                                style={{
                                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                                    background: m.role === 'user' ? '#2563eb' : '#f1f5f9',
                                    color: m.role === 'user' ? '#fff' : '#0f172a',
                                    padding: '8px 12px',
                                    borderRadius: '12px',
                                    maxWidth: '85%',
                                    whiteSpace: 'pre-wrap',
                                }}
                            >
                                {m.text}
                            </div>
                        ))}
                        {loading && <div style={{ fontSize: '12px', color: '#64748b' }}>Тьютор друкує...</div>}
                    </div>

                    {/* Підказка */}
                    {hint && (
                        <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '6px' }}>
                            💡 Приклад відповіді: <em>{hint}</em>
                        </div>
                    )}

                    {/* Поле вводу */}
                    <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="Напишіть відповідь англійською..."
                            style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                        />
                        <button
                            onClick={handleSend}
                            disabled={loading}
                            style={{ padding: '8px 14px', background: '#0f172a', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                        >
                            →
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
