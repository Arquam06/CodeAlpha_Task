import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const backendDir = path.join(rootDir, 'backend')
const frontendDir = path.join(rootDir, 'frontend')
const isWin = process.platform === 'win32'

function runOrFail(label, command, args, cwd) {
  console.log(`\n[setup] ${label}...`)
  const res = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
  })
  if (res.error) {
    console.error(`[setup] Failed to run "${command}": ${res.error.message}`)
    process.exit(1)
  }
  if (res.status !== 0) {
    console.error(`[setup] Step "${label}" failed with exit code ${res.status}.`)
    process.exit(res.status ?? 1)
  }
}

function findSystemPython() {
  const candidates = isWin
    ? [
        ['py', ['-3']],
        ['python', []],
        ['python3', []],
      ]
    : [
        ['python3', []],
        ['python', []],
      ]

  for (const [cmd, baseArgs] of candidates) {
    const probe = spawnSync(cmd, [...baseArgs, '-c', 'import sys; print(sys.executable)'], {
      encoding: 'utf8',
    })
    if (probe.status === 0 && probe.stdout?.trim()) {
      return { cmd, baseArgs, exe: probe.stdout.trim() }
    }
  }
  console.error('[setup] Could not find Python 3. Install Python 3.11+ and retry.')
  process.exit(1)
}

function ensureBackendVenv() {
  const venvPython = isWin
    ? path.join(backendDir, '.venv', 'Scripts', 'python.exe')
    : path.join(backendDir, '.venv', 'bin', 'python')

  if (existsSync(venvPython)) {
    const check = spawnSync(venvPython, ['-c', 'import sys; print(sys.executable)'], {
      encoding: 'utf8',
    })
    if (check.status === 0) {
      return venvPython
    }
    console.warn('[setup] Existing backend/.venv could not be executed; recreating...')
  }

  const sysPy = findSystemPython()
  runOrFail(
    `Creating backend virtual environment using ${sysPy.exe}`,
    sysPy.cmd,
    [...sysPy.baseArgs, '-m', 'venv', '--system-site-packages', '.venv'],
    backendDir,
  )

  if (!existsSync(venvPython)) {
    console.error(`[setup] Expected virtual environment Python at ${venvPython}, but it was not created.`)
    process.exit(1)
  }
  return venvPython
}

function ensureBackendEnvFile() {
  const targetEnv = path.join(backendDir, '.env')
  const exampleEnv = path.join(rootDir, '.env.example')
  if (existsSync(targetEnv) || !existsSync(exampleEnv)) return

  let content = readFileSync(exampleEnv, 'utf8')
  const devSecret = randomBytes(32).toString('hex')
  content = content.replace(
    'SECRET_KEY=change-this-to-a-secure-random-64-char-secret-in-production',
    `SECRET_KEY=${devSecret}`,
  )
  writeFileSync(targetEnv, content, 'utf8')
  console.log('[setup] Created backend/.env from .env.example with a generated local SECRET_KEY.')
}

// 1. Frontend npm install
if (isWin) {
  runOrFail('Installing frontend dependencies', 'cmd.exe', ['/c', 'npm', 'install'], frontendDir)
} else {
  runOrFail('Installing frontend dependencies', 'npm', ['install'], frontendDir)
}

// 2. Backend venv + Python dependencies
const venvPython = ensureBackendVenv()
runOrFail(
  'Installing backend Python dependencies',
  venvPython,
  ['-m', 'pip', 'install', '-r', 'requirements.txt'],
  backendDir,
)

// 3. Verify critical backend imports
runOrFail(
  'Verifying backend Python packages',
  venvPython,
  ['-c', 'import fastapi, uvicorn, sqlalchemy, alembic, pydantic_settings, jwt, PIL, multipart'],
  backendDir,
)

// 4. Ensure backend/.env exists
ensureBackendEnvFile()

// 5. Run database migrations & idempotent seed
runOrFail('Applying database migrations (alembic upgrade head)', venvPython, ['-m', 'alembic', 'upgrade', 'head'], backendDir)
runOrFail('Ensuring initial database seed', venvPython, ['-m', 'app.seed'], backendDir)

console.log('\n[setup] DineFlow RMS setup complete! Run "npm start" to launch frontend and backend.')
