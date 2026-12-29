import { create } from 'zustand';
import { ReadingHistoryItem, DreamInterpretation, CompatibilityResult, NumerologyReading } from '../types';
import { Storage } from '../utils/storage';

interface HistoryState {
  history: ReadingHistoryItem[];
  dreams: DreamInterpretation[];
  compatibilities: CompatibilityResult[];
  numerologyReadings: NumerologyReading[];
  loadHistory: () => Promise<void>;
  addReading: (item: Omit<ReadingHistoryItem, 'id'>) => void;
  addDream: (dream: Omit<DreamInterpretation, 'id'>) => void;
  addCompatibility: (comp: CompatibilityResult) => void;
  addNumerology: (reading: NumerologyReading) => void;
  clearHistory: () => Promise<void>;
  clearDreams: () => Promise<void>;
  clearCompatibilities: () => Promise<void>;
  clearNumerology: () => Promise<void>;
}

const MAX_HISTORY = 100;
const MAX_SAVED = 50;

// Monotonic suffix so items created in the same millisecond still get
// unique ids (Date.now() alone collided on rapid successive adds).
let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now()}-${idCounter}`;
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  history: [],
  dreams: [],
  compatibilities: [],
  numerologyReadings: [],

  loadHistory: async () => {
    const stored = await Storage.get<ReadingHistoryItem[]>('reading_history');
    const storedDreams = await Storage.get<DreamInterpretation[]>('dream_history');
    const storedCompat = await Storage.get<CompatibilityResult[]>('compatibility_history');
    const storedNum = await Storage.get<NumerologyReading[]>('numerology_history');
    if (stored) set({ history: stored });
    if (storedDreams) set({ dreams: storedDreams });
    if (storedCompat) set({ compatibilities: storedCompat });
    if (storedNum) set({ numerologyReadings: storedNum });
  },

  // Adds update state synchronously from in-memory state (instant UI, no
  // read-modify-write race against AsyncStorage) and persist in the
  // background. Previously every add re-read storage and only set state
  // after the await, so rapid adds lost items and the UI lagged a tick.
  addReading: (item) => {
    const newItem: ReadingHistoryItem = { ...item, id: nextId('reading') };
    const updated = [newItem, ...get().history].slice(0, MAX_HISTORY);
    set({ history: updated });
    void Storage.set('reading_history', updated);
  },

  addDream: (dream) => {
    const newItem: DreamInterpretation = { ...dream, id: nextId('dream') };
    const updated = [newItem, ...get().dreams].slice(0, MAX_SAVED);
    set({ dreams: updated });
    void Storage.set('dream_history', updated);
  },

  addCompatibility: (comp) => {
    const updated = [comp, ...get().compatibilities].slice(0, MAX_SAVED);
    set({ compatibilities: updated });
    void Storage.set('compatibility_history', updated);
  },

  addNumerology: (reading) => {
    const updated = [reading, ...get().numerologyReadings].slice(0, MAX_SAVED);
    set({ numerologyReadings: updated });
    void Storage.set('numerology_history', updated);
  },

  clearHistory: async () => {
    await Storage.remove('reading_history');
    set({ history: [] });
  },

  clearDreams: async () => {
    await Storage.remove('dream_history');
    set({ dreams: [] });
  },

  clearCompatibilities: async () => {
    await Storage.remove('compatibility_history');
    set({ compatibilities: [] });
  },

  clearNumerology: async () => {
    await Storage.remove('numerology_history');
    set({ numerologyReadings: [] });
  },
}));
