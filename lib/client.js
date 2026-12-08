window.__ModuleLoader__.load({
  id: "dsh-storyreel",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

    // src/client/index.tsx
    var index_exports = {};
    __export(index_exports, {
      apply: () => apply,
      inject: () => inject
    });
    module.exports = __toCommonJS(index_exports);

    // src/client/icons.tsx
    var import_jsx_runtime = require("react/jsx-runtime");
    function Svg({ size: size2 = 16, children, ...props }) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: size2, height: size2, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, ...props, children });
    }
    function FilmIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "18", height: "16", rx: "3" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" })
      ] });
    }
    function PlayIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 5.5v13l11-6.5z", fill: "currentColor", stroke: "none" }) });
    }
    function CloseIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 6l12 12M18 6L6 18" }) });
    }
    function RefreshIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20 11a8 8 0 1 0-2.3 5.7" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20 4v7h-7" })
      ] });
    }
    function SparkIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" })
      ] });
    }
    function ChevronIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9 6l6 6-6 6" }) });
    }
    function FolderIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }) });
    }
    function DownloadIcon(props) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3v12m0 0l-4-4m4 4l4-4M4 21h16" }) });
    }

    // src/client/RenderCard.tsx
    var import_react2 = require("react");

    // src/client/studio.tsx
    var import_react = require("react");
    var import_client = require("react-dom/client");

    // src/client/api.ts
    var BASE = "/storyreel-api";
    async function request(path, init) {
      const response = await fetch(`${BASE}${path}`, {
        credentials: "same-origin",
        ...init,
        headers: {
          ...init?.body === void 0 ? {} : { "content-type": "application/json" },
          ...init?.headers
        }
      });
      const text = await response.text();
      let body = void 0;
      try {
        body = text === "" ? void 0 : JSON.parse(text);
      } catch {
        body = void 0;
      }
      if (!response.ok) {
        const message = typeof body === "object" && body !== null && "error" in body ? String(body.error) : `StoryReel request failed (${response.status})`;
        throw new Error(message);
      }
      return body;
    }
    async function fetchProjects() {
      return request("/projects");
    }
    async function fetchProject(projectId) {
      return request(`/projects/${encodeURIComponent(projectId)}`);
    }
    async function startRender(projectId, parts) {
      await request(`/projects/${encodeURIComponent(projectId)}/render`, {
        method: "POST",
        body: JSON.stringify(parts === void 0 ? {} : { parts })
      });
    }

    // src/client/styles.ts
    var STYLE_ID = "storyreel-styles";
    var CSS = String.raw`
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
    `;

    // src/client/studio.tsx
    var import_jsx_runtime2 = require("react/jsx-runtime");
    var active = null;
    function openStudio(projectId) {
      ensureStyles();
      closeStudio();
      const host = document.createElement("div");
      host.className = "sr-portal";
      document.body.appendChild(host);
      const root = (0, import_client.createRoot)(host);
      active = { root, host };
      root.render(/* @__PURE__ */ (0, import_jsx_runtime2.jsx)(StudioApp, { initialProjectId: projectId, onClose: closeStudio }));
    }
    function closeStudio() {
      if (active === null) return;
      active.root.unmount();
      active.host.remove();
      active = null;
      document.body.style.overflow = "";
    }
    function formatSeconds(seconds) {
      if (!Number.isFinite(seconds) || seconds <= 0) return "\u2014";
      const whole = Math.round(seconds);
      return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
    }
    function formatBytes(bytes) {
      if (bytes === void 0 || bytes <= 0) return "";
      if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    function voiceLabel(voice) {
      if (voice === void 0) return "No voice";
      if (voice.provider === "none") return "Score only";
      const name = (voice.name ?? voice.provider).replace(/^en-[A-Z]+-/, "").replace(/Neural$/, "").replace(/([a-z])([A-Z])/g, "$1 $2");
      return `${voice.provider === "edge" ? "Neural" : "Local"} \xB7 ${name}`;
    }
    function statusLabel(part) {
      if (part.status === "rendering") return "Rendering";
      if (part.status === "error") return "Failed";
      if (part.status === "ready") return "Ready";
      return part.scenes.length === 0 ? "Empty" : "Draft";
    }
    function StudioApp({ initialProjectId, onClose }) {
      const [projects, setProjects] = (0, import_react.useState)(null);
      const [root, setRoot] = (0, import_react.useState)("");
      const [selectedId, setSelectedId] = (0, import_react.useState)(initialProjectId ?? null);
      const [detail, setDetail] = (0, import_react.useState)(null);
      const [selectedPartId, setSelectedPartId] = (0, import_react.useState)(null);
      const [error, setError] = (0, import_react.useState)(null);
      const [busy, setBusy] = (0, import_react.useState)(false);
      const [refreshing, setRefreshing] = (0, import_react.useState)(false);
      const [forcePoll, setForcePoll] = (0, import_react.useState)(false);
      const watchRef = (0, import_react.useRef)(null);
      const loadProjects = (0, import_react.useCallback)(async () => {
        const data = await fetchProjects();
        setProjects(data.projects);
        setRoot(data.root);
        setSelectedId((current) => {
          if (current !== null && data.projects.some((project) => project.id === current)) return current;
          return initialProjectId !== void 0 && data.projects.some((project) => project.id === initialProjectId) ? initialProjectId : data.projects[0]?.id ?? null;
        });
      }, [initialProjectId]);
      const loadDetail = (0, import_react.useCallback)(async (projectId) => {
        const data = await fetchProject(projectId);
        setDetail(data);
        setSelectedPartId((current) => {
          if (current !== null && data.partViews.some((part) => part.id === current)) return current;
          return data.partViews.find((part) => part.videoUrl !== void 0)?.id ?? data.partViews[0]?.id ?? null;
        });
      }, []);
      (0, import_react.useEffect)(() => {
        let cancelled = false;
        loadProjects().catch((cause) => {
          if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
        });
        return () => {
          cancelled = true;
        };
      }, [loadProjects]);
      (0, import_react.useEffect)(() => {
        if (selectedId === null) {
          setDetail(null);
          return;
        }
        let cancelled = false;
        setDetail((current) => current?.id === selectedId ? current : null);
        loadDetail(selectedId).catch((cause) => {
          if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
        });
        return () => {
          cancelled = true;
        };
      }, [selectedId, loadDetail]);
      const isRendering = detail?.parts.some((part) => part.status === "rendering") === true;
      (0, import_react.useEffect)(() => {
        if (!isRendering && !forcePoll || selectedId === null) return;
        let cancelled = false;
        const tick = async () => {
          try {
            const data = await fetchProject(selectedId);
            if (cancelled) return;
            setDetail(data);
            const watch = watchRef.current;
            if (watch !== null && Date.now() - watch.startedAt > 3e3) {
              const target = data.partViews.filter((part) => watch.ids.has(part.id));
              const settled = target.length > 0 && target.every((part) => part.status === "ready" || part.status === "error");
              if (settled) {
                watchRef.current = null;
                setForcePoll(false);
                void loadProjects().catch(() => void 0);
              }
              if (Date.now() - watch.startedAt > 18e4) {
                watchRef.current = null;
                setForcePoll(false);
              }
            }
          } catch {
          }
        };
        const timer = window.setInterval(() => {
          void tick();
        }, 1500);
        void tick();
        return () => {
          cancelled = true;
          window.clearInterval(timer);
        };
      }, [isRendering, forcePoll, selectedId, loadProjects]);
      (0, import_react.useEffect)(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (event) => {
          if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => {
          document.body.style.overflow = previous;
          window.removeEventListener("keydown", onKey);
        };
      }, [onClose]);
      const selectedProject = projects?.find((project) => project.id === selectedId) ?? null;
      const selectedPart = (0, import_react.useMemo)(
        () => detail?.partViews.find((part) => part.id === selectedPartId) ?? detail?.partViews[0] ?? null,
        [detail, selectedPartId]
      );
      const refresh = async () => {
        setRefreshing(true);
        setError(null);
        try {
          await loadProjects();
          if (selectedId !== null) await loadDetail(selectedId);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setRefreshing(false);
        }
      };
      const render = async (parts) => {
        if (selectedId === null || busy) return;
        setBusy(true);
        setError(null);
        try {
          await startRender(selectedId, parts);
          const targets = new Set(parts ?? detail?.partViews.filter((part) => part.scenes.length > 0).map((part) => part.id) ?? []);
          watchRef.current = { ids: targets, startedAt: Date.now() };
          setForcePoll(true);
          setDetail((current) => current === null ? current : {
            ...current,
            parts: current.parts.map((part) => targets.has(part.id) ? { ...part, status: "rendering", progress: 1, stage: "Starting" } : part),
            partViews: current.partViews.map((part) => targets.has(part.id) ? { ...part, status: "rendering", progress: 1, stage: "Starting" } : part)
          });
          await loadProjects();
        } catch (cause) {
          watchRef.current = null;
          setForcePoll(false);
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      };
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "div",
        {
          className: "sr-root",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "StoryReel studio",
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) onClose();
          },
          children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-shell", onMouseDown: (event) => event.stopPropagation(), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("header", { className: "sr-top", children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-brand", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-brand-mark", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FilmIcon, { size: 18 }) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-brand-name", children: "StoryReel" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-brand-sub", children: "Vertical story studio \xB7 9:16" })
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-top-spacer" }),
              selectedProject !== null ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "sr-button", onClick: () => void refresh(), disabled: refreshing, children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RefreshIcon, { size: 13 }),
                " Refresh"
              ] }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "sr-icon-button", onClick: onClose, "aria-label": "Close StoryReel", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CloseIcon, { size: 16 }) })
            ] }),
            error !== null ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-error", role: "alert", children: error }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-body", children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("aside", { className: "sr-side", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-section", children: "Series" }),
                projects === null ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-loading", style: { minHeight: 180 }, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-spinner" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "Loading library\u2026" })
                ] }) : projects.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-empty", children: [
                  "No stories yet.",
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("br", {}),
                  "Ask the agent: \u201CCreate a 3-part StoryReel about what happens when the whole city goes dark.\u201D"
                ] }) : projects.map((project) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "sr-project",
                    "data-active": project.id === selectedId,
                    onClick: () => {
                      setSelectedId(project.id);
                      setError(null);
                    },
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-project-poster", children: project.posterUrl === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FilmIcon, { size: 20 }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("img", { src: project.posterUrl, alt: "", loading: "lazy" }) }),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "sr-project-copy", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-project-title", children: project.title }),
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "sr-project-meta", children: [
                          project.protagonistName,
                          project.protagonistAge === void 0 ? "" : `, ${project.protagonistAge}`,
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-dot" }),
                          project.partCount,
                          " ",
                          project.partCount === 1 ? "part" : "parts",
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-dot ready" }),
                          project.readyCount,
                          " ready"
                        ] })
                      ] })
                    ]
                  },
                  project.id
                )),
                root !== "" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-file", title: root, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FolderIcon, { size: 10, style: { verticalAlign: "-1px", marginRight: 4 } }),
                  "Library \xB7 ",
                  root.split(/[\\/]/).pop() ?? "storyreel"
                ] }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("main", { className: "sr-stage", children: selectedProject === null ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-empty", style: { maxWidth: 360 }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SparkIcon, { size: 22, style: { color: "#ffb347", marginBottom: 8 } }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("br", {}),
                "Create your first vertical story with the agent, then watch every part here."
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-stage-head", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-stage-title", children: selectedProject.title }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-stage-sub", children: selectedProject.premise }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-meta-row", style: { marginTop: 9 }, children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "sr-chip", children: [
                        "Protagonist \xB7 ",
                        selectedProject.protagonistName,
                        selectedProject.protagonistAge === void 0 ? "" : `, ${selectedProject.protagonistAge}`
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "sr-chip", children: [
                        "Voice \xB7 ",
                        selectedProject.voice.provider === "none" ? "off" : selectedProject.voice.provider
                      ] })
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-stage-actions", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: "sr-button primary",
                      disabled: busy || isRendering || detail === null,
                      onClick: () => void render(),
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PlayIcon, { size: 12 }),
                        " ",
                        isRendering ? "Rendering\u2026" : "Render all"
                      ]
                    }
                  ) })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-phone-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-phone", children: selectedPart?.videoUrl !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                    "video",
                    {
                      src: selectedPart.videoUrl,
                      poster: selectedPart.posterUrl,
                      controls: true,
                      playsInline: true,
                      preload: "metadata"
                    },
                    `${selectedPart.id}:${selectedPart.videoUrl}`
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "sr-phone-badge", children: [
                    statusLabel(selectedPart),
                    " \xB7 ",
                    formatSeconds(selectedPart.duration)
                  ] })
                ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-phone-empty", style: { "--sr-accent": selectedProject.accent }, children: [
                  selectedPart?.status === "rendering" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-spinner" }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-phone-empty-mark", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FilmIcon, { size: 24 }) }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-phone-empty-title", children: selectedPart?.status === "rendering" ? selectedPart.stage ?? "Rendering" : selectedPart?.scenes.length === 0 ? "Empty part" : "Not rendered yet" }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-phone-empty-sub", children: selectedPart?.status === "rendering" ? `${selectedPart.progress ?? 0}% \u2014 the vertical cut is being prepared.` : selectedPart?.scenes.length === 0 ? "Ask the agent to write this part, or write the next one." : "Render this part to watch the vertical cut with captions, score, and sound design." })
                ] }) }) }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-tabs", role: "tablist", "aria-label": "Parts", children: detail?.partViews.map((part, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                  "button",
                  {
                    type: "button",
                    role: "tab",
                    "aria-selected": part.id === selectedPart?.id,
                    className: "sr-tab",
                    "data-active": part.id === selectedPart?.id,
                    onClick: () => setSelectedPartId(part.id),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-tab-dot" }),
                      " Part ",
                      index + 1
                    ]
                  },
                  part.id
                )) })
              ] }) }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("aside", { className: "sr-side right", children: selectedPart !== null ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-part-card", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-part-card-head", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-part-card-title", children: selectedPart.title }),
                      selectedPart.hook !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-part-card-hook", children: selectedPart.hook }) : null
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `sr-status ${selectedPart.status}`, children: statusLabel(selectedPart) })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-meta-row", style: { marginTop: 9 }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "sr-chip", children: [
                      selectedPart.scenes.length,
                      " scenes"
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-chip", children: formatSeconds(selectedPart.duration) }),
                    selectedPart.bytes !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-chip", children: formatBytes(selectedPart.bytes) }) : null,
                    selectedPart.voice !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-chip", children: voiceLabel(selectedPart.voice) }) : null
                  ] }),
                  selectedPart.status === "rendering" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-progress", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { width: `${selectedPart.progress ?? 2}%` } }) }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-part-hint", children: [
                      selectedPart.stage ?? "Rendering",
                      " \u2014 ",
                      selectedPart.progress ?? 0,
                      "%"
                    ] })
                  ] }) : null,
                  selectedPart.error !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-part-hint", style: { color: "#ff9b8d" }, children: selectedPart.error }) : null,
                  selectedPart.voice?.warning !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-part-hint", style: { color: "#e8c07a" }, children: selectedPart.voice.warning }) : null,
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: "sr-button primary",
                      style: { width: "100%", justifyContent: "center", marginTop: 11 },
                      disabled: busy || isRendering || selectedPart.scenes.length === 0,
                      onClick: () => void render([selectedPart.id]),
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PlayIcon, { size: 12 }),
                        " ",
                        selectedPart.videoUrl === void 0 ? "Render this part" : "Re-render part"
                      ]
                    }
                  ),
                  selectedPart.videoUrl !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-file", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { href: selectedPart.videoUrl, download: true, style: { color: "#c6c9d1" }, children: "Download MP4" }),
                    selectedPart.posterUrl !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
                      " \xB7 ",
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { href: selectedPart.posterUrl, download: true, style: { color: "#c6c9d1" }, children: "Poster" })
                    ] }) : null
                  ] }) : null
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-panel-title", children: "Storyboard" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-scenes", children: selectedPart.scenes.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-empty", children: "No scenes yet. Ask the agent to write this part." }) : selectedPart.scenes.map((scene, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-scene", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "sr-scene-index", children: String(index + 1).padStart(2, "0") }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-scene-copy", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-scene-set", children: [
                      scene.set,
                      " \xB7 ",
                      scene.duration.toFixed(1),
                      "s"
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-scene-caption", children: scene.title?.text ?? scene.captions.join(" ") }),
                    scene.narration !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-scene-voice", children: [
                      "\u201C",
                      scene.narration,
                      "\u201D"
                    ] }) : null
                  ] })
                ] }, scene.id)) }),
                selectedProject !== null ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "sr-file", style: { marginTop: 14 }, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChevronIcon, { size: 10, style: { verticalAlign: "-1px", marginRight: 3 } }),
                  "Every render writes MP4, ASS, SRT, and a poster into the project's renders folder."
                ] }) : null
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sr-empty", children: "Select a part to see its storyboard." }) })
            ] })
          ] })
        }
      );
    }
    function ensureStyles() {
      if (document.querySelector('style[data-plugin-css="storyreel"]') !== null) return;
      const style = document.createElement("style");
      style.dataset.pluginCss = "storyreel";
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    // src/client/RenderCard.tsx
    var import_jsx_runtime3 = require("react/jsx-runtime");
    function resultPayload(block) {
      if (block.isError) return null;
      const content = block.content;
      const text = content.find((item) => item.type === "text" && typeof item.text === "string");
      if (text === void 0 || text.text === void 0) return null;
      try {
        const value = JSON.parse(text.text);
        if (typeof value !== "object" || value === null) return null;
        const record = value;
        if (typeof record.projectId !== "string" || typeof record.projectTitle !== "string" || !Array.isArray(record.parts)) return null;
        const parts = record.parts.filter((part) => {
          if (typeof part !== "object" || part === null) return false;
          const row = part;
          return typeof row.partId === "string" && typeof row.title === "string" && typeof row.url === "string" && typeof row.posterUrl === "string" && typeof row.duration === "number" && typeof row.bytes === "number";
        });
        if (parts.length === 0) return null;
        return {
          projectId: record.projectId,
          projectTitle: record.projectTitle,
          parts,
          ...typeof record.projectDir === "string" ? { projectDir: record.projectDir } : {},
          ...typeof record.note === "string" ? { note: record.note } : {}
        };
      } catch {
        return null;
      }
    }
    function duration(seconds) {
      const whole = Math.round(seconds);
      return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
    }
    function size(bytes) {
      return bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
    }
    function Pending({ stage }) {
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-toolcard-mark", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FilmIcon, { size: 13 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-title", children: "StoryReel" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-sub", children: stage })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-spinner", style: { width: 14, height: 14, marginLeft: "auto" } })
      ] }) });
    }
    function RenderCard(props) {
      if (props.phase === "preparing") return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Pending, { stage: "Preparing the render\u2026" });
      if (props.phase === "start") return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Pending, { stage: "Directing scenes, captions, and score\u2026" });
      const payload = resultPayload(props.block);
      if (payload === null) {
        const content = props.block.content;
        const text = content.find((item) => item.type === "text" && typeof item.text === "string");
        const message = props.block.error?.code ?? (text?.text?.split("\n")[0] ?? "The render did not finish.");
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard", style: { borderColor: "rgba(255,90,74,.25)" }, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-toolcard-mark", style: { filter: "saturate(.4)" }, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FilmIcon, { size: 13 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-title", children: "StoryReel \xB7 render failed" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-sub", children: message })
          ] })
        ] }) });
      }
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(RenderedCard, { payload });
    }
    function RenderedCard({ payload }) {
      const [index, setIndex] = (0, import_react2.useState)(0);
      const active2 = payload.parts[Math.min(index, payload.parts.length - 1)] ?? payload.parts[0];
      if (active2 === void 0) return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Pending, { stage: "No playable part in the render." });
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-toolcard-mark", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FilmIcon, { size: 13 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { minWidth: 0 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-title", children: payload.projectTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-sub", children: [
              payload.parts.length,
              " ",
              payload.parts.length === 1 ? "part" : "parts",
              " rendered \xB7 vertical 9:16"
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "button",
            {
              type: "button",
              className: "sr-button primary",
              style: { marginLeft: "auto", height: 27 },
              onClick: () => openStudio(payload.projectId),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PlayIcon, { size: 11 }),
                " Open studio"
              ]
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-body", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-video", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("video", { src: active2.url, poster: active2.posterUrl, controls: true, playsInline: true, preload: "metadata" }, active2.url) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-info", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("strong", { style: { color: "var(--dsw-alias-label-primary, #fff)" }, children: active2.title }),
              payload.parts.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "sr-chip", children: [
                "Part ",
                index + 1,
                " / ",
                payload.parts.length
              ] }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "sr-toolcard-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-chip", children: duration(active2.duration) }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-chip", children: size(active2.bytes) }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-chip", children: "1080 \xD7 1920" }),
              active2.voice !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "sr-chip", children: active2.voice.provider === "none" ? "Score only" : active2.voice.provider === "edge" ? `Neural \xB7 ${(active2.voice.name ?? "").replace(/^en-[A-Z]+-/, "").replace(/Neural$/, "")}` : "Local voice" }) : null
            ] }),
            payload.parts.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { display: "flex", gap: 5, flexWrap: "wrap", marginTop: 4 }, children: payload.parts.map((part, partIndex) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
              "button",
              {
                type: "button",
                className: "sr-tab",
                "data-active": partIndex === index,
                style: { height: 24, fontSize: 10 },
                onClick: () => setIndex(partIndex),
                children: [
                  "Part ",
                  partIndex + 1
                ]
              },
              part.partId
            )) }) : null,
            payload.note !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-row", style: { marginTop: 7, color: "var(--dsw-alias-label-tertiary, #8b93a2)", fontSize: 10.5 }, children: payload.note }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "sr-toolcard-actions", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("a", { className: "sr-button", href: active2.url, download: true, title: active2.videoPath, children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(DownloadIcon, { size: 11 }),
              " Download MP4"
            ] }) })
          ] })
        ] })
      ] });
    }

    // src/client/index.tsx
    var import_jsx_runtime4 = require("react/jsx-runtime");
    var inject = ["slots"];
    function StoryReelAction() {
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          type: "button",
          className: "sr-header-action",
          title: "Open the StoryReel vertical studio",
          onClick: () => openStudio(),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FilmIcon, { size: 14 }),
            "StoryReel"
          ]
        }
      );
    }
    function apply(ctx) {
      ctx.effect(() => {
        let style = document.querySelector(`style[data-plugin-css="storyreel"]`);
        if (style === null) {
          style = document.createElement("style");
          style.dataset.pluginCss = "storyreel";
          style.id = STYLE_ID;
          style.textContent = CSS;
          document.head.appendChild(style);
        }
        return () => {
          closeStudio();
          style?.remove();
        };
      }, "storyreel: styles and modal lifetime");
      ctx.slots.inject("conversation.session.header.actions", () => ctx.slots.register({
        name: "conversation.session.header.actions",
        id: "storyreel",
        order: 24
      }, StoryReelAction));
      ctx.slots.inject("tool.call.toolview", () => ctx.slots.register({
        name: "tool.call.toolview",
        key: "story_video_render"
      }, RenderCard));
    }

    return module.exports;
  }
});
