import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', 'playwright-report/**', 'test-results/**', 'lighthouse-report/**', 'packages/mcp-audit/test/fixtures/**', 'bang-chung/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['error', 'warn', 'info'] }],
      'no-restricted-imports': ['error', {
        paths: [
          { name: 'gridfs-stream', message: 'GridFS đã bị cấm (slide 44). Dùng Cloudinary signed upload.' },
          { name: 'multer-gridfs-storage', message: 'GridFS đã bị cấm (slide 44).' },
          { name: 'form-data', message: 'Trình duyệt dùng FormData có sẵn (slide 24).' },
          { name: 'firebase/compat/app', message: 'Không dùng Firebase v8 compat.' },
        ],
      }],
      'no-restricted-syntax': ['error', {
        selector: "MemberExpression[object.name='ReactDOM'][property.name='render']",
        message: 'Dùng createRoot của React 19.',
      }],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.strict.rules,
      // Bảng cuộn ngang phải focus được bằng bàn phím (axe: scrollable-region-focusable)
      'jsx-a11y/no-noninteractive-tabindex': ['error', { tags: [], roles: ['tabpanel', 'region'] }],
    },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly', URL: 'readonly' } },
    rules: { 'no-console': 'off' },
  },
);
