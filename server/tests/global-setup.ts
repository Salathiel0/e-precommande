import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'

const clean = () => {
  for (const f of ['test.db', 'test.db-journal', 'test.db-wal', 'test.db-shm']) rmSync(`prisma/${f}`, { force: true })
  rmSync('uploads-test', { recursive: true, force: true })
}
export default function setup() {
  clean()
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: 'file:./prisma/test.db' }, stdio: 'pipe' })
  return clean
}
