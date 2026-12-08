/**
 * StoryReel host plugin: a vertical story-video studio for DSH.
 *
 * One service owns the project library and the render queue. Tools write and
 * render episodes; an optional HTTP face lets the browser studio stream the
 * finished MP4s with Range requests.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import { createStoryApi } from './server.ts'
import { StoryReelService } from './service.ts'
import { registerStoryTools } from './tools.ts'

export const name = 'storyreel'

/** Tools are the required surface; the HTTP face activates only in a web host. */
export const inject = ['tools']

export interface Config {
  /** Absolute or `~`-relative library directory. Defaults to `$DSH_HOME/storyreel`. */
  root?: string
}

function expandRoot(config: Config | undefined): string {
  const raw = config?.root ?? process.env.DSH_STORYREEL_HOME
  if (raw !== undefined && raw.trim() !== '') {
    const expanded = raw.replace(/^~(?=$|[\\/])/, homedir())
    return expanded
  }
  const home = process.env.DSH_HOME ?? join(homedir(), '.dsh')
  return join(home, 'storyreel')
}

/** Activate StoryReel on a DSH host context. */
export function apply(ctx: Context, config?: Config): void {
  const service = new StoryReelService({ root: expandRoot(config) })
  void service.recover().catch((error: unknown) => ctx.logger?.warn?.('StoryReel: could not recover interrupted renders', error))
  registerStoryTools(ctx, service)

  // The browser studio is optional: a headless profile keeps the tools and
  // simply has no HTTP face.
  ctx.inject(['webServer', 'connection'], (webCtx) => {
    webCtx.effect(
      () => webCtx.webServer.register({
        kind: 'prefix',
        path: '/storyreel-api',
        handler: createStoryApi(webCtx, service),
      }),
      'storyreel: browser api and media route',
    )
  })
}
