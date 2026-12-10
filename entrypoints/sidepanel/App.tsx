import { useState, useEffect } from 'react';
import { Readability } from '@mozilla/readability';
import { generateLesson, sendChatMessage, type LessonData } from '../../utils/aiTutor';
import { speakText, startListening } from '../../utils/speech';
import { getSavedWords, saveWordToStorage, removeWordFromStorage, type SavedWord } from '../../utils/storage';

export default function App() {
    const [level, setLevel] = useState<'A2' | 'B1' | 'B2'>('B1');
    const [customText, setCustomText] = useState('');
    const [articleText, setArticleText] = useState('');
    const [lesson, setLesson] = useState<LessonData | null>(null);
    const [selectedWord, setSelectedWord] = useState<LessonData['vocabulary'][0] | null>(null);
    const [masteredWords, setMasteredWords] = useState<string[]>([]);

    const [messages, setMessages] = useState<{ role: 'user' | 'tutor'; text: string }[]>([]);
    const [input, setInput] = useState('');
    const [feedback, setFeedback] = useState<string | null>(null);
    const [hint, setHint] = useState<string>('');
    const [showHint, setShowHint] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isListening, setIsListening] = useState(false);

    const [activeTab, setActiveTab] = useState<'lesson' | 'vocab'>('lesson');
    const [savedWords, setSavedWords] = useState<SavedWord[]>([]);

    useEffect(() => {
        getSavedWords().then(setSavedWords);
    }, []);

    const handleStartLesson = async () => {
        setLoading(true);
        setLesson(null);
        setSelectedWord(null);
        setMasteredWords([]);
        setFeedback(null);
        setShowHint(false);

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) return;

            const results = await chrome.scripting.executeScript<[], { html: string; selectedText: string }>({
                target: { tabId: tab.id },
                func: () => ({
                    html: document.documentElement.outerHTML,
                    selectedText: window.getSelection()?.toString() || '',
                }),
            });

            const pageData = results[0]?.result;
            const html = pageData?.html;
            const selectedText = pageData?.selectedText?.trim() || '';

            if (typeof html !== 'string' || !html) {
                throw new Error('Не вдалося отримати HTML сторінки');
            }

            const doc = new DOMParser().parseFromString(html, 'text/html');
            const parsed = new Readability(doc).parse();
            const extractedArticleText = parsed?.textContent ? parsed.textContent.trim() : '';

            const finalSourceText = (customText.trim() || selectedText || extractedArticleText).slice(0, 6000);

            if (!finalSourceText) {
                throw new Error('Не вдалося отримати текст для уроку');
            }

            setArticleText(finalSourceText);

            const generatedLesson = await generateLesson(finalSourceText, level);
            setLesson(generatedLesson);

            const firstMsg = `${generatedLesson.scenario_intro}\n\n${generatedLesson.first_question}`;
            setMessages([{ role: 'tutor', text: firstMsg }]);
            speakText(generatedLesson.first_question);
        } catch (err) {
            console.error(err);
            alert('Помилка при створенні уроку. Спробуйте ще раз.');
        } finally {
            setLoading(false);
        }
    };

    const handleSend = async (overrideText?: string) => {
        const textToSend = (overrideText ?? input).trim();
        if (!textToSend || !lesson || loading) return;

        setInput('');
        setShowHint(false);
        const updatedHistory = [...messages, { role: 'user' as const, text: textToSend }];
        setMessages(updatedHistory);
        setLoading(true);

        try {
            const targetWords = lesson.vocabulary.map((v) => v.word);
            const replyData = await sendChatMessage(articleText, targetWords, messages, textToSend);

            if (replyData.used_words.length > 0) {
                setMasteredWords((prev) => Array.from(new Set([...prev, ...replyData.used_words])));
                for (const usedWord of replyData.used_words) {
                    const vocabObj = lesson.vocabulary.find(
                        (v) => v.word.toLowerCase() === usedWord.toLowerCase()
                    );
                    if (vocabObj) {
                        const updatedList = await saveWordToStorage(vocabObj);
                        setSavedWords(updatedList);
                    }
                }
            }
            setFeedback(replyData.grammar_feedback);
            setHint(replyData.suggested_reply);
            setMessages([...updatedHistory, { role: 'tutor', text: replyData.tutor_reply }]);
            speakText(replyData.tutor_reply);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleMicClick = () => {
        if (isListening) return;
        setIsListening(true);
        startListening(
            (transcript) => {
                setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
            },
            () => setIsListening(false),
            (err) => {
                console.warn('Speech error:', err);
                setIsListening(false);
                if (err === 'not-allowed') {
                    chrome.tabs.create({ url: chrome.runtime.getURL('/mic-permission.html') });
                }
            }
        );
    };

    const isLessonComplete = lesson && masteredWords.length === lesson.vocabulary.length;
    return (
        <div style={{ padding: '14px', fontFamily: 'system-ui, sans-serif', fontSize: '14px', color: '#0f172a' }}>
            <h3 style={{ margin: '0 0 10px' }}>AI Article Tutor</h3>

            {/* Перемикач вкладок */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}>
                <button
                    onClick={() => setActiveTab('lesson')}
                    style={{
                        flex: 1,
                        padding: '6px',
                        borderRadius: '6px',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 600,
                        background: activeTab === 'lesson' ? '#0f172a' : '#f1f5f9',
                        color: activeTab === 'lesson' ? '#fff' : '#475569',
                    }}
                >
                    📖 Урок
                </button>
                <button
                    onClick={() => setActiveTab('vocab')}
                    style={{
                        flex: 1,
                        padding: '6px',
                        borderRadius: '6px',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 600,
                        background: activeTab === 'vocab' ? '#0f172a' : '#f1f5f9',
                        color: activeTab === 'vocab' ? '#fff' : '#475569',
                    }}
                >
                    🗂 Мій словник ({savedWords.length})
                </button>
            </div>

            {activeTab === 'vocab' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {savedWords.length === 0 ? (
                            <p style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', marginTop: '20px' }}>
                                Тут з'являться слова, які ви успішно використаєте в діалогах.
                            </p>
                        ) : (
                            savedWords.map((item) => (
                                <div key={item.word} style={{ padding: '10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <strong>{item.word}</strong> — <span style={{ color: '#475569' }}>{item.translation}</span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button onClick={() => speakText(item.word)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🔊</button>
                                            <button
                                                onClick={async () => setSavedWords(await removeWordFromStorage(item.word))}
                                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444' }}
                                                title="Видалити"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    </div>
                                    <div style={{ fontSize: '12px', color: '#64748b', fontStyle: 'italic', marginTop: '4px' }}>
                                        "{item.context_sentence}"
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                ) : (
                    <>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <select
                                    value={level}
                                    onChange={(e) => setLevel(e.target.value as 'A2' | 'B1' | 'B2')}
                                    style={{ padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                >
                                    <option value="A2">A2 (Elementary)</option>
                                    <option value="B1">B1 (Intermediate)</option>
                                    <option value="B2">B2 (Upper-Int)</option>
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
                            <textarea
                                value={customText}
                                onChange={(e) => setCustomText(e.target.value)}
                                placeholder="Введіть свій текст або залиште порожнім для використання статті/виділення..."
                                rows={3}
                                style={{
                                    width: '100%',
                                    padding: '8px',
                                    borderRadius: '6px',
                                    border: '1px solid #cbd5e1',
                                    resize: 'vertical',
                                    fontSize: '13px',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>

                        {lesson && (
                            <>
                                <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', marginBottom: '10px', border: '1px solid #e2e8f0' }}>
                                    <div style={{ fontWeight: 600, marginBottom: '6px', fontSize: '12px', color: '#475569' }}>
                                        Клікніть на слово для контексту ({masteredWords.length}/{lesson.vocabulary.length}):
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                        {lesson.vocabulary.map((item) => {
                                            const isUsed = masteredWords.some((w) => w.toLowerCase() === item.word.toLowerCase());
                                            return (
                                                <button
                                                    key={item.word}
                                                    onClick={() => {
                                                        setSelectedWord(item);
                                                        speakText(item.word);
                                                    }}
                                                    style={{
                                                        padding: '4px 10px',
                                                        borderRadius: '14px',
                                                        fontSize: '12px',
                                                        border: selectedWord?.word === item.word ? '1px solid #2563eb' : '1px solid transparent',
                                                        cursor: 'pointer',
                                                        background: isUsed ? '#dcfce7' : '#e2e8f0',
                                                        color: isUsed ? '#166534' : '#1e293b',
                                                        textDecoration: isUsed ? 'line-through' : 'none',
                                                        fontWeight: 500,
                                                    }}
                                                >
                                                    {item.word}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {selectedWord && (
                                        <div style={{ marginTop: '8px', padding: '8px', background: '#fff', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <strong>{selectedWord.word} — {selectedWord.translation}</strong>
                                                <button onClick={() => speakText(selectedWord.word)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🔊</button>
                                            </div>
                                            <div style={{ color: '#475569', fontStyle: 'italic', marginTop: '4px' }}>
                                                "{selectedWord.context_sentence}"
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {isLessonComplete && (
                                    <div style={{ background: '#dcfce7', color: '#166534', padding: '10px', borderRadius: '8px', marginBottom: '10px', fontWeight: 600, fontSize: '13px', textAlign: 'center' }}>
                                        🎉 Вітаю! Ви успішно використали всі слова зі статті!
                                    </div>
                                )}

                                {feedback && (
                                    <div style={{ background: '#fef9c3', borderLeft: '3px solid #eab308', padding: '8px', marginBottom: '10px', fontSize: '12px' }}>
                                        <strong>Порада:</strong> {feedback}
                                    </div>
                                )}

                                <div style={{ height: '250px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px', marginBottom: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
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
                                            <div>{m.text}</div>
                                            {m.role === 'tutor' && (
                                                <button
                                                    onClick={() => speakText(m.text)}
                                                    title="Прослухати ще раз"
                                                    style={{ marginTop: '4px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', padding: 0, opacity: 0.7 }}
                                                >
                                                    🔊 Озвучити
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    {loading && <div style={{ fontSize: '12px', color: '#64748b' }}>Тьютор думає...</div>}
                                </div>

                                {hint && (
                                    <div style={{ marginBottom: '8px', fontSize: '12px' }}>
                                        {!showHint ? (
                                            <button
                                                onClick={() => setShowHint(true)}
                                                style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', padding: 0, textDecoration: 'underline', fontSize: '12px' }}
                                            >
                                                💡 Не знаю, що відповісти (показати підказку)
                                            </button>
                                        ) : (
                                            <div style={{ color: '#475569', background: '#f8fafc', padding: '6px 8px', borderRadius: '6px' }}>
                                                Приклад: <em>{hint}</em>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <button
                                        onClick={handleMicClick}
                                        title="Надиктувати відповідь голосом"
                                        style={{
                                            padding: '8px 10px',
                                            background: isListening ? '#ef4444' : '#e2e8f0',
                                            color: isListening ? '#fff' : '#0f172a',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {isListening ? '⏺' : '🎤'}
                                    </button>
                                    <input
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                                        placeholder={isListening ? 'Говоріть англійською...' : 'Відповідь англійською...'}
                                        style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                    />
                                    <button
                                        onClick={() => handleSend()}
                                        disabled={loading}
                                        style={{ padding: '8px 14px', background: '#0f172a', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                                    >
                                        →
                                    </button>
                                </div>
                            </>
                        )}
                    </>
            )}

        </div>
    );
}