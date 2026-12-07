import { useState } from 'react';
import { Readability } from '@mozilla/readability';

export default function App() {
    const [articleTitle, setArticleTitle] = useState<string>('');
    const [articleText, setArticleText] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);

    const handleExtractText = async () => {
        setLoading(true);
        try {
            // 1. Знаходимо активну вкладку в браузері
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) return;

            // 2. Отримуємо HTML-код сторінки
            const [{ result: html }] = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: () => document.documentElement.outerHTML,
            });

            if (!html) return;

            // 3. Парсимо чистий текст через Readability
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const reader = new Readability(doc);
            const parsed = reader.parse();

            if (parsed) {
                setArticleTitle(parsed.title || 'Без заголовка');
                // Обрізаємо до 6000 символів для економії токенів на старті
                setArticleText((parsed.textContent || '').trim().slice(0, 6000));
            }
        } catch (err) {
            console.error('Помилка витягування тексту:', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: '16px', fontFamily: 'sans-serif' }}>
            <h2>AI Language Tutor</h2>
            <button
                onClick={handleExtractText}
                disabled={loading}
                style={{ padding: '10px 16px', cursor: 'pointer', width: '100%' }}
            >
                {loading ? 'Читаю статтю...' : 'Витягнути текст зі сторінки'}
            </button>

            {articleTitle && (
                <div style={{ marginTop: '16px' }}>
                    <h3>{articleTitle}</h3>
                    <p style={{ fontSize: '12px', color: '#666' }}>
                        Зібрано символів: {articleText.length}
                    </p>
                    <div style={{
                        maxHeight: '300px',
                        overflowY: 'auto',
                        background: '#f5f5f5',
                        padding: '10px',
                        fontSize: '13px',
                        whiteSpace: 'pre-wrap'
                    }}>
                        {articleText}
                    </div>
                </div>
            )}
        </div>
    );
}
