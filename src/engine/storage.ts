import type { AppState } from '../types/climate';
import { validateImportedBackup } from './backup';
import { createExecutiveSeedState } from './seedData';

const STORAGE_KEY = 'eleva_climate_exec_v2';

export interface StorageLoadResult {
  state: AppState;
  storageAvailable: boolean;
  fromSaved: boolean;
  error?: string;
}

export function loadAppState(): StorageLoadResult {
  const fallback = createExecutiveSeedState();
  if (typeof window === 'undefined') {
    return { state: fallback, storageAvailable: false, fromSaved: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: fallback, storageAvailable: true, fromSaved: false };
    }
    const parsed = validateImportedBackup(raw);
    if (!parsed.ok) {
      return {
        state: fallback,
        storageAvailable: true,
        fromSaved: false,
        error: 'Os dados salvos não puderam ser lidos. O exemplo aparece até você importar um backup ou alterar os dados.',
      };
    }
    return {
      state: parsed.state,
      storageAvailable: true,
      fromSaved: true,
    };
  } catch {
    return {
      state: fallback,
      storageAvailable: false,
      fromSaved: false,
      error: 'Armazenamento local indisponível neste navegador.',
    };
  }
}

export function saveAppState(state: AppState): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: false };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Não foi possível salvar no armazenamento local.' };
  }
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
