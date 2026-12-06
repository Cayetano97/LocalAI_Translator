import i18n from "./i18n";
import { normalizeInputText } from "./lib/normalize";
import { preloadLocale } from "./i18n";
import {
  state,
  on,
  requestTranslation,
  downloadModel,
  deleteModel,
  checkCachedModels,
  swapLanguages,
} from "./state";
import {
  TRANSLATION_LANGUAGES,
  UI_LANGUAGES,
  canTranslate,
  getModelName,
  resolveValidPair,
  type LanguageInfo,
} from "./lib/languages";
import { CHUNK_LIMIT_NOTICE, MAX_CHUNKS } from "./lib/chunking";

// ── Icons (SVG) ──

const icons = {
  settings: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`,
  swap: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>`,
  copy: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  check: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  x: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  xSmall: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  loader: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`,
  trash: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  warning: `<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
};

// ── Helpers ──

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── DOM References ──

let root: HTMLElement;
let inputTextarea: HTMLTextAreaElement;
let outputTextarea: HTMLTextAreaElement;
let sourceSelect: HTMLSelectElement;
let targetSelect: HTMLSelectElement;
let headerTitle: HTMLElement;
let headerSubtitle: HTMLElement;
let langSelect: HTMLSelectElement;
let charCountIn: HTMLElement;
let charCountOut: HTMLElement;
let copyBtn: HTMLButtonElement;
let clearBtn: HTMLButtonElement;
let swapBtn: HTMLButtonElement;
let settingsBtn: HTMLButtonElement;
let dialogEl: HTMLDivElement;
let installedListEl: HTMLElement;
let dlSourceSelect: HTMLSelectElement;
let dlTargetSelect: HTMLSelectElement;
let dlButton: HTMLButtonElement;
let statusEl: HTMLElement;
// Pair chosen in the settings sheet; independent from the translation pair so
// browsing downloads never changes what is being translated.
let downloadPair: { source: string; target: string } | null = null;

// ── Build UI ──

function buildOptionsHtml(languages: LanguageInfo[]): string {
  const installed = languages.filter((l) =>
    state.cachedModels.some((m) => m.split("-").includes(l.code)),
  );
  const notInstalled = languages.filter((l) => !installed.some((i) => i.code === l.code));
  // Native names only: they stay short enough for the narrow mobile selects
  // and are read with the correct language by screen readers.
  const option = (l: LanguageInfo): string =>
    `<option value="${l.code}" lang="${l.code}">${esc(l.label)}</option>`;

  let html = "";
  if (installed.length > 0) {
    html += `<optgroup label="${esc(i18n.t("models.installed"))}">${installed.map(option).join("")}</optgroup>`;
  }
  if (notInstalled.length > 0) {
    html += `<optgroup label="${esc(i18n.t("models.download_available"))}">${notInstalled.map(option).join("")}</optgroup>`;
  }
  return html;
}

function sourceOptions(target: string): LanguageInfo[] {
  return TRANSLATION_LANGUAGES.filter((l) => l.code !== target && canTranslate(l.code, target));
}

function targetOptions(source: string): LanguageInfo[] {
  return TRANSLATION_LANGUAGES.filter((l) => l.code !== source && canTranslate(source, l.code));
}

// Keep the selected pair valid (e.g. after a swap that has no model), falling
// back to a supported direction while preserving the source when possible.
function ensureValidPair(): void {
  const [source, target] = resolveValidPair(state.sourceLang, state.targetLang);
  state.sourceLang = source;
  state.targetLang = target;
}

