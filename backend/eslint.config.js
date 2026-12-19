import tseslint from 'typescript-eslint';

// The rules of ARCHITECTURE.md section 3.3: layers only call downwards, and one kind of file talks to the database.
const prisma = {
  group: ['**/generated/prisma/client.js', '@prisma/*'],
  allowTypeImports: true,
  message: 'Only *.repository.ts files may use Prisma.',
};
const db = {
  group: ['**/db/db.service.js'],
  message: 'Only *.repository.ts files may reach the database. Use Transactions in services.',
};
const sdks = {
  group: ['@aws-sdk/*', 'puppeteer-core', 'resend', 'twilio', 'stripe'],
  message: 'Third-party services live in src/integrations/ behind their interface.',
};
const repositories = {
  group: ['**/*.repository.js'],
  allowTypeImports: true,
  message: 'Controllers call services, never repositories.',
};
const ban = (...patterns) => ({ '@typescript-eslint/no-restricted-imports': ['error', { patterns }] });

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src/generated', '.data', 'test/e2e'] },
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: { parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      'no-restricted-properties': [
        'error',
        { property: '$queryRawUnsafe', message: 'No SQL from strings.' },
        { property: '$executeRawUnsafe', message: 'No SQL from strings.' },
      ],
      'no-console': 'error',
      '@typescript-eslint/require-await': 'off', // the fakes implement promise-returning interfaces
    },
  },
  { files: ['src/**/*.ts'], rules: ban(prisma, db, sdks) },
  { files: ['src/**/*.controller.ts'], rules: ban(prisma, db, sdks, repositories) },
  { files: ['src/**/*.repository.ts'], rules: ban(sdks) },
  { files: ['src/common/db/*.ts', 'src/common/common.module.ts', 'src/seed/*.ts'], rules: ban(sdks) },
  { files: ['src/integrations/**/*.ts'], rules: ban(prisma, db) },
  { files: ['src/main.ts', 'src/seed/*.ts'], rules: { 'no-console': 'off' } },
  {
    files: ['test/**/*.ts'],
    rules: {
      'no-restricted-properties': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },
);
