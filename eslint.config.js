import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'venv/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['src/physics/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'src/physics/ must remain pure and independent of React.' },
            { name: 'react-dom', message: 'src/physics/ must remain pure and independent of React DOM.' },
            { name: 'three', message: 'src/physics/ must remain pure and independent of Three.js.' },
          ],
          patterns: [
            {
              group: [
                '../scene/*',
                '../../scene/*',
                '../../../scene/*',
                '../ui/*',
                '../../ui/*',
                '../../../ui/*',
              ],
              message: 'src/physics/ must not import from src/scene/ or src/ui/.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/scene/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'src/scene/ must remain pure Canvas 2D without React imports.' },
            { name: 'react-dom', message: 'src/scene/ must remain pure Canvas 2D without React DOM imports.' },
          ],
          patterns: [
            {
              group: ['../ui/*', '../../ui/*'],
              message: 'src/scene/ must not import from src/ui/.',
            },
          ],
        },
      ],
    },
  },
);
