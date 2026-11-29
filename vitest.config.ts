import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/schemas/vitest.config.ts',
      'packages/engine/vitest.config.ts',
      'packages/providers/vitest.config.ts',
      'packages/orchestrator/vitest.config.ts',
      'packages/storage/vitest.config.ts',
      'apps/web/vitest.config.ts',
    ],
  },
});
