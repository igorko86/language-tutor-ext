// 1. Озвучка тексту англійською (Text-to-Speech)
export function speakText(text: string) {
    if (!('speechSynthesis' in window)) return;

    // Зупиняємо попередню озвучку, якщо вона ще триває
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.95; // Трохи повільніше для кращого сприйняття на слух

    // Намагаємося обрати природний голос Google/Microsoft, якщо доступний
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(
        (v) => v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Natural'))
    );
    if (preferredVoice) {
        utterance.voice = preferredVoice;
    }

    window.speechSynthesis.speak(utterance);
}

// 2. Розпізнавання голосу з мікрофона (Speech-to-Text)
export function startListening(
    onResult: (transcript: string) => void,
    onEnd: () => void,
    onError: (err: string) => void
) {
    const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
        onError('Ваш браузер не підтримує розпізнавання мовлення.');
        onEnd();
        return null;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        onResult(transcript);
    };

    recognition.onerror = (event: any) => {
        onError(event.error);
    };

    recognition.onend = () => {
        onEnd();
    };

    recognition.start();
    return recognition;
}
