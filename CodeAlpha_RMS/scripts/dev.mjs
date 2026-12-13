import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const backendDir = path.join(rootDir, 'backend')
const frontendDir = path.join(rootDir, 'frontend')

const isWin = process.platform === 'win32'
const venvPython = isWin
  ? path.join(backendDir, '.venv', 'Scripts', 'python.exe')
  : path.join(backendDir, '.venv', 'bin', 'python')
const pythonBin = existsSync(venvPython) ? venvPython : isWin ? 'python' : 'python3'
const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js')

const BACKEND_HOST = '127.0.0.1'
const BACKEND_PORT = 8000
const FRONTEND_PORT = 3000

if (!existsSync(path.join(frontendDir, 'node_modules'))) {
  console.error('[dineflow] Missing frontend/node_modules. Run "npm run setup" first.')
  process.exit(1)
}

if (!existsSync(venvPython)) {
  console.warn('[dineflow] backend/.venv not found; falling back to system Python. Running "npm run setup" is recommended.')
}

const activeChildren = new Set()
let shuttingDown = false

function killChildAsync(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.signalCode !== null) {
      resolve()
      return
    }

    let settled = false
    const finish = () => {
      if (!settled) {
        settled = true
        resolve()
      }
    }

    child.once('exit', finish)
    setTimeout(finish, 2500)

    try {
      if (isWin && child.pid) {
        const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
          stdio: 'ignore',
          windowsHide: true,
        })
        killer.on('error', () => {
          try {
            child.kill('SIGTERM')
          } catch {
            finish()
          }
        })
        killer.on('exit', () => setTimeout(finish, 150))
      } else {
        child.kill('SIGTERM')
      }
    } catch {
      finish()
    }
  })
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  console.log('\n[dineflow] Stopping DineFlow services...')
  await Promise.all(Array.from(activeChildren).map((child) => killChildAsync(child)))
  process.exit(exitCode)
}

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host })
    socket.setTimeout(500)
    socket.on('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.on('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.on('error', () => {
      resolve(false)
    })
  })
}

