/** StoryReel browser styles, injected once by the client plugin. */

export const STYLE_ID = 'storyreel-styles'

export const CSS = String.raw`
.sr-root, .sr-root * { box-sizing: border-box; }
.sr-root {
  position: fixed; inset: 0; z-index: 2147483000;
  display: grid; place-items: center; padding: 24px;
  background: rgba(3, 4, 8, 0.72);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
  color: #f4f1ea; color-scheme: dark;
  animation: sr-fade-in 180ms ease-out both;
}
@keyframes sr-fade-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes sr-rise { from { opacity: 0; transform: translateY(14px) scale(.985) } to { opacity: 1; transform: none } }
@keyframes sr-pulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
@keyframes sr-spin { to { transform: rotate(360deg) } }
.sr-shell {
  width: min(1200px, 100%); height: min(860px, 92vh);
  display: flex; flex-direction: column; overflow: hidden;
  background: linear-gradient(160deg, #0d1017 0%, #090b10 58%, #0b0a0e 100%);
  border: 1px solid rgba(255, 255, 255, .09); border-radius: 22px;
  box-shadow: 0 40px 120px rgba(0, 0, 0, .7), inset 0 1px 0 rgba(255, 255, 255, .05);
  animation: sr-rise 240ms cubic-bezier(.2, .8, .2, 1) both;
}
.sr-top { display: flex; align-items: center; gap: 14px; padding: 18px 22px; border-bottom: 1px solid rgba(255,255,255,.07); }
.sr-brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
.sr-brand-mark { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: linear-gradient(145deg, #ffbf5a, #e8752d); color: #150a03; box-shadow: 0 8px 24px rgba(255, 159, 67, .28); flex: none; }
.sr-brand-name { font-size: 15px; font-weight: 800; letter-spacing: -.01em; }
.sr-brand-sub { font-size: 11px; color: #8d93a1; margin-top: 2px; letter-spacing: .02em; }
.sr-top-spacer { flex: 1; }
.sr-icon-button { width: 34px; height: 34px; border-radius: 9px; border: 1px solid rgba(255,255,255,.09); background: rgba(255,255,255,.035); color: #d6d4cf; display: grid; place-items: center; cursor: pointer; transition: background 120ms, color 120ms; }
.sr-icon-button:hover { background: rgba(255,255,255,.08); color: #fff; }
.sr-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 288px minmax(0, 1fr) 326px; grid-template-rows: minmax(0, 1fr); }
.sr-side { min-height: 0; overflow: auto; padding: 16px; border-right: 1px solid rgba(255,255,255,.06); }
.sr-side.right { border-right: 0; border-left: 1px solid rgba(255,255,255,.06); }
.sr-side::-webkit-scrollbar { width: 8px; }
.sr-side::-webkit-scrollbar-thumb { background: rgba(255,255,255,.1); border-radius: 99px; }
.sr-section { font-size: 10px; letter-spacing: .16em; text-transform: uppercase; color: #777f8f; font-weight: 700; margin: 4px 4px 10px; }
.sr-project { width: 100%; text-align: left; border: 1px solid transparent; background: transparent; color: inherit; border-radius: 12px; padding: 11px 10px; display: flex; gap: 11px; cursor: pointer; transition: background 120ms, border-color 120ms; }
.sr-project:hover { background: rgba(255,255,255,.04); }
.sr-project[data-active="true"] { background: rgba(255, 179, 71, .08); border-color: rgba(255, 179, 71, .28); }
.sr-project-poster { width: 54px; height: 76px; border-radius: 7px; flex: none; object-fit: cover; background: #141821; border: 1px solid rgba(255,255,255,.08); display: grid; place-items: center; overflow: hidden; font-size: 18px; color: #4d5668; }
.sr-project-poster img { width: 100%; height: 100%; object-fit: cover; }
.sr-project-copy { min-width: 0; padding-top: 2px; }
.sr-project-title { font-size: 12.5px; font-weight: 700; line-height: 1.3; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.sr-project-meta { font-size: 10.5px; color: #8b93a2; margin-top: 5px; line-height: 1.4; }
.sr-dot { display: inline-block; width: 5px; height: 5px; border-radius: 99px; background: #596171; margin: 0 5px 1px; vertical-align: middle; }
.sr-dot.ready { background: #55d68b; box-shadow: 0 0 8px rgba(85,214,139,.6); }
.sr-stage { min-width: 0; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 18px 20px 14px; gap: 12px; position: relative; }
.sr-stage::before { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 30%, rgba(255,179,71,.09), transparent 60%); pointer-events: none; }
.sr-stage-head { position: relative; width: 100%; display: flex; align-items: flex-start; gap: 12px; }
.sr-stage-title { font-size: 17px; font-weight: 800; letter-spacing: -.015em; line-height: 1.25; }
.sr-stage-sub { font-size: 11.5px; color: #8b93a2; margin-top: 4px; line-height: 1.45; max-width: 520px; }
.sr-stage-actions { margin-left: auto; display: flex; gap: 8px; flex: none; }
.sr-button { text-decoration: none; height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.05); color: #e9e6df; font-size: 11.5px; font-weight: 650; display: inline-flex; align-items: center; gap: 7px; cursor: pointer; transition: all 120ms; white-space: nowrap; }
.sr-button:hover { background: rgba(255,255,255,.1); }
.sr-button.primary { background: linear-gradient(145deg, #ffc25e, #ee8a34); color: #1a0d02; border-color: rgba(255,255,255,.12); box-shadow: 0 8px 22px rgba(238,138,52,.24); }
.sr-button.primary:hover { filter: brightness(1.06); }
.sr-button:disabled { opacity: .45; cursor: default; filter: none; }
.sr-phone-wrap { position: relative; min-height: 0; display: flex; align-items: center; justify-content: center; flex: 1; min-height: 0; width: 100%; }
.sr-phone { position: relative; height: min(100%, 590px); aspect-ratio: 9 / 16; background: #030407; border-radius: 26px; border: 6px solid #1b1e27; box-shadow: 0 28px 80px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.08); overflow: hidden; }
.sr-phone video { width: 100%; height: 100%; object-fit: cover; display: block; background: #000; }
.sr-phone-empty { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; padding: 28px; background: radial-gradient(ellipse at 50% 28%, var(--sr-accent-soft, rgba(255,179,71,.22)), transparent 62%), #07080c; }
.sr-phone-empty-mark { width: 54px; height: 54px; border-radius: 16px; border: 1px solid rgba(255,255,255,.14); display: grid; place-items: center; color: var(--sr-accent, #ffb347); background: rgba(255,255,255,.035); }
.sr-phone-empty-title { font-size: 14px; font-weight: 750; }
.sr-phone-empty-sub { font-size: 11.5px; color: #8b93a2; line-height: 1.5; max-width: 250px; }
.sr-phone-badge { position: absolute; left: 10px; top: 10px; padding: 4px 8px; border-radius: 99px; background: rgba(3,4,8,.62); backdrop-filter: blur(8px); font-size: 9.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #e9e6df; border: 1px solid rgba(255,255,255,.12); pointer-events: none; }
.sr-tabs { position: relative; display: flex; gap: 6px; max-width: 100%; overflow-x: auto; padding: 2px; scrollbar-width: none; }
.sr-tabs::-webkit-scrollbar { display: none; }
.sr-tab { flex: none; height: 30px; padding: 0 10px; border-radius: 7px; border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.025); color: #a9aeb9; font-size: 10.5px; font-weight: 650; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.sr-tab:hover { color: #fff; background: rgba(255,255,255,.06); }
.sr-tab[data-active="true"] { color: #1a0d02; background: #ffbd63; border-color: #ffbd63; }
.sr-tab .sr-tab-dot { width: 5px; height: 5px; border-radius: 99px; background: currentColor; opacity: .55; }
.sr-meta-row { display: flex; gap: 10px; flex-wrap: wrap; font-size: 10.5px; color: #8b93a2; align-items: center; }
.sr-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 7px; border-radius: 6px; background: rgba(255,255,255,.045); border: 1px solid rgba(255,255,255,.06); font-size: 10px; color: #b8bcc5; }
.sr-panel-title { font-size: 10px; letter-spacing: .15em; text-transform: uppercase; color: #777f8f; font-weight: 700; margin: 2px 2px 10px; }
.sr-part-card { border: 1px solid rgba(255,255,255,.07); border-radius: 12px; padding: 13px; background: rgba(255,255,255,.022); margin-bottom: 10px; }
.sr-part-card-head { display: flex; gap: 8px; align-items: flex-start; }
.sr-part-card-title { font-size: 13px; font-weight: 750; line-height: 1.3; }
.sr-part-card-hook { font-size: 11px; color: #9299a7; margin-top: 4px; line-height: 1.45; }
.sr-status { margin-left: auto; flex: none; font-size: 9px; font-weight: 750; letter-spacing: .06em; text-transform: uppercase; padding: 3px 6px; border-radius: 5px; background: rgba(255,255,255,.06); color: #a7adba; }
.sr-status.ready { background: rgba(85,214,139,.12); color: #6fe0a1; }
.sr-status.rendering { background: rgba(255,179,71,.14); color: #ffc46f; animation: sr-pulse 1.5s ease-in-out infinite; }
.sr-status.error { background: rgba(255,90,74,.14); color: #ff8d7e; }
.sr-progress { height: 3px; border-radius: 99px; background: rgba(255,255,255,.07); overflow: hidden; margin: 10px 0 4px; }
.sr-progress span { display: block; height: 100%; background: linear-gradient(90deg, #ffb347, #ff7a45); border-radius: 99px; transition: width 400ms ease; }
.sr-part-hint { font-size: 10px; color: #8b93a2; margin-top: 4px; }
.sr-scenes { margin-top: 12px; display: flex; flex-direction: column; gap: 6px; }
.sr-scene { display: flex; gap: 8px; align-items: flex-start; padding: 7px 8px; background: rgba(0,0,0,.22); border-radius: 8px; border-left: 2px solid rgba(255,179,71,.35); }
.sr-scene-index { font-size: 9px; color: #6f7787; font-weight: 700; width: 14px; flex: none; padding-top: 2px; }
.sr-scene-copy { min-width: 0; }
.sr-scene-set { font-size: 9px; color: #8e95a4; letter-spacing: .1em; text-transform: uppercase; font-weight: 700; }
.sr-scene-caption { font-size: 10.5px; color: #d5d2cb; line-height: 1.42; margin-top: 2px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
.sr-scene-voice { font-size: 9.5px; color: #9aa3b2; line-height: 1.4; margin-top: 4px; font-style: italic; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.sr-render-panel { border: 1px solid rgba(255,255,255,.08); border-radius: 12px; padding: 13px; background: linear-gradient(160deg, rgba(255,179,71,.06), rgba(255,255,255,.015)); margin-bottom: 12px; }
.sr-render-panel .sr-button { width: 100%; justify-content: center; margin-top: 9px; }
.sr-file { font-size: 9.5px; color: #6f7787; word-break: break-all; line-height: 1.45; margin-top: 8px; }
.sr-empty { padding: 22px 14px; text-align: center; color: #7f8796; font-size: 11.5px; line-height: 1.6; border: 1px dashed rgba(255,255,255,.09); border-radius: 12px; }
.sr-error { margin: 0 22px 14px; padding: 10px 12px; border-radius: 9px; background: rgba(255, 90, 74, .1); border: 1px solid rgba(255,90,74,.25); color: #ffb1a7; font-size: 11.5px; line-height: 1.5; }
.sr-loading { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: #8b93a2; font-size: 12px; }
.sr-spinner { width: 26px; height: 26px; border-radius: 99px; border: 2px solid rgba(255,255,255,.1); border-top-color: #ffb347; animation: sr-spin .8s linear infinite; }
.sr-toolcard { border: 1px solid rgba(255,255,255,.09); border-radius: 12px; background: linear-gradient(160deg, rgba(255,179,71,.055), rgba(255,255,255,.018)); padding: 11px 12px; font-family: "Inter", system-ui, sans-serif; max-width: 560px; }
.sr-toolcard-head { display: flex; align-items: center; gap: 8px; }
.sr-toolcard-mark { width: 24px; height: 24px; border-radius: 7px; background: linear-gradient(145deg,#ffc25e,#ee8a34); color: #180b01; display: grid; place-items: center; flex: none; }
.sr-toolcard-title { font-size: 12px; font-weight: 750; color: var(--dsw-alias-label-primary, #f4f1ea); }
.sr-toolcard-sub { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8b93a2); margin-top: 2px; }
.sr-toolcard-body { display: flex; gap: 12px; margin-top: 10px; align-items: flex-start; }
.sr-toolcard-video { width: 150px; aspect-ratio: 9/16; border-radius: 10px; overflow: hidden; background: #000; border: 1px solid rgba(255,255,255,.1); flex: none; }
.sr-toolcard-video video { width: 100%; height: 100%; object-fit: cover; display: block; }
.sr-toolcard-info { min-width: 0; flex: 1; }
.sr-toolcard-row { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--dsw-alias-label-secondary, #c9ccd4); margin-bottom: 5px; flex-wrap: wrap; }
.sr-toolcard-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }
.sr-toolcard .sr-button { height: 27px; font-size: 10.5px; padding: 0 9px; }
.sr-toolcard-pending { display: flex; align-items: center; gap: 8px; font-size: 11px; color: var(--dsw-alias-label-secondary, #b6bac4); padding: 3px 0; }
.sr-header-action { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 8px; border-radius: var(--dsw-radius-sm, 7px); border: 0; background: transparent; color: var(--dsw-alias-label-tertiary, #8b93a2); font-size: 12px; font-weight: 600; cursor: pointer; }
.sr-header-action:hover { background: rgba(255,255,255,.06); color: var(--dsw-alias-label-primary, #fff); }
.sr-header-action svg { color: #ffb347; }
@media (max-width: 980px) {
  .sr-body { grid-template-columns: 230px minmax(0,1fr); }
  .sr-side.right { display: none; }
  .sr-phone { height: min(100%, 480px); }
}
@media (max-width: 720px) {
  .sr-root { padding: 0; }
  .sr-shell { border-radius: 0; height: 100vh; max-height: none; }
  .sr-body { grid-template-columns: 1fr; grid-template-rows: minmax(0,1fr); }
  .sr-side { display: none; }
  .sr-stage { padding: 12px; }
  .sr-phone { height: min(100%, 60vh); }
  .sr-stage-head { flex-direction: column; }
  .sr-stage-actions { margin-left: 0; }
}
`
