import tseslint from 'typescript-eslint';

// Only src/git/GitClient.ts may start processes. This is how we guarantee
// that every git command goes through the read/stage allowlist.
const NO_PROCESSES = [
  { name: 'child_process', message: 'Run git only through src/git/GitClient.ts.' },
  { name: 'node:child_process', message: 'Run git only through src/git/GitClient.ts.' },
];

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', '*.vsix'] },
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  { files: ['**/*.mjs', '**/*.cjs'], ...tseslint.configs.disableTypeChecked },
  {
    // Build scripts run in plain Node (CommonJS).
    files: ['scripts/**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { require: 'readonly', __dirname: 'readonly', console: 'readonly', process: 'readonly' } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['src/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { paths: NO_PROCESSES }] },
  },
  {
    // core/ is pure logic: no VS Code, no Node APIs, so it stays easy to test.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [...NO_PROCESSES, { name: 'vscode', message: 'core/ must not depend on VS Code.' }],
          patterns: [{ group: ['node:*', 'fs', 'path'], message: 'core/ must not depend on Node APIs.' }],
        },
      ],
    },
  },
  {
    files: ['src/git/GitClient.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
);
