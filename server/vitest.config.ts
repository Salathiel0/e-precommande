import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: './tests/global-setup.ts', testTimeout: 20_000,
    env: { NODE_ENV: 'test', DATABASE_URL: 'file:./prisma/test.db', UPLOAD_DIR: './uploads-test', JWT_SECRET: 'secret-de-test-suffisamment-long-pour-passer', PUBLIC_URL: 'http://localhost:4000' },
  },
})
