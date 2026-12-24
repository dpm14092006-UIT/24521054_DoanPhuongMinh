import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Object URLs for image previews: jsdom/Vitest cannot build them from a test File, so stub them.
Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: () => 'blob:http://localhost/preview' });
Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: () => undefined });
