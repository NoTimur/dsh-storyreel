/**
 * StoryReel browser plugin: a session-header entry into the vertical studio
 * and a custom chat card for completed renders. All data comes from the
 * host's `/storyreel-api`; the client never imports host code.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-tool/client'
import { FilmIcon } from './icons.tsx'
import { RenderCard } from './RenderCard.tsx'
import { closeStudio, openStudio } from './studio.tsx'
import { CSS, STYLE_ID } from './styles.ts'

export const inject = ['slots']

function StoryReelAction() {
  return (
    <button type="button" className="sr-header-action" title="Open the StoryReel vertical studio"
      onClick={() => openStudio()}>
      <FilmIcon size={14} />
      StoryReel
    </button>
  )
}

/** Wire the header entry and the render card. */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => {
    let style = document.querySelector<HTMLStyleElement>(`style[data-plugin-css="storyreel"]`)
    if (style === null) {
      style = document.createElement('style')
      style.dataset.pluginCss = 'storyreel'
      style.id = STYLE_ID
      style.textContent = CSS
      document.head.appendChild(style)
    }
    return () => {
      closeStudio()
      style?.remove()
    }
  }, 'storyreel: styles and modal lifetime')

  ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
    name: 'conversation.session.header.actions',
    id: 'storyreel',
    order: 24,
  }, StoryReelAction))

  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview',
    key: 'story_video_render',
  }, RenderCard))
}
