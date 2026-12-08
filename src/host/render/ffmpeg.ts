/** Thin, cancellable ffmpeg/ffprobe process helpers. */
import { spawn } from 'node:child_process'

export interface RunOptions {
  signal?: AbortSignal
  cwd?: string
}

/** Run ffmpeg and reject with the useful tail of stderr on failure. */
export async function ffmpeg(args: string[], options: RunOptions = {}): Promise<void> {
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], options)
}

/** Run ffprobe with machine-readable output. */
export async function ffprobe(args: string[], options: RunOptions = {}): Promise<string> {
  return run('ffprobe', ['-hide_banner', '-loglevel', 'error', '-v', 'error', ...args], options)
}

async function run(command: string, args: string[], options: RunOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted === true) {
      reject(new Error('render cancelled'))
      return
    }
    const child = spawn(command, args, {
      cwd: options.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', chunk => { stdout = (stdout + chunk).slice(-20_000) })
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-20_000) })
    const abort = (): void => {
      child.kill('SIGKILL')
    }
    options.signal?.addEventListener('abort', abort, { once: true })
    child.on('error', error => {
      options.signal?.removeEventListener('abort', abort)
      reject(new Error(`${command} could not start: ${error.message}`))
    })
    child.on('close', code => {
      options.signal?.removeEventListener('abort', abort)
      if (options.signal?.aborted === true) {
        reject(new Error('render cancelled'))
        return
      }
      if (code === 0) {
        resolve(stdout)
        return
      }
      const detail = stderr.trim().split('\n').slice(-8).join('\n')
      reject(new Error(`${command} exited with ${code ?? 'no code'}${detail === '' ? '' : `:\n${detail}`}`))
    })
  })
}

/** Whether ffmpeg is runnable in this environment. */
export async function assertFfmpeg(): Promise<void> {
  try {
    await run('ffmpeg', ['-version'], {})
  } catch {
    throw new Error('StoryReel needs ffmpeg with libx264 and libass on PATH. Install ffmpeg and try again.')
  }
}
