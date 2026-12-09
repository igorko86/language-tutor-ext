const STORAGE_KEY = 'saved_words';

export interface SavedWord {
    word: string;
    translation: string;
    context_sentence: string;
    savedAt: number;
}

function isSavedWord(value: unknown): value is SavedWord {
    if (typeof value !== 'object' || value === null) return false;
    const record = value as Record<string, unknown>;
    return (
        typeof record.word === 'string' &&
        typeof record.translation === 'string' &&
        typeof record.context_sentence === 'string' &&
        typeof record.savedAt === 'number'
    );
}

export async function getSavedWords(): Promise<SavedWord[]> {
    const data = await chrome.storage.local.get(STORAGE_KEY);
    const raw = data[STORAGE_KEY];
    if (!Array.isArray(raw)) return [];
    return raw.filter(isSavedWord);
}

export async function saveWordToStorage(item: Omit<SavedWord, 'savedAt'>): Promise<SavedWord[]> {
    const existing = await getSavedWords();
    const normalized = item.word.toLowerCase();
    const alreadyExists = existing.some((w) => w.word.toLowerCase() === normalized);

    if (alreadyExists) return existing;

    const updated: SavedWord[] = [{ ...item, savedAt: Date.now() }, ...existing];
    await chrome.storage.local.set({ [STORAGE_KEY]: updated });
    return updated;
}

export async function removeWordFromStorage(word: string): Promise<SavedWord[]> {
    const existing = await getSavedWords();
    const normalized = word.toLowerCase();
    const updated = existing.filter((w) => w.word.toLowerCase() !== normalized);
    await chrome.storage.local.set({ [STORAGE_KEY]: updated });
    return updated;
}