function checkBackendHealth() {
  return new Promise((resolve) => {
    const req = http.get(`http://${BACKEND_HOST}:${BACKEND_PORT}/api/v1/health`, { timeout: 1000 }, (res) => {
      let body = ''
      res.on('data', (chunk) => {
        body += chunk
      })
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body)
          resolve(res.statusCode === 200 && parsed?.status === 'ok' && parsed?.app === 'DineFlow')
        } catch {
          resolve(false)
        }
      })
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

function checkFrontendReady() {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${FRONTEND_PORT}/`, { timeout: 1000 }, (res) => {
      res.resume()
      resolve(res.statusCode === 200)
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

async function waitUntil(checkFn, timeoutMs = 25000, intervalMs = 250) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (shuttingDown) return false
    if (await checkFn()) return true
    await new Promise((r) => setTimeout(r, intervalMs))
  }
  return false
}

function startBackendProcess(withReload = true) {
  const args = [
    '-m',
    'uvicorn',
    'app.main:app',
    '--host',
    BACKEND_HOST,
    '--port',
    String(BACKEND_PORT),
  ]
  if (withReload) {
    args.push('--reload', '--reload-dir', 'app')
  }

  const startedAt = Date.now()
  const child = spawn(pythonBin, args, {
    cwd: backendDir,
    stdio: ['ignore', 'inherit', 'inherit'],
    windowsHide: true,
  })
  activeChildren.add(child)

  child.on('error', (err) => {
    activeChildren.delete(child)
    console.error(`[dineflow] Failed to start backend (${pythonBin}): ${err.message}`)
    shutdown(1)
  })

  child.on('exit', (code, signal) => {
    activeChildren.delete(child)
    if (shuttingDown) return

    const ranMs = Date.now() - startedAt
    if (withReload && ranMs < 5000) {
      console.warn(
        `[dineflow] Backend reloader exited early (${signal ?? code ?? 0}). Retrying without --reload...`,
      )
      startBackendProcess(false)
      return
    }

    console.error(`[dineflow] Backend exited unexpectedly (${signal ?? code ?? 0}). Stopping all services...`)
    shutdown(typeof code === 'number' ? code : 1)
  })

  return child
}

function startFrontendProcess() {
  const useDirectVite = existsSync(viteBin)
  const command = useDirectVite ? process.execPath : isWin ? 'cmd.exe' : 'npm'
  const args = useDirectVite
    ? [viteBin, '--port', String(FRONTEND_PORT), '--strictPort']
    : isWin
    ? ['/c', 'npm', 'run', 'dev']
    : ['run', 'dev']

  const child = spawn(command, args, {
    cwd: frontendDir,
    stdio: ['ignore', 'inherit', 'inherit'],
    windowsHide: true,
  })
  activeChildren.add(child)

  child.on('error', (err) => {
    activeChildren.delete(child)
    console.error(`[dineflow] Failed to start frontend: ${err.message}`)
    shutdown(1)
  })

  child.on('exit', (code, signal) => {
    activeChildren.delete(child)
    if (!shuttingDown) {
      console.error(`[dineflow] Frontend exited unexpectedly (${signal ?? code ?? 0}). Stopping all services...`)
      shutdown(typeof code === 'number' ? code : 1)
    }
  })

  return child
}

function registerSignalHandlers() {
  process.on('SIGINT', () => {
    shutdown(0)
  })
  process.on('SIGTERM', () => {
    shutdown(0)
  })
  if (isWin) {
    process.on('SIGBREAK', () => {
      shutdown(0)
    })
    if (process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
      rl.on('SIGINT', () => {
        rl.close()
        shutdown(0)
      })
    }
  }
}

async function main() {
  registerSignalHandlers()

  const [port3000Busy, port8000Busy] = await Promise.all([
    isPortListening(FRONTEND_PORT, '127.0.0.1'),
    isPortListening(BACKEND_PORT, BACKEND_HOST),
  ])

  if (port3000Busy) {
    console.error(
      `[dineflow] Port ${FRONTEND_PORT} is already in use. Stop the process using port ${FRONTEND_PORT} and retry.`,
    )
    process.exit(1)
  }

  let shouldStartBackend = true
  if (port8000Busy) {
    const healthy = await checkBackendHealth()
    if (healthy) {
      console.log(`[dineflow] Existing DineFlow backend detected at http://${BACKEND_HOST}:${BACKEND_PORT}.`)
      shouldStartBackend = false
    } else {
      console.error(
        `[dineflow] Port ${BACKEND_PORT} is already occupied by another process. Free port ${BACKEND_PORT} and retry.`,
      )
      process.exit(1)
    }
  }

  console.log(
    `[dineflow] Starting DineFlow concurrently (Frontend: http://localhost:${FRONTEND_PORT}, Backend: http://${BACKEND_HOST}:${BACKEND_PORT})...`,
  )

  if (shouldStartBackend) {
    startBackendProcess(true)
  }
  startFrontendProcess()

  const [backendReady, frontendReady] = await Promise.all([
    shouldStartBackend ? waitUntil(checkBackendHealth, 25000) : Promise.resolve(true),
    waitUntil(checkFrontendReady, 25000),
  ])

  if (!shuttingDown && (!backendReady || !frontendReady)) {
    if (!backendReady) {
      console.error(`[dineflow] Backend did not become healthy at http://${BACKEND_HOST}:${BACKEND_PORT}/api/v1/health within 25s.`)
    }
    if (!frontendReady) {
      console.error(`[dineflow] Frontend did not respond at http://localhost:${FRONTEND_PORT} within 25s.`)
    }
    await shutdown(1)
    return
  }

  if (!shuttingDown) {
    console.log(
      `[dineflow] Ready! Open http://localhost:${FRONTEND_PORT} (API Docs: http://${BACKEND_HOST}:${BACKEND_PORT}/docs)`,
    )
  }
}

main()