function buildUI(): void {
  root.innerHTML = `
      <div class="app-root min-h-screen bg-background text-foreground selection:bg-primary/20 flex flex-col items-center p-3 sm:p-4 md:p-6 font-sans">
      <a id="skip-link" href="#input-textarea" class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"></a>
      <div id="app-content" class="w-full max-w-6xl space-y-5 sm:space-y-6 md:space-y-8 animate-slide-in">

        <!-- Header -->
        <header class="flex items-center justify-between gap-4 py-2 px-1">
            <div class="flex items-center gap-2 sm:gap-3 shrink-0">
            <div class="bg-primary/20 p-1.5 sm:p-2 rounded-xl shadow-lg border border-primary/30 backdrop-blur-md">
              <img src="/favicon.png" alt="" width="24" height="24" class="h-5 w-5 sm:h-6 sm:w-6 object-contain" />
            </div>
            <div class="flex flex-col -space-y-0.5 sm:-space-y-1">
              <h1 class="text-sm sm:text-lg md:text-xl font-black tracking-tighter text-foreground" id="header-title"></h1>
              <span class="text-[7px] sm:text-[9px] md:text-[10px] font-bold uppercase tracking-[0.15em] sm:tracking-[0.2em] text-primary" id="header-subtitle">Local AI</span>
            </div>
          </div>
          <div class="flex items-center gap-1.5 sm:gap-2">
            <select id="lang-select" class="h-9 sm:h-10 min-w-0 w-[90px] sm:w-auto sm:min-w-[130px] rounded-2xl border-white/5 bg-white/5 backdrop-blur-xl text-[10px] sm:text-xs font-bold px-2.5 sm:px-4 hover:bg-white/10 transition-colors shadow-sm cursor-pointer" aria-label="UI language"></select>
            <button id="settings-btn" class="h-9 w-9 sm:h-10 sm:w-10 rounded-full hover:bg-secondary flex items-center justify-center shrink-0 transition-colors text-muted-foreground hover:text-foreground" aria-label="Settings" aria-controls="settings-dialog" aria-expanded="false">${icons.settings}</button>
          </div>
        </header>

        <main class="space-y-5 sm:space-y-6 md:space-y-8">
        <!-- Main Panel -->
        <div class="grid gap-4 md:gap-0 glass rounded-3xl overflow-visible transition-shadow duration-500 hover:shadow-primary/5">
          <div class="flex items-center justify-between p-2 sm:p-3 md:p-5 bg-white/5 border-b border-white/5 rounded-t-3xl backdrop-blur-md gap-1">
            <div class="flex items-center gap-1 sm:gap-3 flex-1 min-w-0 max-w-[38%] sm:max-w-[42%] md:max-w-[45%]">
              <select id="source-select" class="h-9 sm:h-10 md:h-12 border-none bg-transparent hover:bg-white/5 px-1.5 sm:px-2 md:px-4 text-[11px] sm:text-sm md:text-base font-bold focus:ring-0 truncate rounded-xl transition-colors cursor-pointer w-full" aria-label="Source language"></select>
            </div>
            <button id="swap-btn" class="h-9 w-9 sm:h-10 sm:w-10 md:h-12 md:w-12 rounded-xl sm:rounded-2xl bg-secondary hover:bg-primary hover:text-primary-foreground flex items-center justify-center shrink-0 mx-0.5 sm:mx-2 shadow-lg active:scale-90 transition duration-300" aria-label="Swap languages">${icons.swap}</button>
            <div class="flex items-center gap-1 sm:gap-3 justify-end flex-1 min-w-0 max-w-[38%] sm:max-w-[42%] md:max-w-[45%] text-right">
              <select id="target-select" class="h-9 sm:h-10 md:h-12 border-none bg-transparent hover:bg-white/5 px-1.5 sm:px-2 md:px-4 text-[11px] sm:text-sm md:text-base font-bold focus:ring-0 truncate rounded-xl transition-colors text-right cursor-pointer w-full" aria-label="Target language"></select>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/5 rounded-b-3xl overflow-hidden">
            <!-- Input -->
            <div class="relative group/input p-2">
              <textarea id="input-textarea" class="min-h-[150px] sm:min-h-[220px] md:min-h-[300px] lg:min-h-[450px] border-none focus-visible:ring-0 text-base sm:text-lg md:text-xl lg:text-2xl resize-none p-4 sm:p-5 md:p-7 lg:p-10 pr-12 sm:pr-14 md:pr-16 lg:pr-20 pb-9 sm:pb-10 md:pb-10 bg-transparent leading-relaxed transition-colors placeholder:text-muted-foreground/80 font-medium w-full outline-none" placeholder="" dir="auto" aria-describedby="char-count-in-group" aria-label="Source text"></textarea>
              <button id="clear-btn" class="absolute top-3 sm:top-4 md:top-6 right-3 sm:right-4 md:right-6 h-8 w-8 sm:h-9 sm:w-9 rounded-xl hover:bg-white/10 text-muted-foreground hover:text-primary transition active:scale-95 items-center justify-center hidden" aria-label="Clear text">${icons.xSmall}</button>
              <div id="char-count-in-group" class="pointer-events-none absolute bottom-3 sm:bottom-4 md:bottom-6 right-3 sm:right-4 md:right-6 text-[9px] sm:text-[10px] font-bold tracking-widest text-muted-foreground uppercase"><span id="char-count-in">0</span> <span id="char-label-in"></span></div>
            </div>
            <!-- Output -->
            <div class="relative bg-primary/[0.03] group/output p-2">
              <textarea id="output-textarea" readonly class="min-h-[150px] sm:min-h-[220px] md:min-h-[300px] lg:min-h-[450px] border-none focus-visible:ring-0 text-base sm:text-lg md:text-xl lg:text-2xl resize-none p-4 sm:p-5 md:p-7 lg:p-10 pt-12 sm:pt-14 md:pt-16 lg:pt-16 pb-9 sm:pb-10 md:pb-10 bg-transparent leading-relaxed transition-colors placeholder:text-muted-foreground/80 font-medium text-primary w-full outline-none cursor-default" placeholder="" dir="auto" aria-describedby="char-count-out-group" aria-label="Translation output"></textarea>
              <div class="absolute top-3 sm:top-4 md:top-6 right-3 sm:right-4 md:right-6 transition">
                <button id="copy-btn" class="h-8 sm:h-9 md:h-10 gap-1.5 sm:gap-2.5 rounded-xl sm:rounded-2xl shadow-xl bg-white/10 backdrop-blur-xl border border-white/10 hover:bg-primary hover:text-primary-foreground disabled:opacity-30 transition font-bold px-3 sm:px-4 md:px-5 inline-flex items-center" disabled aria-label="Copy translation">
                  <span id="copy-icon"></span>
                  <span id="copy-label" class="text-[10px] sm:text-xs uppercase tracking-wider"></span>
                </button>
              </div>
              <div id="char-count-out-group" class="pointer-events-none absolute bottom-3 sm:bottom-4 md:bottom-6 right-3 sm:right-4 md:right-6 text-[9px] sm:text-[10px] font-bold tracking-widest text-muted-foreground uppercase"><span id="char-count-out">0</span> <span id="char-label-out"></span></div>
            </div>
          </div>
        </div>

        <!-- Status -->
        <div class="flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4 px-1 sm:px-2">
          <div class="w-full min-h-[18px] sm:min-h-[20px]" id="status-bar"></div>
          <div id="announcer" class="sr-only" aria-live="polite" aria-atomic="true"></div>
        </div>
        </main>
      </div>
    </div>

    <!-- Settings Dialog -->
    <div id="settings-dialog" class="settings-sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title" aria-describedby="settings-desc" hidden>
      <div class="sheet-backdrop" tabindex="-1"></div>
      <div class="sheet-content">
        <div class="flex items-start justify-between gap-3 mb-5 sm:mb-6">
          <div class="min-w-0">
            <h2 class="text-base sm:text-lg font-semibold text-foreground" id="settings-title"></h2>
            <p class="text-xs sm:text-sm text-muted-foreground" id="settings-desc"></p>
          </div>
          <button id="close-dialog" class="h-8 w-8 sm:h-9 sm:w-9 rounded-lg hover:bg-secondary flex items-center justify-center shrink-0 text-muted-foreground hover:text-foreground transition-colors" aria-label="Close settings">${icons.x}</button>
        </div>

        <div class="space-y-6 sm:space-y-8">
          <div class="space-y-3 sm:space-y-4">
            <h3 class="text-[11px] sm:text-sm font-semibold uppercase tracking-wider text-muted-foreground" id="installed-label"></h3>
            <div id="installed-list"></div>
          </div>

          <div class="space-y-3 sm:space-y-4">
            <h3 class="text-[11px] sm:text-sm font-semibold uppercase tracking-wider text-muted-foreground" id="download-label"></h3>
            <div class="bg-muted/40 p-3 sm:p-4 rounded-xl border border-border/50 space-y-3 sm:space-y-4">
              <div class="dl-pair-grid grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
                <select id="dl-source-select" class="bg-background border-none shadow-sm h-8 sm:h-9 rounded-md px-2 sm:px-3 text-[11px] sm:text-sm cursor-pointer w-full min-w-0" aria-label="Source language for download"></select>
                <div class="dl-pair-swap flex justify-center text-muted-foreground/40" aria-hidden="true">${icons.swap}</div>
                <select id="dl-target-select" class="bg-background border-none shadow-sm h-8 sm:h-9 rounded-md px-2 sm:px-3 text-[11px] sm:text-sm cursor-pointer w-full min-w-0" aria-label="Target language for download"></select>
              </div>
              <button id="dl-button" class="w-full shadow-lg shadow-primary/10 bg-primary text-primary-foreground hover:bg-primary/90 h-9 sm:h-10 px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none"></button>
              <p class="text-[9px] sm:text-[10px] text-center text-muted-foreground/80 leading-tight" id="dl-note"></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Cache DOM references
  inputTextarea = document.getElementById("input-textarea") as HTMLTextAreaElement;
  outputTextarea = document.getElementById("output-textarea") as HTMLTextAreaElement;
  sourceSelect = document.getElementById("source-select") as HTMLSelectElement;
  targetSelect = document.getElementById("target-select") as HTMLSelectElement;
  headerTitle = document.getElementById("header-title")!;
  headerSubtitle = document.getElementById("header-subtitle")!;
  langSelect = document.getElementById("lang-select") as HTMLSelectElement;
  charCountIn = document.getElementById("char-count-in")!;
  charCountOut = document.getElementById("char-count-out")!;
  copyBtn = document.getElementById("copy-btn") as HTMLButtonElement;
  clearBtn = document.getElementById("clear-btn") as HTMLButtonElement;
  swapBtn = document.getElementById("swap-btn") as HTMLButtonElement;
  settingsBtn = document.getElementById("settings-btn") as HTMLButtonElement;
  dialogEl = document.getElementById("settings-dialog") as HTMLDivElement;
  installedListEl = document.getElementById("installed-list")!;
  dlSourceSelect = document.getElementById("dl-source-select") as HTMLSelectElement;
  dlTargetSelect = document.getElementById("dl-target-select") as HTMLSelectElement;
  dlButton = document.getElementById("dl-button") as HTMLButtonElement;
  statusEl = document.getElementById("status-bar")!;
}

// ── Render selects ──

function ensureDownloadPair(): void {
  const base = downloadPair ?? { source: state.sourceLang, target: state.targetLang };
  const [source, target] = resolveValidPair(base.source, base.target);
  downloadPair = { source, target };
}

function renderSelects(): void {
  ensureValidPair();
  ensureDownloadPair();
  sourceSelect.innerHTML = buildOptionsHtml(sourceOptions(state.targetLang));
  targetSelect.innerHTML = buildOptionsHtml(targetOptions(state.sourceLang));
  dlSourceSelect.innerHTML = buildOptionsHtml(sourceOptions(downloadPair!.target));
  dlTargetSelect.innerHTML = buildOptionsHtml(targetOptions(downloadPair!.source));
  sourceSelect.value = state.sourceLang;
  targetSelect.value = state.targetLang;
  dlSourceSelect.value = downloadPair!.source;
  dlTargetSelect.value = downloadPair!.target;
  outputTextarea.setAttribute("lang", state.targetLang);
}

function renderLangSelect(): void {
  const current = i18n.language?.split("-")[0] || "en";
  langSelect.innerHTML = UI_LANGUAGES.map(
    (l) =>
      `<option value="${l.code}" ${l.code === current ? "selected" : ""}>${esc(l.label)}</option>`,
  ).join("");
}

function renderInstalledModels(): void {
  if (state.cachedModels.length === 0) {
    installedListEl.innerHTML = `
      <div class="text-center py-8 border border-dashed rounded-xl bg-muted/20">
        <p class="text-sm text-muted-foreground">${esc(i18n.t("models.no_models"))}</p>
      </div>`;
    return;
  }
  installedListEl.innerHTML = state.cachedModels
    .map((pair) => {
      const [f, t] = pair.split("-");
      const modelName = getModelName(f, t);
      return `
      <div class="group flex items-center justify-between bg-muted/40 hover:bg-muted/60 p-2.5 sm:p-3 rounded-lg border border-border/50 transition-colors mb-2">
        <div class="flex flex-col min-w-0">
          <div class="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium">
            <span>${f.toUpperCase()}</span>
            <span class="text-muted-foreground text-[10px]">${icons.swap}</span>
            <span>${t.toUpperCase()}</span>
          </div>
          <span class="text-[9px] sm:text-[10px] text-muted-foreground font-mono truncate">${esc(modelName)}</span>
        </div>
        <button class="delete-model-btn h-9 w-9 sm:h-10 sm:w-10 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition flex items-center justify-center shrink-0" data-model="${esc(pair)}" aria-label="${esc(i18n.t("models.delete"))} ${f.toUpperCase()} → ${t.toUpperCase()}">${icons.trash}</button>
      </div>`;
    })
    .join("");

  installedListEl.querySelectorAll(".delete-model-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const model = (btn as HTMLElement).dataset.model;
      if (model) deleteModel(model);
    });
  });
}

function renderDownloadButton(): void {
  ensureDownloadPair();
  const { source, target } = downloadPair!;
  const isDownloaded =
    state.cachedModels.includes(`${source}-${target}`) ||
    state.cachedModels.includes(`${target}-${source}`);
  dlButton.textContent = isDownloaded
    ? i18n.t("models.already_downloaded")
    : i18n.t("models.download_button");
  dlButton.disabled = state.status === "loading" || isDownloaded;
}

// ── Status ──

/**
 * Announces a message to screen readers via the polite live region.
 *
 * Used for feedback that has no visible status-bar home, such as a
 * denied-clipboard fallback failure.
 */
function announce(message: string): void {
  const announcer = document.getElementById("announcer");
  if (!announcer) return;
  announcer.textContent = "";
  requestAnimationFrame(() => {
    announcer.textContent = message;
  });
}

/**
 * Copies `text` to the clipboard, falling back to a hidden textarea plus
 * `execCommand("copy")` when the Clipboard API is unavailable or denied.
 *
 * @param text - Text to copy.
 * @returns True when the text was copied, false otherwise.
 */
async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API unavailable or permission denied — try the legacy path.
  }
  try {
    const fallback = document.createElement("textarea");
    fallback.value = text;
    fallback.setAttribute("readonly", "");
    fallback.style.position = "fixed";
    fallback.style.opacity = "0";
    document.body.appendChild(fallback);
    fallback.select();
    const ok = document.execCommand("copy");
    fallback.remove();
    return ok;
  } catch {
    return false;
  }
}

function downloadBar(label: string, percent: number): string {
  return `
    <div class="flex items-center justify-between text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold text-muted-foreground/80">
      <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">${icons.loader} <span class="truncate">${esc(i18n.t("translator.status_downloading"))} ${esc(label)}</span></div>
      <span class="shrink-0">${percent}%</span>
    </div>
    <div class="h-1 sm:h-1.5 bg-secondary/50 rounded-full overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="${esc(label)}">
      <div class="h-full bg-primary transition-[width] rounded-full" style="width:${percent}%"></div>
    </div>`;
}

function renderStatus(): void {
  const { status, progress, error, downloads, notice } = state;

  let main = "";
  if (status === "loading") {
    const pairId = downloads.pairId;
    const reverseId = downloads.reverseId;
    if (pairId !== null || reverseId !== null) {
      const forward = `${state.sourceLang.toUpperCase()} → ${state.targetLang.toUpperCase()}`;
      const reverse = `${state.targetLang.toUpperCase()} → ${state.sourceLang.toUpperCase()}`;
      const bars: string[] = [];
      if (pairId !== null) bars.push(downloadBar(forward, downloads.percents[pairId] ?? 0));
      if (reverseId !== null) bars.push(downloadBar(reverse, downloads.percents[reverseId] ?? 0));
      main = `<div class="w-full space-y-2 animate-fade-in-fast">${bars.join("")}</div>`;
    } else {
      main = `
      <div class="w-full space-y-1.5 animate-fade-in-fast">
        <div class="flex items-center justify-between text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold text-muted-foreground/80">
          <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">${icons.loader} <span class="truncate">${esc(i18n.t("translator.status_downloading"))}</span></div>
          <span class="shrink-0">${progress}%</span>
        </div>
        <div class="h-1 sm:h-1.5 bg-secondary/50 rounded-full overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="${esc(i18n.t("translator.status_downloading"))}">
          <div class="h-full bg-primary transition-[width] rounded-full" style="width:${progress}%"></div>
        </div>
      </div>`;
    }
  } else if (status === "translating") {
    main = `
      <div class="flex items-center gap-2 text-xs text-muted-foreground animate-pulse">
        ${icons.loader} <span>${esc(i18n.t("translator.status_translating"))}</span>
      </div>`;
  } else if (status === "error") {
    main = `
      <div class="w-full space-y-1.5 animate-fade-in-fast">
        <p class="text-[11px] sm:text-xs text-destructive font-medium flex items-center gap-1.5">${icons.warning} ${esc(i18n.t("translator.error"))}</p>
        ${error ? `<p class="text-[10px] sm:text-[11px] text-destructive/80 break-all bg-destructive/10 p-2 rounded border border-destructive/20">${esc(error)}</p>` : ""}
      </div>`;
  }

  if (notice && (status === "translating" || status === "ready")) {
    // The worker posts the canonical English constant; localize it at render
    // time. Locales without the key fall back to English (fallbackLng), so no
    // locale breaks; unknown notice strings render verbatim.
    const noticeText =
      notice === CHUNK_LIMIT_NOTICE
        ? i18n.t("translator.notice_chunk_limit", { limit: MAX_CHUNKS, defaultValue: notice })
        : notice;
    main += `
      <div class="w-full animate-fade-in-fast">
        <p class="text-[10px] sm:text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5 mt-1.5" aria-live="polite">${icons.warning} ${esc(noticeText)}</p>
      </div>`;
  }

  statusEl.innerHTML = main;
}

// ── Update all text ──

function updateText(): void {
  const lang = i18n.language?.split("-")[0] || "en";
  document.documentElement.setAttribute("lang", lang);
  document.documentElement.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");

  langSelect.setAttribute("aria-label", i18n.t("a11y.ui_language"));
  settingsBtn.setAttribute("aria-label", i18n.t("a11y.settings"));
  sourceSelect.setAttribute("aria-label", i18n.t("a11y.source_language"));
  targetSelect.setAttribute("aria-label", i18n.t("a11y.target_language"));
  swapBtn.setAttribute("aria-label", i18n.t("a11y.swap_languages"));
  inputTextarea.setAttribute("aria-label", i18n.t("a11y.source_text"));
  outputTextarea.setAttribute("aria-label", i18n.t("a11y.translation_output"));
  clearBtn.setAttribute("aria-label", i18n.t("a11y.clear_text"));
  copyBtn.setAttribute("aria-label", i18n.t("a11y.copy_translation"));
  dlSourceSelect.setAttribute("aria-label", i18n.t("a11y.download_source"));
  dlTargetSelect.setAttribute("aria-label", i18n.t("a11y.download_target"));
  document
    .getElementById("close-dialog")
    ?.setAttribute("aria-label", i18n.t("a11y.close_settings"));
  const skipLink = document.getElementById("skip-link");
  if (skipLink) skipLink.textContent = i18n.t("a11y.skip_to_content");

  headerTitle.textContent = i18n.t("header.title");
  headerSubtitle.textContent = i18n.t("header.subtitle", { defaultValue: "Local AI" });
  inputTextarea.placeholder = i18n.t("translator.input_placeholder");
  outputTextarea.placeholder = i18n.t("translator.output_placeholder");
  document.getElementById("char-label-in")!.textContent = i18n.t("translator.characters", {
    defaultValue: "chars",
  });
  document.getElementById("char-label-out")!.textContent = i18n.t("translator.characters", {
    defaultValue: "chars",
  });

  const copyIcon = document.getElementById("copy-icon")!;
  const copyLabel = document.getElementById("copy-label")!;
  copyIcon.innerHTML = icons.copy;
  copyLabel.textContent = i18n.t("translator.copy");

  clearBtn.innerHTML = icons.xSmall;

  document.getElementById("settings-title")!.textContent = i18n.t("models.title");
  document.getElementById("settings-desc")!.textContent = i18n.t("models.description");
  document.getElementById("installed-label")!.textContent = i18n.t("models.installed");
  document.getElementById("download-label")!.textContent = i18n.t("models.download_new");
  document.getElementById("dl-note")!.textContent = i18n.t("models.note");

  renderSelects();
  renderLangSelect();
  renderInstalledModels();
  renderDownloadButton();
  renderStatus();
}

// ── Event binding ──

function bindEvents(): void {
  // Input typing
  inputTextarea.addEventListener("input", () => {
    inputTextarea.value = normalizeInputText(inputTextarea.value);
    state.sourceText = inputTextarea.value;
    charCountIn.textContent = String(inputTextarea.value.length);
    clearBtn.style.display = inputTextarea.value ? "flex" : "none";
    requestTranslation(inputTextarea.value, state.sourceLang, state.targetLang);
  });

  // Paste
  inputTextarea.addEventListener("paste", (e) => {
    const pasted = e.clipboardData?.getData("text");
    if (!pasted) return;
    e.preventDefault();
    const cleaned = normalizeInputText(pasted).trim();
    const start = inputTextarea.selectionStart;
    const end = inputTextarea.selectionEnd;
    const val = inputTextarea.value;
    inputTextarea.value = val.substring(0, start) + cleaned + val.substring(end);
    inputTextarea.setSelectionRange(start + cleaned.length, start + cleaned.length);
    inputTextarea.dispatchEvent(new Event("input"));
  });

  // Clear
  clearBtn.addEventListener("click", () => {
    inputTextarea.value = "";
    state.sourceText = "";
    charCountIn.textContent = "0";
    clearBtn.style.display = "none";
    requestTranslation("", state.sourceLang, state.targetLang);
  });

  // Swap
  swapBtn.addEventListener("click", () => {
    swapBtn.classList.add("animate-rotate-180");
    setTimeout(() => swapBtn.classList.remove("animate-rotate-180"), 500);
    swapLanguages();
    inputTextarea.value = state.sourceText;
    charCountIn.textContent = String(state.sourceText.length);
    clearBtn.style.display = state.sourceText ? "flex" : "none";
    renderSelects();
    requestTranslation(state.sourceText, state.sourceLang, state.targetLang);
  });

  // Copy
  copyBtn.addEventListener("click", async () => {
    if (!state.translation) return;
    const ok = await copyTextWithFallback(state.translation.trim());
    const copyIconEl = document.getElementById("copy-icon")!;
    const copyLabelEl = document.getElementById("copy-label")!;
    if (ok) {
      copyIconEl.innerHTML = icons.check;
      copyLabelEl.textContent = i18n.t("translator.copied");
      copyBtn.setAttribute("aria-label", i18n.t("translator.copied"));
      announce(i18n.t("translator.copied"));
    } else {
      announce(i18n.t("translator.error"));
      copyLabelEl.textContent = i18n.t("translator.copy");
    }
    setTimeout(() => {
      document.getElementById("copy-icon")!.innerHTML = icons.copy;
      document.getElementById("copy-label")!.textContent = i18n.t("translator.copy");
      copyBtn.setAttribute("aria-label", i18n.t("a11y.copy_translation"));
    }, 2000);
  });

  // Source/target language change
  sourceSelect.addEventListener("change", () => {
    state.sourceLang = sourceSelect.value;
    renderSelects();
    requestTranslation(state.sourceText, state.sourceLang, state.targetLang);
  });

  targetSelect.addEventListener("change", () => {
    state.targetLang = targetSelect.value;
    renderSelects();
    requestTranslation(state.sourceText, state.sourceLang, state.targetLang);
  });

  // UI language change
  langSelect.addEventListener("change", async () => {
    const newLang = langSelect.value;
    await preloadLocale(newLang);
    i18n.changeLanguage(newLang);
    updateText();
  });

  // Settings dialog
  let lastFocusedElement: HTMLElement | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  function setBackgroundInert(inert: boolean): void {
    const content = document.getElementById("app-content");
    if (!content) return;
    if (inert) {
      content.setAttribute("inert", "");
      content.setAttribute("aria-hidden", "true");
    } else {
      content.removeAttribute("inert");
      content.removeAttribute("aria-hidden");
    }
  }

  settingsBtn.addEventListener("click", () => {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    checkCachedModels();
    downloadPair = { source: state.sourceLang, target: state.targetLang };
    renderSelects();
    renderDownloadButton();
    lastFocusedElement =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : settingsBtn;
    dialogEl.hidden = false;
    settingsBtn.setAttribute("aria-expanded", "true");
    setBackgroundInert(true);
    document.documentElement.classList.add("sheet-open");
    document.body.classList.add("sheet-open");
    document.getElementById("close-dialog")?.focus();
    requestAnimationFrame(() => {
      dialogEl.querySelector(".sheet-backdrop")?.classList.add("visible");
      dialogEl.querySelector(".sheet-content")?.classList.add("visible");
    });
  });

  function closeDialog(): void {
    dialogEl.querySelector(".sheet-backdrop")?.classList.remove("visible");
    dialogEl.querySelector(".sheet-content")?.classList.remove("visible");
    settingsBtn.setAttribute("aria-expanded", "false");
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      closeTimer = null;
      dialogEl.hidden = true;
      setBackgroundInert(false);
      document.documentElement.classList.remove("sheet-open");
      document.body.classList.remove("sheet-open");
      lastFocusedElement?.focus();
    }, 300);
  }

  document.getElementById("close-dialog")!.addEventListener("click", closeDialog);
  dialogEl.addEventListener("click", (e) => {
    if (e.target === dialogEl || (e.target as HTMLElement).classList.contains("sheet-backdrop")) {
      closeDialog();
    }
  });

  // Keyboard handling: Escape to close, trap focus inside sheet
  document.addEventListener("keydown", (e) => {
    if (dialogEl.hidden) return;
    if (e.key === "Escape") {
      closeDialog();
      return;
    }
    if (e.key === "Tab") {
      const focusable = dialogEl.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Download language selects (independent from the translation pair)
  dlSourceSelect.addEventListener("change", () => {
    downloadPair = { source: dlSourceSelect.value, target: dlTargetSelect.value };
    renderSelects();
    renderDownloadButton();
  });

  dlTargetSelect.addEventListener("change", () => {
    downloadPair = { source: dlSourceSelect.value, target: dlTargetSelect.value };
    renderSelects();
    renderDownloadButton();
  });

  // Download button
  dlButton.addEventListener("click", () => {
    ensureDownloadPair();
    downloadModel(downloadPair!.source, downloadPair!.target);
  });
}

// ── State subscriptions ──

function subscribeState(): void {
  let lastStatus = state.status;
  on("state-changed", (s) => {
    outputTextarea.value = s.translation;
    charCountOut.textContent = String(s.translation.length);
    copyBtn.disabled = !s.translation;
    if (s.status !== lastStatus) {
      if (s.status === "loading") announce(i18n.t("translator.status_downloading"));
      else if (s.status === "translating") announce(i18n.t("translator.status_translating"));
      else if (s.status === "ready" && lastStatus === "translating")
        announce(i18n.t("a11y.translation_ready"));
      else if (s.status === "error") announce(i18n.t("translator.error"));
      lastStatus = s.status;
    }
    renderStatus();
    renderDownloadButton();
  });

  on("models-changed", () => {
    renderInstalledModels();
    renderSelects();
    renderDownloadButton();
  });
}

// ── Public ──

export function initUI(container: HTMLElement): void {
  root = container;
  buildUI();
  bindEvents();
  subscribeState();
  updateText();
}

export function updateUI(): void {
  updateText();
}
