export interface SavedWord {
    word: string;
    translation: string;
    context_sentence: string;
    savedAt: number;
}

export async function getSavedWords(): Promise<unknown> {
    const data = await chrome.storage.local.get('saved_words');
    return data.saved_words || [];
}

export async function saveWordToStorage(item: Omit<SavedWord, 'savedAt'>): Promise<SavedWord[]> {
    const existing = await getSavedWords();
    const alreadyExists = existing.some(
        (w) => w.word.toLowerCase() === item.word.toLowerCase()
    );

    if (alreadyExists) return existing;

    const updated = [{ ...item, savedAt: Date.now() }, ...existing];
    await chrome.storage.local.set({ saved_words: updated });
    return updated;
}

export async function removeWordFromStorage(word: string): Promise<SavedWord[]> {
    const existing = await getSavedWords();
    const updated = existing.filter((w) => w.word.toLowerCase() !== word.toLowerCase());
    await chrome.storage.local.set({ saved_words: updated });
    return updated;
}
