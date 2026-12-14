import { parseMarkdownFile, serializeMarkdownFile, type Frontmatter } from "./yaml";
import {
  GitHubError,
  deleteFile,
  encodeBase64Utf8,
  getUser,
  listDir,
  readFile,
  writeFile,
} from "./github";

type CollectionName = "projects" | "certificates";
type ProjectFilter = "all" | "featured" | "maintained";
type SortMode = "latest" | "work" | "year_desc" | "title_asc";
type ProjectTab = "general" | "media" | "story" | "content";
type MdMode = "write" | "preview" | "split";

interface StoryItem {
  title: string;
  text: string;
}

interface Entry {
  slug: string;
  path: string;
  sha: string;
  fm: Frontmatter;
  body: string;
  isNew?: boolean;
}

const COLLECTIONS: Record<CollectionName, { label: string; singular: string; dir: string; order: string[] }> = {
  projects: {
    label: "Projects",
    singular: "Proyek",
    dir: "src/content/projects",
    order: [
      "title",
      "year",
      "featured",
      "maintained",
      "sort_order",
      "published_order",
      "tools",
      "services",
      "bg",
      "image",
      "hero",
      "icon",
      "mockup_tablet",
      "mockup_phone",
      "gallery",
      "url",
      "intro",
      "story",
    ],
  },
  certificates: {
    label: "Certificates",
    singular: "Sertifikat",
    dir: "src/content/certificates",
    order: ["title", "issuer", "year", "image", "credential_url", "sort_order"],
  },
};

const BG_PRESETS = [
  { label: "Slate", value: "linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)" },
  { label: "Emerald", value: "linear-gradient(135deg,#004b36,#00684a 60%,#131d19)" },
  { label: "Moss", value: "linear-gradient(135deg,#3e3525,#6e5c3e 55%,#1d2b25)" },
  { label: "Berry", value: "linear-gradient(135deg,#4b1831,#9e2e61 58%,#1d1318)" },
];

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const demo = new URLSearchParams(location.search).has("demo");

// Token disimpan dengan expiry absolut 2 jam + idle timeout 30 menit.
// Sisa risiko: token di sessionStorage tetap bisa dibaca skrip same-origin
// bila ada XSS; mitigasi utama CSP admin script-src 'self' + scope public_repo.
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const TOKEN_IDLE_MS = 30 * 60 * 1000;
function loadToken(): string {
  try {
    const raw = sessionStorage.getItem("cms_token");
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { t?: string; exp?: number };
    if (!parsed.t || !parsed.exp || Date.now() > parsed.exp) {
      sessionStorage.removeItem("cms_token");
      return "";
    }
    return parsed.t;
  } catch {
    sessionStorage.removeItem("cms_token");
    return "";
  }
}
function saveToken(value: string) {
  sessionStorage.setItem(
    "cms_token",
    JSON.stringify({ t: value, exp: Date.now() + TOKEN_TTL_MS })
  );
}
let idleTimer: number | null = null;
function armIdleLogout() {
  if (idleTimer) window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    if (!token) return;
    if (dirty) { armIdleLogout(); return; }
    token = "";
    sessionStorage.removeItem("cms_token");
    location.reload();
  }, TOKEN_IDLE_MS);
}
for (const ev of ["pointerdown", "keydown"] as const) {
  window.addEventListener(ev, () => { if (token) armIdleLogout(); }, { passive: true });
}
let token = loadToken();
if (token) armIdleLogout();
let collection: CollectionName = "projects";
let entries: Entry[] = [];
let current: Entry | null = null;
let savedSnapshot: { fm: Frontmatter; body: string } | null = null;
let dirty = false;
let searchQuery = "";
let projectFilter: ProjectFilter = "all";
let sortMode: SortMode = "latest";
let activeTab: ProjectTab = "general";
let mdMode: MdMode = "write";
let toastTimer: number | null = null;

const collectionCounts: Record<CollectionName, number | null> = {
  projects: null,
  certificates: null,
};

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

function cloneSnapshot(fm: Frontmatter, body: string): { fm: Frontmatter; body: string } {
  return {
    fm: JSON.parse(JSON.stringify(fm)) as Frontmatter,
    body,
  };
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "untitled"
  );
}

// ---------- SVG Icon Helpers ----------
const SVG = {
  ok: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.5"/><path d="M6.8 10.2l2.1 2.1 4.3-4.5"/></svg>`,
  err: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.5"/><path d="M10 6.5v4.2M10 13.5h.01"/></svg>`,
  info: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.5"/><path d="M10 9v4.5M10 6.5h.01"/></svg>`,
  image: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7.5" cy="8.2" r="1.2"/><path d="M17 13l-3.6-3.5-4.4 4.2-2.2-2-3.8 3.3"/></svg>`,
  upload: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13V4.5M6.5 8L10 4.5 13.5 8M4 15.5h12"/></svg>`,
  trash: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 6h11M8 6V4.5h4V6M7 6l.5 9.5h5L13 6"/></svg>`,
  left: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15l-5-5 5-5"/></svg>`,
  right: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg>`,
  up: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5-5 5 5"/></svg>`,
  down: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l5 5 5-5"/></svg>`,
  plus: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 4.5v11M4.5 10h11"/></svg>`,
  ext: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4h5v5M16 4l-6.5 6.5M8.5 5H5a1.5 1.5 0 0 0-1.5 1.5v8.5A1.5 1.5 0 0 0 5 16.5h8.5A1.5 1.5 0 0 0 15 15v-3.5"/></svg>`,
};

// ---------- Theme Sync ----------
function syncThemeButtons() {
  const isDark = document.documentElement.dataset.theme === "dark";
  document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(isDark));
    btn.setAttribute("aria-label", isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap");
  });
}

function toggleTheme() {
  const isDark = document.documentElement.dataset.theme === "dark";
  const next = isDark ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  try {
    localStorage.setItem("wf-theme", next);
  } catch {
    /* ignore storage errors */
  }
  syncThemeButtons();
}

// ---------- Feedback: Alerts & Toast ----------
function setLoginStatus(text: string, kind: "ok" | "err" | "info" = "info") {
  const el = $("#login-status");
  if (!text) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  el.dataset.kind = kind;
  el.innerHTML = `${SVG[kind]}<span>${esc(text)}</span>`;
  el.hidden = false;
}

function setEditorAlert(text: string, kind: "ok" | "err" | "info" = "info") {
  const el = $("#editor-alert");
  if (!text) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  el.dataset.kind = kind;
  el.innerHTML = `${SVG[kind]}<span>${esc(text)}</span>`;
  el.hidden = false;
}

function showToast(text: string, kind: "ok" | "err" | "info" = "info", duration = 4500) {
  const toast = $("#toast");
  if (toastTimer) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  toast.dataset.kind = kind;
  $("#toast-icon").innerHTML = SVG[kind];
  $("#toast-text").textContent = text;
  toast.hidden = false;
  if (kind !== "err" && duration > 0) {
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, duration);
  }
}

function hideToast() {
  if (toastTimer) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  $("#toast").hidden = true;
}

// ---------- Accessible Confirmation Dialog ----------
function confirmAction(opts: {
  title: string;
  message: string;
  okLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  const dialog = document.getElementById("confirm-dialog") as HTMLDialogElement | null;
  if (!dialog || typeof dialog.showModal !== "function") {
    return Promise.resolve(window.confirm(opts.message));
  }
  const previousFocus = document.activeElement as HTMLElement | null;
  $("#confirm-title").textContent = opts.title;
  $("#confirm-message").textContent = opts.message;
  const okBtn = $("#confirm-ok") as HTMLButtonElement;
  const cancelBtn = $("#confirm-cancel") as HTMLButtonElement;
  okBtn.textContent = opts.okLabel ?? "Lanjutkan";
  okBtn.className = opts.danger ? "btn btn-danger-solid btn-sm" : "btn btn-primary btn-sm";

  return new Promise((resolve) => {
    const cleanup = (result: boolean) => {
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      dialog.removeEventListener("cancel", onDialogCancel);
      dialog.removeEventListener("click", onBackdrop);
      if (dialog.open) dialog.close();
      previousFocus?.focus?.();
      resolve(result);
    };
    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onDialogCancel = (e: Event) => {
      e.preventDefault();
      cleanup(false);
    };
    const onBackdrop = (e: MouseEvent) => {
      if (e.target === dialog) cleanup(false);
    };
    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    dialog.addEventListener("cancel", onDialogCancel);
    dialog.addEventListener("click", onBackdrop);
    dialog.showModal();
    cancelBtn.focus();
  });
}

// ---------- Demo Seed ----------
const __DEMO_SEED__ = (() => {
  try {
    return JSON.parse(document.getElementById("demo-seed")?.textContent ?? "{}") as Record<
      string,
      Array<{ slug: string; source: string }>
    >;
  } catch {
    return {};
  }
})();

function demoEntries(name: CollectionName): Entry[] {
  const seed = typeof __DEMO_SEED__ !== "undefined" ? __DEMO_SEED__[name] ?? [] : [];
  return seed.map((s) => {
    const { fm, body } = parseMarkdownFile(s.source);
    return { slug: s.slug, path: `${COLLECTIONS[name].dir}/${s.slug}.md`, sha: "demo", fm, body };
  });
}

// ---------- Auth ----------
function login() {
  setLoginStatus("");
  const popup = window.open("/api/auth", "cms-oauth", "width=640,height=760");
  if (!popup) {
    setLoginStatus("Popup diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.", "err");
    return;
  }
  const onMessage = (e: MessageEvent) => {
    if (e.origin !== location.origin || typeof e.data !== "string") return;
    if (e.data === "authorizing:github") {
      popup.postMessage("authorizing:github", location.origin);
      return;
    }
    const prefix = "authorization:github:";
    if (!e.data.startsWith(prefix)) return;
    window.removeEventListener("message", onMessage);
    const rest = e.data.slice(prefix.length);
    const sep = rest.indexOf(":");
    const status = rest.slice(0, sep);
    try {
      const payload = JSON.parse(rest.slice(sep + 1)) as { token?: string; error?: string };
      if (status === "success" && payload.token) {
        token = payload.token;
        saveToken(token);
        armIdleLogout();
        void boot();
      } else {
        setLoginStatus(`Login gagal: ${payload.error ?? "kesalahan tidak diketahui"}`, "err");
      }
    } catch {
      setLoginStatus("Login gagal: respons OAuth tidak terbaca.", "err");
    }
  };
  window.addEventListener("message", onMessage);
}

async function logout() {
  if (dirty) {
    const ok = await confirmAction({
      title: "Keluar dari Studio?",
      message: "Ada perubahan yang belum disimpan dan akan hilang jika Anda keluar sekarang.",
      okLabel: "Keluar",
      danger: true,
    });
    if (!ok) return;
  }
  dirty = false;
  token = "";
  sessionStorage.removeItem("cms_token");
  location.reload();
}

// ---------- Counts, Sorting & Filtering ----------
function updateCollectionCounts() {
  collectionCounts[collection] = entries.length;
  $("#count-projects").textContent =
    collectionCounts.projects !== null ? String(collectionCounts.projects) : "-";
  $("#count-certificates").textContent =
    collectionCounts.certificates !== null ? String(collectionCounts.certificates) : "-";
}

function syncSortSelectOptions() {
  const sel = $("#sort-select") as HTMLSelectElement;
  if (collection === "projects") {
    sel.innerHTML = `
      <option value="latest">Urutan terbaru (Home)</option>
      <option value="work">Urutan halaman Work</option>
      <option value="year_desc">Tahun terbaru</option>
      <option value="title_asc">Judul A-Z</option>`;
    if (!["latest", "work", "year_desc", "title_asc"].includes(sortMode)) sortMode = "latest";
  } else {
    sel.innerHTML = `
      <option value="work">Urutan tampil</option>
      <option value="year_desc">Tahun terbaru</option>
      <option value="title_asc">Judul A-Z</option>`;
    if (sortMode === "latest") sortMode = "work";
  }
  sel.value = sortMode;
}

function getFilteredSortedEntries(): Entry[] {
  const q = searchQuery.trim().toLowerCase();
  const list = entries.filter((e) => {
    if (collection === "projects") {
      if (projectFilter === "featured" && !e.fm.featured) return false;
      if (projectFilter === "maintained" && !e.fm.maintained) return false;
    }
    if (!q) return true;
    const haystack = [
      e.fm.title,
      e.slug,
      e.fm.year,
      e.fm.issuer,
      Array.isArray(e.fm.tools) ? e.fm.tools.join(" ") : "",
      Array.isArray(e.fm.services) ? e.fm.services.join(" ") : "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  list.sort((a, b) => {
    if (sortMode === "title_asc") {
      return String(a.fm.title ?? a.slug).localeCompare(String(b.fm.title ?? b.slug));
    }
    if (sortMode === "year_desc") {
      const yd = Number(b.fm.year ?? 0) - Number(a.fm.year ?? 0);
      return yd !== 0 ? yd : String(a.fm.title ?? a.slug).localeCompare(String(b.fm.title ?? b.slug));
    }
    if (sortMode === "work") {
      return Number(b.fm.sort_order ?? 0) - Number(a.fm.sort_order ?? 0);
    }
    return Number(b.fm.published_order ?? b.fm.sort_order ?? 0) - Number(a.fm.published_order ?? a.fm.sort_order ?? 0);
  });

  return list;
}

// ---------- Dashboard Table Rendering ----------
function renderDashboardLoading() {
  const card = $("#dash-card");
  card.setAttribute("aria-busy", "true");
  $("#dash-summary").textContent = "Memuat daftar dari repositori GitHub...";
  card.innerHTML = `
    <div class="dash-skeleton-list" role="status" aria-label="Memuat daftar entri">
      <div class="dash-skeleton-row"><div class="skeleton-box skeleton-thumb"></div><div class="skeleton-lines"><div class="skeleton-line"></div><div class="skeleton-line skeleton-line--short"></div></div><div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
      <div class="dash-skeleton-row"><div class="skeleton-box skeleton-thumb"></div><div class="skeleton-lines"><div class="skeleton-line"></div><div class="skeleton-line skeleton-line--short"></div></div><div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
      <div class="dash-skeleton-row"><div class="skeleton-box skeleton-thumb"></div><div class="skeleton-lines"><div class="skeleton-line"></div><div class="skeleton-line skeleton-line--short"></div></div><div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
      <div class="dash-skeleton-row"><div class="skeleton-box skeleton-thumb"></div><div class="skeleton-lines"><div class="skeleton-line"></div><div class="skeleton-line skeleton-line--short"></div></div><div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
    </div>`;
}

function renderDashboardError(message: string) {
  const card = $("#dash-card");
  card.removeAttribute("aria-busy");
  $("#dash-summary").textContent = "Gagal memuat data dari GitHub.";
  card.innerHTML = `
    <div class="dash-state" role="alert">
      <h2>Gagal memuat ${COLLECTIONS[collection].label}</h2>
      <p>${esc(message)}</p>
      <button type="button" id="dash-retry-btn" class="btn btn-secondary btn-sm">Coba lagi</button>
    </div>`;
  document.getElementById("dash-retry-btn")?.addEventListener("click", () => {
    void loadCollection(collection);
  });
}

function renderDashboard() {
  const card = $("#dash-card");
  card.removeAttribute("aria-busy");
  updateCollectionCounts();

  const filtered = getFilteredSortedEntries();
  if (collection === "projects") {
    const featCount = entries.filter((e) => Boolean(e.fm.featured)).length;
    const maintCount = entries.filter((e) => Boolean(e.fm.maintained)).length;
    const baseSummary = `${entries.length} proyek · ${featCount} featured · ${maintCount} maintained`;
    $("#dash-summary").textContent =
      filtered.length === entries.length ? baseSummary : `${baseSummary} · menampilkan ${filtered.length}`;
  } else {
    const baseSummary = `${entries.length} sertifikat`;
    $("#dash-summary").textContent =
      filtered.length === entries.length ? baseSummary : `${baseSummary} · menampilkan ${filtered.length}`;
  }

  if (entries.length === 0) {
    card.innerHTML = `
      <div class="dash-state">
        <h2>Belum ada ${collection === "projects" ? "proyek" : "sertifikat"}</h2>
        <p>Tambahkan entri pertama Anda untuk ditampilkan pada halaman portofolio.</p>
        <button type="button" id="dash-empty-new" class="btn btn-primary btn-sm">Tambah ${COLLECTIONS[collection].singular}</button>
      </div>`;
    document.getElementById("dash-empty-new")?.addEventListener("click", () => void createEntry());
    return;
  }

  if (filtered.length === 0) {
    card.innerHTML = `
      <div class="dash-state">
        <h2>Tidak ada hasil cocok</h2>
        <p>Pencarian atau filter saat ini tidak menemukan entri yang sesuai.</p>
        <button type="button" id="dash-reset-filter" class="btn btn-secondary btn-sm">Reset filter</button>
      </div>`;
    document.getElementById("dash-reset-filter")?.addEventListener("click", () => {
      searchQuery = "";
      projectFilter = "all";
      ($("#search-input") as HTMLInputElement).value = "";
      $("#search-clear").hidden = true;
      document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((b) =>
        b.classList.toggle("active", b.dataset.filter === "all")
      );
      renderDashboard();
    });
    return;
  }

  if (collection === "projects") {
    card.innerHTML = `
      <table class="dash-table">
        <thead>
          <tr>
            <th>Preview</th>
            <th>Proyek &amp; Slug</th>
            <th>Tahun</th>
            <th class="col-tools">Tools / Peran</th>
            <th>Status</th>
            <th class="col-actions">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map((e) => {
              const title = String(e.fm.title || e.slug || "Tanpa judul");
              const thumb = e.fm.image
                ? `<img class="dash-thumb" src="${esc(e.fm.image)}" alt="" width="88" height="50" loading="lazy">`
                : `<span class="dash-thumb-empty" aria-hidden="true">${SVG.image}</span>`;
              const tools = Array.isArray(e.fm.tools) && e.fm.tools.length > 0
                ? e.fm.tools.map(String)
                : Array.isArray(e.fm.services)
                ? e.fm.services.map(String)
                : [];
              const visibleTools = tools.slice(0, 3);
              const extraCount = tools.length - visibleTools.length;
              const toolsHtml = visibleTools.length
                ? `<div class="dash-tools">${visibleTools
                    .map((t) => `<span class="dash-tool-chip">${esc(t)}</span>`)
                    .join("")}${extraCount > 0 ? `<span class="dash-tool-chip">+${extraCount}</span>` : ""}</div>`
                : `<span class="dash-muted">-</span>`;

              const statusTags = [
                e.isNew ? `<span class="state-tag state-tag--draft">Draft</span>` : "",
                e.fm.featured ? `<span class="state-tag state-tag--featured">Featured</span>` : "",
                e.fm.maintained ? `<span class="state-tag state-tag--maintained">Maintained</span>` : "",
              ].filter(Boolean);
              const statusHtml = statusTags.length
                ? statusTags.join("")
                : `<span class="state-tag state-tag--standard">Standard</span>`;

              const slugHtml = e.isNew
                ? `<span class="dash-sub-meta">/project/${esc(e.slug)} (draft)</span>`
                : `<a class="dash-sub-meta" href="/project/${esc(e.slug)}" target="_blank" rel="noopener">/project/${esc(
                    e.slug
                  )}</a>`;

              return `
                <tr data-row-slug="${esc(e.slug)}">
                  <td class="col-preview">${thumb}</td>
                  <td class="col-title dash-title-cell">
                    <button type="button" class="dash-title-btn" data-row-edit="${esc(e.slug)}">${esc(title)}</button>
                    ${slugHtml}
                  </td>
                  <td class="col-year"><span class="dash-year">${esc(e.fm.year ?? "-")}</span></td>
                  <td class="col-tools">${toolsHtml}</td>
                  <td class="col-status"><div class="dash-status-group">${statusHtml}</div></td>
                  <td class="dash-actions-cell">
                    <div class="dash-actions">
                      <button type="button" class="btn btn-secondary btn-sm" data-row-edit="${esc(e.slug)}">Edit</button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-row-del="${esc(e.slug)}">Hapus</button>
                    </div>
                  </td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;
  } else {
    card.innerHTML = `
      <table class="dash-table">
        <thead>
          <tr>
            <th>Preview</th>
            <th>Sertifikat &amp; Penerbit</th>
            <th>Tahun</th>
            <th>Kredensial</th>
            <th class="col-actions">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map((e) => {
              const title = String(e.fm.title || e.slug || "Tanpa judul");
              const thumb = e.fm.image
                ? `<img class="dash-thumb" src="${esc(e.fm.image)}" alt="" width="88" height="50" loading="lazy">`
                : `<span class="dash-thumb-empty" aria-hidden="true">${SVG.image}</span>`;
              const credUrl = typeof e.fm.credential_url === "string" ? e.fm.credential_url.trim() : "";
              const credHtml = credUrl
                ? `<a class="dash-verify-link" href="${esc(credUrl)}" target="_blank" rel="noopener"><span>Verifikasi</span>${SVG.ext}</a>`
                : `<span class="dash-muted">-</span>`;

              return `
                <tr data-row-slug="${esc(e.slug)}">
                  <td class="col-preview">${thumb}</td>
                  <td class="col-title dash-title-cell">
                    <button type="button" class="dash-title-btn" data-row-edit="${esc(e.slug)}">${esc(title)}</button>
                    <span class="dash-sub-meta">${esc(e.fm.issuer || "-")}</span>
                  </td>
                  <td class="col-year"><span class="dash-year">${esc(e.fm.year ?? "-")}</span></td>
                  <td class="col-verify">${credHtml}</td>
                  <td class="dash-actions-cell">
                    <div class="dash-actions">
                      <button type="button" class="btn btn-secondary btn-sm" data-row-edit="${esc(e.slug)}">Edit</button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-row-del="${esc(e.slug)}">Hapus</button>
                    </div>
                  </td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;
  }

  card.querySelectorAll<HTMLButtonElement>("[data-row-edit]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const entry = entries.find((item) => item.slug === btn.dataset.rowEdit);
      if (entry) openEditor(entry);
    })
  );

  card.querySelectorAll<HTMLButtonElement>("[data-row-del]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const entry = entries.find((item) => item.slug === btn.dataset.rowDel);
      if (entry) void removeEntry(entry);
    })
  );
}

// ---------- View Switching ----------
async function showListView(opts: { force?: boolean } = {}) {
  if (!opts.force && dirty && current) {
    const ok = await confirmAction({
      title: "Kembali ke daftar tanpa menyimpan?",
      message: current.isNew
        ? "Draft baru ini belum disimpan dan akan dibuang jika Anda kembali."
        : "Perubahan yang belum disimpan akan dibuang jika Anda kembali ke daftar.",
      okLabel: "Buang & kembali",
      danger: true,
    });
    if (!ok) return;
  }

  if (current?.isNew) {
    entries = entries.filter((e) => e !== current);
  }
  current = null;
  savedSnapshot = null;
  dirty = false;
  setEditorAlert("");

  $("#editor-view").hidden = true;
  $("#list-view").hidden = false;
  renderDashboard();
  window.scrollTo({ top: 0 });
}

function openEditor(entry: Entry) {
  current = entry;
  savedSnapshot = cloneSnapshot(entry.fm, entry.body);
  dirty = Boolean(entry.isNew);
  setEditorAlert("");

  $("#list-view").hidden = true;
  $("#editor-view").hidden = false;
  $("#back-to-list-label").textContent = `Kembali ke daftar ${COLLECTIONS[collection].label}`;
  $("#editor-title").textContent = String(entry.fm.title || entry.slug || "Entri baru");
  $("#editor-slug").textContent = entry.path;

  const liveBtn = $("#view-live-btn") as HTMLAnchorElement;
  if (collection === "projects" && !entry.isNew) {
    liveBtn.href = `/project/${entry.slug}`;
    liveBtn.hidden = false;
  } else {
    liveBtn.hidden = true;
  }

  renderForm(entry);
  dirty = Boolean(entry.isNew);
  updateSaveState();
  window.scrollTo({ top: 0 });
}

// ---------- Load Collection ----------
async function loadCollection(name: CollectionName) {
  collection = name;
  searchQuery = "";
  projectFilter = "all";
  sortMode = name === "projects" ? "latest" : "work";

  ($("#search-input") as HTMLInputElement).value = "";
  $("#search-clear").hidden = true;
  $("#filter-bar").hidden = name !== "projects";
  $("#dash-title").textContent = COLLECTIONS[name].label;
  $("#new-btn-label").textContent = `Tambah ${COLLECTIONS[name].singular}`;
  syncSortSelectOptions();

  document.querySelectorAll<HTMLButtonElement>("[data-collection]").forEach((b) =>
    b.classList.toggle("active", b.dataset.collection === name)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((b) =>
    b.classList.toggle("active", b.dataset.filter === "all")
  );

  $("#editor-view").hidden = true;
  $("#list-view").hidden = false;
  current = null;
  savedSnapshot = null;
  dirty = false;

  try {
    if (demo) {
      entries = demoEntries(name);
    } else {
      renderDashboardLoading();
      const files = await listDir(token, COLLECTIONS[name].dir);
      entries = await Promise.all(
        files.map(async (f) => {
          const { content, sha } = await readFile(token, f.path);
          const { fm, body } = parseMarkdownFile(content);
          return { slug: f.name.replace(/\.md$/, ""), path: f.path, sha, fm, body };
        })
      );
    }
    renderDashboard();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    renderDashboardError(msg);
    showToast(`Gagal memuat ${COLLECTIONS[name].label}: ${msg}`, "err");
  }
}

// ---------- Form Builders ----------
function field(
  id: string,
  label: string,
  inner: string,
  opts: { hint?: string; required?: boolean } = {}
): string {
  return `
    <div class="field" data-field="${esc(id)}">
      <label class="field-label" for="input-${esc(id)}">
        <span>${label}${opts.required ? `<span class="req-mark" aria-hidden="true">*</span>` : ""}</span>
      </label>
      ${inner}
      ${opts.hint ? `<span class="field-hint">${opts.hint}</span>` : ""}
      <span class="field-error" id="err-${esc(id)}" hidden></span>
    </div>`;
}

function textInput(
  name: string,
  value: unknown,
  opts: { type?: "text" | "number" | "url"; placeholder?: string; required?: boolean } = {}
): string {
  const type = opts.type ?? "text";
  return `<input id="input-${esc(name)}" type="${type}" name="${esc(name)}" value="${esc(value ?? "")}"${
    opts.placeholder ? ` placeholder="${esc(opts.placeholder)}"` : ""
  }${opts.required ? " required" : ""}>`;
}

function switchCard(name: string, title: string, desc: string, checked: boolean): string {
  return `
    <label class="switch-card" for="input-${esc(name)}">
      <span class="switch-copy">
        <strong>${esc(title)}</strong>
        <small>${esc(desc)}</small>
      </span>
      <input id="input-${esc(name)}" class="switch-input" type="checkbox" name="${esc(name)}" ${checked ? "checked" : ""}>
    </label>`;
}

function mediaCard(
  name: string,
  label: string,
  value: unknown,
  opts: { required?: boolean; hint?: string } = {}
): string {
  const strVal = String(value ?? "").trim();
  return `
    <div class="media-card" data-media-card="${esc(name)}" data-field="${esc(name)}">
      <div class="media-card-head">
        <label for="input-${esc(name)}">${label}${opts.required ? `<span class="req-mark" aria-hidden="true">*</span>` : ""}</label>
        <button type="button" class="mini-icon-btn" data-clear-media="${esc(name)}" aria-label="Kosongkan ${esc(label)}" title="Kosongkan" ${
          strVal ? "" : "hidden"
        }>${SVG.trash}</button>
      </div>
      <div class="media-stage" id="stage-${esc(name)}">
        ${
          strVal
            ? `<img src="${esc(strVal)}" alt="${esc(label)}" loading="lazy">`
            : `<div class="media-stage-empty">${SVG.image}<span>Belum ada gambar. Unggah atau tempel URL.</span></div>`
        }
      </div>
      <div class="media-controls">
        <input id="input-${esc(name)}" type="text" name="${esc(name)}" value="${esc(strVal)}" placeholder="/storage/... atau https://..."${
          opts.required ? " required" : ""
        }>
        <label class="upload-label">
          ${SVG.upload}
          <span>Unggah</span>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" data-upload="${esc(name)}" hidden>
        </label>
      </div>
      ${opts.hint ? `<span class="field-hint">${opts.hint}</span>` : ""}
      <span class="field-error" id="err-${esc(name)}" hidden></span>
    </div>`;
}

function renderTagChips(csv: string): string {
  const items = csv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length === 0) return "";
  return items.map((t) => `<span class="tag-chip">${esc(t)}</span>`).join("");
}

function renderGalleryGrid(gallery: string[]): string {
  if (gallery.length === 0) {
    return `<div class="gallery-empty">Belum ada screenshot di galeri. Tambahkan gambar melalui tombol unggah atau URL di bawah.</div>`;
  }
  return `
    <div class="gallery-grid">
      ${gallery
        .map(
          (url, i) => `
          <div class="gallery-card" data-gallery-idx="${i}">
            <img class="gallery-thumb" src="${esc(url)}" alt="Screenshot ${i + 1}" loading="lazy">
            <div class="gallery-card-foot">
              <span class="gallery-index">#${i + 1}</span>
              <div class="gallery-btns">
                <button type="button" class="mini-icon-btn" data-gal-move="left" data-idx="${i}" ${
                  i === 0 ? "disabled" : ""
                } aria-label="Geser screenshot ${i + 1} ke kiri" title="Geser kiri">${SVG.left}</button>
                <button type="button" class="mini-icon-btn" data-gal-move="right" data-idx="${i}" ${
                  i === gallery.length - 1 ? "disabled" : ""
                } aria-label="Geser screenshot ${i + 1} ke kanan" title="Geser kanan">${SVG.right}</button>
                <button type="button" class="mini-icon-btn danger" data-gal-del="${i}" aria-label="Hapus screenshot ${
                  i + 1
                }" title="Hapus">${SVG.trash}</button>
              </div>
            </div>
          </div>`
        )
        .join("")}
    </div>`;
}

function renderBodyEditorHtml(body: string): string {
  return `
    <div class="panel-card">
      <div class="panel-card-head">
        <div>
          <h2>Catatan &amp; Konten Markdown</h2>
          <p>Isi tambahan yang ditampilkan pada halaman detail.</p>
        </div>
      </div>

      <div class="md-toolbar-bar">
        <div class="md-format-group" role="group" aria-label="Format Markdown">
          <button type="button" class="md-tool-btn" data-md-fmt="h2" title="Heading 2">H2</button>
          <button type="button" class="md-tool-btn" data-md-fmt="bold" title="Tebal">B</button>
          <button type="button" class="md-tool-btn" data-md-fmt="italic" title="Miring">I</button>
          <button type="button" class="md-tool-btn" data-md-fmt="list" title="Daftar bullet">List</button>
          <button type="button" class="md-tool-btn" data-md-fmt="link" title="Tautan">Link</button>
          <button type="button" class="md-tool-btn" data-md-fmt="code" title="Kode inline">Code</button>
        </div>

        <div class="md-mode-seg" role="group" aria-label="Mode tampilan editor Markdown">
          <button type="button" data-md-mode="write" class="${mdMode === "write" ? "active" : ""}">Tulis</button>
          <button type="button" data-md-mode="preview" class="${mdMode === "preview" ? "active" : ""}">Pratinjau</button>
          <button type="button" data-md-mode="split" class="${mdMode === "split" ? "active" : ""}">Split</button>
        </div>
      </div>

      <div class="md-panes" id="md-panes" data-mode="${mdMode}">
        <div class="field" id="md-write-pane" ${mdMode === "preview" ? "hidden" : ""}>
          <label for="body-input" class="sr-only">Isi Markdown</label>
          <textarea id="body-input" name="body" class="mono-input" rows="12" placeholder="Tulis konten Markdown di sini...">${esc(
            body
          )}</textarea>
        </div>
        <div id="body-preview" class="md-preview" ${mdMode === "write" ? "hidden" : ""}></div>
      </div>

      <div class="md-foot">
        <span id="md-stats">0 kata · 0 karakter</span>
        <span>Mendukung heading, tebal, miring, daftar, dan tautan</span>
      </div>
    </div>`;
}

function renderForm(entry: Entry) {
  const fm = entry.fm;
  const form = $("#editor-form") as HTMLFormElement;

  if (collection === "projects") {
    const toolsCsv = Array.isArray(fm.tools) ? fm.tools.join(", ") : "";
    const servicesCsv = Array.isArray(fm.services) ? fm.services.join(", ") : "";
    const gallery = Array.isArray(fm.gallery) ? fm.gallery.map(String) : [];
    const story = (Array.isArray(fm.story) ? fm.story : []) as StoryItem[];
    const bgVal = String(fm.bg ?? BG_PRESETS[0].value);

    form.innerHTML = `
      <div class="editor-tabs" role="tablist" aria-label="Bagian editor proyek">
        <button type="button" role="tab" id="ptab-general" aria-controls="panel-general" aria-selected="${
          activeTab === "general"
        }" tabindex="${activeTab === "general" ? "0" : "-1"}" class="editor-tab" data-tab="general">Umum</button>
        <button type="button" role="tab" id="ptab-media" aria-controls="panel-media" aria-selected="${
          activeTab === "media"
        }" tabindex="${activeTab === "media" ? "0" : "-1"}" class="editor-tab" data-tab="media">Media &amp; Galeri <span class="tab-count" id="tab-gallery-count">${
          gallery.length
        }</span></button>
        <button type="button" role="tab" id="ptab-story" aria-controls="panel-story" aria-selected="${
          activeTab === "story"
        }" tabindex="${activeTab === "story" ? "0" : "-1"}" class="editor-tab" data-tab="story">Case Study <span class="tab-count" id="tab-story-count">${
          story.length
        }</span></button>
        <button type="button" role="tab" id="ptab-content" aria-controls="panel-content" aria-selected="${
          activeTab === "content"
        }" tabindex="${activeTab === "content" ? "0" : "-1"}" class="editor-tab" data-tab="content">Konten</button>
      </div>

      <div role="tabpanel" id="panel-general" aria-labelledby="ptab-general" class="tab-panel" ${
        activeTab === "general" ? "" : "hidden"
      }>
        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Informasi Utama</h2>
              <p>Identitas proyek, urutan tampil, dan ringkasan pembuka.</p>
            </div>
          </div>

          <div class="grid2">
            ${field("title", "Judul Proyek", textInput("title", fm.title, { required: true, placeholder: "Contoh: Student Command Center" }), {
              required: true,
              hint: entry.isNew ? "Slug file Markdown akan dibuat otomatis dari judul." : "",
            })}
            ${field("year", "Tahun", textInput("year", fm.year, { type: "number" }))}
          </div>

          <div class="grid2">
            ${field("sort_order", "Urutan di halaman Work", textInput("sort_order", fm.sort_order, { type: "number" }), {
              hint: "Angka lebih besar muncul lebih atas.",
            })}
            ${field("published_order", "Urutan terbaru di Home", textInput("published_order", fm.published_order, { type: "number" }), {
              hint: "Menentukan urutan di bagian Latest Work.",
            })}
          </div>

          ${field("url", "URL Situs Live", textInput("url", fm.url, { type: "url", placeholder: "https://contoh-proyek.com" }), {
            hint: "Kosongkan jika belum dipublikasikan secara publik.",
          })}

          ${field(
            "intro",
            "Ringkasan Intro",
            `<textarea id="input-intro" name="intro" rows="3" placeholder="Jelaskan inti proyek dalam 1 sampai 2 kalimat...">${esc(
              fm.intro ?? ""
            )}</textarea>`
          )}
        </div>

        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Visibilitas &amp; Status</h2>
              <p>Atur penempatan kartu di beranda dan mode tampilan galeri.</p>
            </div>
          </div>
          <div class="switch-row">
            ${switchCard("featured", "Featured on Home", "Tampilkan di bagian proyek unggulan halaman utama.", Boolean(fm.featured))}
            ${switchCard("maintained", "Maintained (Sembunyikan galeri)", "Tandai proyek aktif dirawat tanpa galeri screenshot.", Boolean(fm.maintained))}
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Klasifikasi &amp; Latar Kartu</h2>
              <p>Teknologi, layanan yang dikerjakan, serta warna latar cadangan.</p>
            </div>
          </div>

          <div class="grid2">
            ${field(
              "tools",
              "Tools &amp; Teknologi",
              `${textInput("tools", toolsCsv, { placeholder: "React, TypeScript, Tailwind CSS" })}<div class="tag-preview" id="preview-tools">${renderTagChips(
                toolsCsv
              )}</div>`,
              { hint: "Pisahkan tiap item dengan koma." }
            )}
            ${field(
              "services",
              "Layanan / Peran",
              `${textInput("services", servicesCsv, { placeholder: "UI design, Full-Stack build" })}<div class="tag-preview" id="preview-services">${renderTagChips(
                servicesCsv
              )}</div>`,
              { hint: "Pisahkan tiap item dengan koma." }
            )}
          </div>

          ${field(
            "bg",
            "Fallback Background CSS",
            `<div class="bg-control">
              <div class="bg-input-row">
                <span class="bg-swatch" id="bg-swatch" aria-hidden="true"></span>
                ${textInput("bg", bgVal, { placeholder: "linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)" })}
              </div>
              <div class="bg-presets">
                ${BG_PRESETS.map(
                  (p) =>
                    `<button type="button" class="bg-preset" data-bg-preset="${esc(p.value)}"><span class="bg-preset-dot" data-bg-dot="${esc(
                      p.value
                    )}"></span><span>${esc(p.label)}</span></button>`
                ).join("")}
              </div>
            </div>`,
            { hint: "Dipakai saat gambar atau mockup proyek sedang dimuat." }
          )}
        </div>
      </div>

      <div role="tabpanel" id="panel-media" aria-labelledby="ptab-media" class="tab-panel" ${
        activeTab === "media" ? "" : "hidden"
      }>
        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Aset Visual Utama</h2>
              <p>Klik Unggah atau seret file gambar langsung ke kartu. Thumbnail utama wajib diisi.</p>
            </div>
          </div>

          <div class="media-grid">
            ${mediaCard("image", "Thumbnail Utama", fm.image, { required: true, hint: "Dipakai pada kartu Work dan tabel dashboard." })}
            ${mediaCard("hero", "Hero Banner (Opsional)", fm.hero, { hint: "Banner lebar di bagian atas halaman detail proyek." })}
            ${mediaCard("icon", "Ikon Kartu Featured (Opsional)", fm.icon)}
            ${mediaCard("mockup_tablet", "Mockup Tablet (Opsional)", fm.mockup_tablet)}
            ${mediaCard("mockup_phone", "Mockup Ponsel (Opsional)", fm.mockup_phone)}
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Galeri Screenshot</h2>
              <p>Atur urutan gambar showcase proyek. Gunakan panah untuk menggeser urutan.</p>
            </div>
            <label class="upload-label">
              ${SVG.upload}
              <span>Unggah ke galeri</span>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" multiple id="gallery-upload-input" hidden>
            </label>
          </div>

          <textarea name="gallery" id="gallery-hidden-input" hidden>${esc(gallery.join("\n"))}</textarea>
          <div id="gallery-manager">${renderGalleryGrid(gallery)}</div>

          <div class="gallery-add-row">
            <label for="gallery-url-input" class="sr-only">Tambah URL screenshot</label>
            <input id="gallery-url-input" type="text" placeholder="Tempel URL gambar (/storage/... atau https://...) lalu klik Tambah">
            <button type="button" id="gallery-add-url-btn" class="btn btn-secondary btn-sm">Tambah URL</button>
          </div>
        </div>
      </div>

      <div role="tabpanel" id="panel-story" aria-labelledby="ptab-story" class="tab-panel" ${
        activeTab === "story" ? "" : "hidden"
      }>
        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Alur Case Study</h2>
              <p>Ceritakan konteks, ide, solusi, dan hasil proyek dalam beberapa bagian.</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="story-add">
              ${SVG.plus}
              <span>Tambah bagian</span>
            </button>
          </div>

          <div id="story-list" class="story-list">
            ${
              story.length === 0
                ? `<div class="gallery-empty">Belum ada bagian case study. Klik "Tambah bagian" untuk mulai menulis cerita proyek.</div>`
                : story
                    .map(
                      (s, i) => `
                  <div class="story-card" data-i="${i}">
                    <div class="story-card-head">
                      <span class="story-badge">Bagian ${i + 1}</span>
                      <div class="gallery-btns">
                        <button type="button" class="mini-icon-btn" data-story-up="${i}" ${
                          i === 0 ? "disabled" : ""
                        } aria-label="Pindahkan bagian ${i + 1} ke atas" title="Naik">${SVG.up}</button>
                        <button type="button" class="mini-icon-btn" data-story-down="${i}" ${
                          i === story.length - 1 ? "disabled" : ""
                        } aria-label="Pindahkan bagian ${i + 1} ke bawah" title="Turun">${SVG.down}</button>
                        <button type="button" class="mini-icon-btn danger" data-story-del="${i}" aria-label="Hapus bagian ${
                          i + 1
                        }" title="Hapus">${SVG.trash}</button>
                      </div>
                    </div>
                    ${field(
                      `story_title_${i}`,
                      "Judul Bagian",
                      `<input id="input-story_title_${i}" type="text" name="story_title_${i}" value="${esc(
                        s.title
                      )}" placeholder="Contoh: Starting point, Idea, Solution, Result">`
                    )}
                    ${field(
                      `story_text_${i}`,
                      "Narasi",
                      `<textarea id="input-story_text_${i}" name="story_text_${i}" rows="3" placeholder="Tuliskan penjelasan bagian ini...">${esc(
                        s.text
                      )}</textarea>`
                    )}
                  </div>`
                    )
                    .join("")
            }
          </div>
        </div>
      </div>

      <div role="tabpanel" id="panel-content" aria-labelledby="ptab-content" class="tab-panel" ${
        activeTab === "content" ? "" : "hidden"
      }>
        ${renderBodyEditorHtml(entry.body)}
      </div>
    `;
  } else {
    form.innerHTML = `
      <div class="tab-panel">
        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Detail Sertifikat</h2>
              <p>Informasi kredensial, penerbit, tahun terbit, dan urutan tampilan.</p>
            </div>
          </div>
          ${field("title", "Judul Sertifikat", textInput("title", fm.title, { required: true, placeholder: "Contoh: Google AI Professional Certificate" }), {
            required: true,
          })}
          <div class="grid2">
            ${field("issuer", "Penerbit / Platform", textInput("issuer", fm.issuer, { placeholder: "Contoh: Coursera, RevoU, Dicoding" }))}
            ${field("year", "Tahun", textInput("year", fm.year, { type: "number" }))}
          </div>
          <div class="grid2">
            ${field("credential_url", "URL Verifikasi Kredensial", textInput("credential_url", fm.credential_url, { type: "url", placeholder: "https://coursera.org/verify/..." }))}
            ${field("sort_order", "Urutan Tampil", textInput("sort_order", fm.sort_order, { type: "number" }))}
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-card-head">
            <div>
              <h2>Gambar Sertifikat</h2>
              <p>Unggah foto/scan sertifikat atau tempel path gambar.</p>
            </div>
          </div>
          ${mediaCard("image", "Gambar Sertifikat", fm.image, { required: true })}
        </div>

        ${renderBodyEditorHtml(entry.body)}
      </div>
    `;
  }

  wireFormInteractions(entry);
}

function updateMediaPreview(fieldName: string, url: string) {
  const stage = document.getElementById(`stage-${fieldName}`);
  const clearBtn = document.querySelector<HTMLButtonElement>(`[data-clear-media="${fieldName}"]`);
  const trimmed = url.trim();
  if (clearBtn) clearBtn.hidden = !trimmed;
  if (!stage) return;
  if (!trimmed) {
    stage.innerHTML = `<div class="media-stage-empty">${SVG.image}<span>Belum ada gambar. Unggah atau tempel URL.</span></div>`;
  } else {
    stage.innerHTML = `<img src="${esc(trimmed)}" alt="${esc(fieldName)}" loading="lazy">`;
  }
}

function updateMdStats() {
  const textarea = document.getElementById("body-input") as HTMLTextAreaElement | null;
  const stats = document.getElementById("md-stats");
  if (!textarea || !stats) return;
  const text = textarea.value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  stats.textContent = `${words} kata · ${textarea.value.length} karakter`;
}

function applyMdFormat(kind: string) {
  const textarea = document.getElementById("body-input") as HTMLTextAreaElement | null;
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const val = textarea.value;
  const selected = val.slice(start, end);
  let insert = "";
  let selStart = 0;
  let selEnd = 0;

  if (kind === "h2") {
    const inner = selected || "Subjudul";
    insert = `## ${inner}`;
    selStart = selected ? insert.length : 3;
    selEnd = selected ? insert.length : 3 + inner.length;
  } else if (kind === "bold") {
    const inner = selected || "teks tebal";
    insert = `**${inner}**`;
    selStart = selected ? insert.length : 2;
    selEnd = selected ? insert.length : 2 + inner.length;
  } else if (kind === "italic") {
    const inner = selected || "teks miring";
    insert = `*${inner}*`;
    selStart = selected ? insert.length : 1;
    selEnd = selected ? insert.length : 1 + inner.length;
  } else if (kind === "list") {
    const lines = (selected || "Poin pertama").split("\n");
    insert = lines.map((l) => `- ${l}`).join("\n");
    selStart = insert.length;
    selEnd = insert.length;
  } else if (kind === "link") {
    const inner = selected || "teks tautan";
    insert = `[${inner}](https://)`;
    selStart = insert.length - 1;
    selEnd = insert.length - 1;
  } else if (kind === "code") {
    const inner = selected || "kode";
    insert = `\`${inner}\``;
    selStart = selected ? insert.length : 1;
    selEnd = selected ? insert.length : 1 + inner.length;
  }

  textarea.value = val.slice(0, start) + insert + val.slice(end);
  textarea.focus();
  textarea.setSelectionRange(start + selStart, start + selEnd);
  dirty = true;
  updateSaveState();
  updateMdStats();
  if (mdMode !== "write") {
    $("#body-preview").innerHTML = renderMarkdown(textarea.value);
  }
}

function switchProjectTab(tab: ProjectTab) {
  activeTab = tab;
  document.querySelectorAll<HTMLButtonElement>(".editor-tab").forEach((btn) => {
    const isSel = btn.dataset.tab === tab;
    btn.setAttribute("aria-selected", String(isSel));
    btn.setAttribute("tabindex", isSel ? "0" : "-1");
    const panelId = btn.getAttribute("aria-controls");
    if (panelId) {
      const panel = document.getElementById(panelId);
      if (panel) panel.hidden = !isSel;
    }
  });
}

function wireFormInteractions(entry: Entry) {
  const form = $("#editor-form") as HTMLFormElement;

  const bgInput = form.querySelector<HTMLInputElement>('input[name="bg"]');
  const bgSwatch = document.getElementById("bg-swatch");
  const syncBgSwatch = (val: string) => {
    if (bgSwatch) bgSwatch.style.background = val || "#1d242b";
  };
  if (bgInput) {
    syncBgSwatch(bgInput.value);
    bgInput.addEventListener("input", () => syncBgSwatch(bgInput.value));
  }
  form.querySelectorAll<HTMLElement>("[data-bg-dot]").forEach((dot) => {
    dot.style.background = dot.dataset.bgDot ?? "";
  });
  form.querySelectorAll<HTMLButtonElement>("[data-bg-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!bgInput) return;
      bgInput.value = btn.dataset.bgPreset ?? "";
      syncBgSwatch(bgInput.value);
      dirty = true;
      updateSaveState();
    });
  });

  const titleInput = form.querySelector<HTMLInputElement>('input[name="title"]');
  titleInput?.addEventListener("input", () => {
    const v = titleInput.value.trim();
    $("#editor-title").textContent = v || entry.slug || "Tanpa judul";
  });

  for (const fieldName of ["tools", "services"]) {
    const inp = form.querySelector<HTMLInputElement>(`input[name="${fieldName}"]`);
    const prev = document.getElementById(`preview-${fieldName}`);
    inp?.addEventListener("input", () => {
      if (prev) prev.innerHTML = renderTagChips(inp.value);
    });
  }

  form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea").forEach((el) => {
    el.addEventListener("input", () => {
      if (el.getAttribute("aria-invalid") === "true") {
        el.removeAttribute("aria-invalid");
        const err = document.getElementById(`err-${el.name}`);
        if (err) {
          err.textContent = "";
          err.hidden = true;
        }
      }
      dirty = true;
      updateSaveState();
    });
  });

  const tabs = Array.from(form.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => {
      switchProjectTab(tab.dataset.tab as ProjectTab);
    });
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      let nextIdx = idx;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
      if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") nextIdx = 0;
      if (e.key === "End") nextIdx = tabs.length - 1;
      const target = tabs[nextIdx];
      switchProjectTab(target.dataset.tab as ProjectTab);
      target.focus();
    });
  });

  form.querySelectorAll<HTMLElement>("[data-media-card]").forEach((card) => {
    const fieldName = card.dataset.mediaCard!;
    const inp = card.querySelector<HTMLInputElement>(`input[name="${fieldName}"]`);
    inp?.addEventListener("input", () => updateMediaPreview(fieldName, inp.value));

    card.querySelector<HTMLButtonElement>(`[data-clear-media="${fieldName}"]`)?.addEventListener("click", () => {
      if (!inp) return;
      inp.value = "";
      updateMediaPreview(fieldName, "");
      dirty = true;
      updateSaveState();
    });

    const fileInput = card.querySelector<HTMLInputElement>(`[data-upload="${fieldName}"]`);
    fileInput?.addEventListener("change", () => {
      if (fileInput.files?.[0]) void uploadSingleImage(fieldName, fileInput.files[0]);
    });

    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      card.classList.add("is-dragover");
    });
    card.addEventListener("dragleave", () => card.classList.remove("is-dragover"));
    card.addEventListener("drop", (e) => {
      e.preventDefault();
      card.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) {
        void uploadSingleImage(fieldName, file);
      }
    });
  });

  const syncGalleryUi = (list: string[]) => {
    const hiddenArea = document.getElementById("gallery-hidden-input") as HTMLTextAreaElement | null;
    if (hiddenArea) hiddenArea.value = list.join("\n");
    const manager = document.getElementById("gallery-manager");
    if (manager) manager.innerHTML = renderGalleryGrid(list);
    const badge = document.getElementById("tab-gallery-count");
    if (badge) badge.textContent = String(list.length);
    wireGalleryButtons();
  };

  const getGalleryList = (): string[] => {
    const hiddenArea = document.getElementById("gallery-hidden-input") as HTMLTextAreaElement | null;
    return (hiddenArea?.value ?? "")
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const wireGalleryButtons = () => {
    const manager = document.getElementById("gallery-manager");
    if (!manager) return;
    manager.querySelectorAll<HTMLButtonElement>("[data-gal-move]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.idx);
        const dir = btn.dataset.galMove === "left" ? -1 : 1;
        const list = getGalleryList();
        const target = idx + dir;
        if (target < 0 || target >= list.length) return;
        [list[idx], list[target]] = [list[target], list[idx]];
        dirty = true;
        updateSaveState();
        syncGalleryUi(list);
      });
    });
    manager.querySelectorAll<HTMLButtonElement>("[data-gal-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.galDel);
        const list = getGalleryList();
        list.splice(idx, 1);
        dirty = true;
        updateSaveState();
        syncGalleryUi(list);
      });
    });
  };
  wireGalleryButtons();

  document.getElementById("gallery-add-url-btn")?.addEventListener("click", () => {
    const inp = document.getElementById("gallery-url-input") as HTMLInputElement | null;
    const url = inp?.value.trim() ?? "";
    if (!url) return;
    const list = getGalleryList();
    list.push(url);
    if (inp) inp.value = "";
    dirty = true;
    updateSaveState();
    syncGalleryUi(list);
  });

  const galUpload = document.getElementById("gallery-upload-input") as HTMLInputElement | null;
  galUpload?.addEventListener("change", () => {
    if (galUpload.files && galUpload.files.length > 0) {
      void uploadGalleryFiles(Array.from(galUpload.files));
      galUpload.value = "";
    }
  });

  document.getElementById("story-add")?.addEventListener("click", () => {
    collectForm();
    const story = (Array.isArray(current!.fm.story) ? [...current!.fm.story] : []) as StoryItem[];
    story.push({ title: "", text: "" });
    current!.fm.story = story;
    renderForm(current!);
    dirty = true;
    updateSaveState();
  });

  form.querySelectorAll<HTMLButtonElement>("[data-story-del]").forEach((b) =>
    b.addEventListener("click", () => {
      collectForm();
      const story = (Array.isArray(current!.fm.story) ? [...current!.fm.story] : []) as StoryItem[];
      story.splice(Number(b.dataset.storyDel), 1);
      current!.fm.story = story;
      renderForm(current!);
      dirty = true;
      updateSaveState();
    })
  );

  form.querySelectorAll<HTMLButtonElement>("[data-story-up], [data-story-down]").forEach((b) =>
    b.addEventListener("click", () => {
      collectForm();
      const isUp = b.hasAttribute("data-story-up");
      const idx = Number(isUp ? b.dataset.storyUp : b.dataset.storyDown);
      const target = isUp ? idx - 1 : idx + 1;
      const story = (Array.isArray(current!.fm.story) ? [...current!.fm.story] : []) as StoryItem[];
      if (target < 0 || target >= story.length) return;
      [story[idx], story[target]] = [story[target], story[idx]];
      current!.fm.story = story;
      renderForm(current!);
      dirty = true;
      updateSaveState();
    })
  );

  const bodyInput = document.getElementById("body-input") as HTMLTextAreaElement | null;
  const bodyPreview = document.getElementById("body-preview");
  const mdPanes = document.getElementById("md-panes");
  const mdWritePane = document.getElementById("md-write-pane");

  const syncMdMode = (nextMode: MdMode) => {
    mdMode = nextMode;
    if (mdPanes) mdPanes.dataset.mode = nextMode;
    if (mdWritePane) mdWritePane.hidden = nextMode === "preview";
    if (bodyPreview) {
      bodyPreview.hidden = nextMode === "write";
      if (nextMode !== "write" && bodyInput) {
        bodyPreview.innerHTML = renderMarkdown(bodyInput.value);
      }
    }
    form.querySelectorAll<HTMLButtonElement>("[data-md-mode]").forEach((btn) =>
      btn.classList.toggle("active", btn.dataset.mdMode === nextMode)
    );
  };

  form.querySelectorAll<HTMLButtonElement>("[data-md-mode]").forEach((btn) =>
    btn.addEventListener("click", () => syncMdMode(btn.dataset.mdMode as MdMode))
  );

  form.querySelectorAll<HTMLButtonElement>("[data-md-fmt]").forEach((btn) =>
    btn.addEventListener("click", () => applyMdFormat(btn.dataset.mdFmt!))
  );

  bodyInput?.addEventListener("input", () => {
    updateMdStats();
    if (mdMode !== "write" && bodyPreview) {
      bodyPreview.innerHTML = renderMarkdown(bodyInput.value);
    }
  });

  if (mdMode !== "write" && bodyPreview && bodyInput) {
    bodyPreview.innerHTML = renderMarkdown(bodyInput.value);
  }
  updateMdStats();
}

function renderMarkdown(md: string): string {
  const lines = esc(md).split(/\n/);
  const out: string[] = [];
  let inList = false;
  for (const line of lines) {
    const inline = (s: string) =>
      s
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    if (/^#{1,3}\s/.test(line)) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      const level = line.match(/^#+/)![0].length;
      out.push(`<h${level + 1}>${inline(line.replace(/^#+\s/, ""))}</h${level + 1}>`);
    } else if (/^[-*]\s/.test(line)) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${inline(line.replace(/^[-*]\s/, ""))}</li>`);
    } else if (line.trim() === "") {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
    } else {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  if (inList) out.push("</ul>");
  return out.join("\n") || `<p class="empty">Belum ada isi Markdown.</p>`;
}

// ---------- Data Collection & Validation ----------
function collectForm() {
  if (!current) return;
  const form = $("#editor-form") as HTMLFormElement;
  const data = new FormData(form);
  const get = (n: string) => String(data.get(n) ?? "").trim();
  const num = (n: string) => parseInt(get(n), 10) || 0;
  const list = (n: string) =>
    get(n)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const fm = current.fm;
  fm.title = get("title");
  fm.year = num("year");
  fm.image = get("image");

  if (collection === "projects") {
    fm.featured = data.get("featured") === "on";
    fm.maintained = data.get("maintained") === "on";
    fm.sort_order = num("sort_order");
    fm.published_order = num("published_order");
    fm.tools = list("tools");
    fm.services = list("services");
    fm.bg = get("bg");
    for (const k of ["hero", "icon", "mockup_tablet", "mockup_phone"] as const) {
      const v = get(k);
      if (v) fm[k] = v;
      else delete fm[k];
    }
    fm.gallery = get("gallery")
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    fm.url = get("url") || null;
    fm.intro = get("intro");
    const story: StoryItem[] = [];
    for (let i = 0; data.has(`story_title_${i}`); i++) {
      story.push({ title: get(`story_title_${i}`), text: get(`story_text_${i}`) });
    }
    fm.story = story;
  } else {
    fm.issuer = get("issuer");
    fm.credential_url = get("credential_url") || null;
    fm.sort_order = num("sort_order");
  }
  current.body = String(data.get("body") ?? "");
}

function setFieldError(name: string, message: string) {
  const input = document.getElementById(`input-${name}`);
  const err = document.getElementById(`err-${name}`);
  if (input) input.setAttribute("aria-invalid", "true");
  if (err) {
    err.textContent = message;
    err.hidden = false;
  }
}

function validateCurrent(): boolean {
  if (!current) return false;
  const title = String(current.fm.title ?? "").trim();
  const image = String(current.fm.image ?? "").trim();

  if (!title) {
    if (collection === "projects") switchProjectTab("general");
    setFieldError("title", "Judul wajib diisi sebelum menyimpan.");
    document.getElementById("input-title")?.focus();
    setEditorAlert("Lengkapi kolom Judul terlebih dahulu.", "err");
    return false;
  }
  if (!image) {
    if (collection === "projects") switchProjectTab("media");
    setFieldError("image", "Gambar thumbnail wajib diisi atau diunggah.");
    document.getElementById("input-image")?.focus();
    setEditorAlert("Thumbnail utama wajib diisi sebelum menyimpan.", "err");
    return false;
  }
  return true;
}

function updateSaveState() {
  const saveBottom = $("#save-btn") as HTMLButtonElement;
  const saveTop = $("#save-btn-top") as HTMLButtonElement;
  const discardBtn = $("#discard-btn") as HTMLButtonElement;
  const badge = $("#dirty-badge");
  const badgeText = $("#dirty-badge-text");

  const label = dirty ? (demo ? "Simpan (Demo)" : "Simpan & commit") : "Tersimpan";
  saveBottom.disabled = !dirty;
  saveBottom.textContent = label;
  saveTop.disabled = !dirty;
  saveTop.textContent = label;
  discardBtn.disabled = !dirty;

  badge.dataset.state = dirty ? "dirty" : "saved";
  badgeText.textContent = dirty ? "Belum disimpan" : "Tersimpan";
}

// ---------- Upload ----------
const UPLOAD_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

async function uploadFileToRepo(file: File): Promise<string> {
  const ext = UPLOAD_TYPES[file.type];
  if (!ext) throw new Error("Format gambar tidak didukung. Pakai PNG, JPG, WebP, GIF, atau AVIF.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Gambar terlalu besar. Maksimal 5 MB.");
  const buf = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  buf.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  const base = file.name.toLowerCase().replace(/\.[^.]*$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "image";
  const safe = `${base}.${ext}`;
  const path = `public/storage/${collection}/${Date.now()}-${safe}`;
  await writeFile(token, path, btoa(binary), `cms: upload ${safe}`);
  return path.replace(/^public/, "");
}

async function uploadSingleImage(fieldName: string, file: File) {
  if (!current) return;
  if (demo) {
    showToast("Mode demo: unggah file ke GitHub dinonaktifkan. Tempel URL gambar untuk simulasi.", "info");
    return;
  }
  showToast(`Mengunggah ${file.name}...`, "info", 0);
  try {
    const publicPath = await uploadFileToRepo(file);
    collectForm();
    current.fm[fieldName] = publicPath;
    renderForm(current);
    dirty = true;
    updateSaveState();
    showToast(`Berhasil mengunggah ke ${publicPath}. Jangan lupa simpan entri.`, "ok");
  } catch (err) {
    showToast(`Upload gagal: ${err instanceof Error ? err.message : err}`, "err");
  }
}

async function uploadGalleryFiles(files: File[]) {
  if (!current) return;
  if (demo) {
    showToast("Mode demo: unggah file ke GitHub dinonaktifkan. Gunakan kolom Tambah URL.", "info");
    return;
  }
  showToast(`Mengunggah ${files.length} gambar ke galeri...`, "info", 0);
  try {
    collectForm();
    const gallery = Array.isArray(current.fm.gallery) ? [...current.fm.gallery.map(String)] : [];
    for (const file of files) {
      const publicPath = await uploadFileToRepo(file);
      gallery.push(publicPath);
    }
    current.fm.gallery = gallery;
    renderForm(current);
    dirty = true;
    updateSaveState();
    showToast(`${files.length} gambar berhasil ditambahkan ke galeri. Jangan lupa simpan.`, "ok");
  } catch (err) {
    showToast(`Upload galeri gagal: ${err instanceof Error ? err.message : err}`, "err");
  }
}

// ---------- Save, Discard & Delete ----------
async function save() {
  if (!current) return;
  setEditorAlert("");
  collectForm();
  if (!validateCurrent()) return;

  if (current.isNew) {
    current.slug = slugify(String(current.fm.title));
    if (entries.some((e) => e !== current && e.slug === current!.slug)) {
      if (collection === "projects") switchProjectTab("general");
      setFieldError("title", `Slug "${current.slug}" sudah dipakai entri lain.`);
      setEditorAlert(`Slug "${current.slug}" sudah ada. Ubah judul agar unik.`, "err");
      return;
    }
    current.path = `${COLLECTIONS[collection].dir}/${current.slug}.md`;
  }

  const source = serializeMarkdownFile(current.fm, current.body, COLLECTIONS[collection].order);

  if (demo) {
    current.isNew = false;
    savedSnapshot = cloneSnapshot(current.fm, current.body);
    dirty = false;
    $("#editor-slug").textContent = current.path;
    updateSaveState();
    updateCollectionCounts();
    showToast("Mode demo: perubahan disimpan di sesi lokal saja.", "ok");
    return;
  }

  const btnBottom = $("#save-btn") as HTMLButtonElement;
  const btnTop = $("#save-btn-top") as HTMLButtonElement;
  btnBottom.disabled = true;
  btnTop.disabled = true;
  btnBottom.textContent = "Menyimpan...";
  btnTop.textContent = "Menyimpan...";

  try {
    const result = await writeFile(
      token,
      current.path,
      encodeBase64Utf8(source),
      `cms: ${current.isNew ? "create" : "update"} ${collection}/${current.slug}`,
      current.isNew ? undefined : current.sha
    );
    current.sha = result.sha;
    current.isNew = false;
    savedSnapshot = cloneSnapshot(current.fm, current.body);
    dirty = false;
    $("#editor-slug").textContent = current.path;
    if (collection === "projects") {
      const liveBtn = $("#view-live-btn") as HTMLAnchorElement;
      liveBtn.href = `/project/${current.slug}`;
      liveBtn.hidden = false;
    }
    updateSaveState();
    updateCollectionCounts();
    showToast("Tersimpan dan ter-commit ke GitHub. Situs sedang di-deploy ulang.", "ok");
  } catch (err) {
    const msg =
      err instanceof GitHubError && err.status === 409
        ? "Konflik file: berkas telah berubah di repositori sejak dimuat. Muat ulang halaman lalu ulangi."
        : err instanceof Error
        ? err.message
        : String(err);
    setEditorAlert(`Simpan gagal: ${msg}`, "err");
    showToast("Simpan gagal. Periksa pesan galat di editor.", "err");
    updateSaveState();
  }
}

async function discardChanges() {
  if (!current || !dirty) return;
  const ok = await confirmAction({
    title: "Batalkan perubahan?",
    message: current.isNew
      ? "Draft baru ini akan dibuang dan Anda akan kembali ke dashboard."
      : "Semua perubahan yang belum disimpan akan dikembalikan ke versi terakhir.",
    okLabel: "Batalkan perubahan",
    danger: true,
  });
  if (!ok) return;

  if (current.isNew) {
    await showListView({ force: true });
    showToast("Draft baru dibuang.", "info");
    return;
  }

  if (savedSnapshot) {
    const restored = cloneSnapshot(savedSnapshot.fm, savedSnapshot.body);
    current.fm = restored.fm;
    current.body = restored.body;
  }
  dirty = false;
  setEditorAlert("");
  $("#editor-title").textContent = String(current.fm.title || current.slug);
  renderForm(current);
  updateSaveState();
  showToast("Perubahan dikembalikan ke kondisi tersimpan.", "info");
}

async function removeEntry(target: Entry) {
  const titleLabel = String(target.fm.title || target.slug);
  const ok = await confirmAction({
    title: `Hapus "${titleLabel}"?`,
    message:
      demo || target.isNew
        ? "Entri ini akan dihapus dari sesi kerja saat ini."
        : "Tindakan ini akan menghapus berkas Markdown dari repositori GitHub dan membuat commit penghapusan.",
    okLabel: "Ya, hapus entri",
    danger: true,
  });
  if (!ok) return;

  const wasInEditor = current === target && !$("#editor-view").hidden;

  if (demo || target.isNew) {
    entries = entries.filter((e) => e !== target);
    if (wasInEditor) {
      current = null;
      dirty = false;
      await showListView({ force: true });
    } else {
      renderDashboard();
    }
    showToast(demo ? "Mode demo: entri dihapus dari sesi lokal." : "Draft dibuang.", "ok");
    return;
  }

  try {
    await deleteFile(token, target.path, target.sha, `cms: delete ${collection}/${target.slug}`);
    entries = entries.filter((e) => e !== target);
    if (wasInEditor) {
      current = null;
      dirty = false;
      await showListView({ force: true });
    } else {
      renderDashboard();
    }
    showToast("Entri berhasil dihapus dan ter-commit.", "ok");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (wasInEditor) setEditorAlert(`Hapus gagal: ${msg}`, "err");
    showToast(`Hapus gagal: ${msg}`, "err");
  }
}

async function createEntry() {
  if (dirty && current) {
    const ok = await confirmAction({
      title: "Buat entri baru?",
      message: "Ada perubahan yang belum disimpan pada entri saat ini dan akan dibuang.",
      okLabel: "Buang & buat baru",
      danger: true,
    });
    if (!ok) return;
  }

  const year = new Date().getFullYear();
  const fm: Frontmatter =
    collection === "projects"
      ? {
          title: "",
          year,
          featured: false,
          maintained: false,
          sort_order: 10,
          published_order: 10,
          tools: [],
          services: [],
          bg: BG_PRESETS[0].value,
          image: "",
          gallery: [],
          url: null,
          intro: "",
          story: [],
        }
      : {
          title: "",
          issuer: "",
          year,
          image: "",
          credential_url: null,
          sort_order: 10,
        };

  activeTab = "general";
  const entry: Entry = {
    slug: "baru",
    path: `${COLLECTIONS[collection].dir}/baru.md`,
    sha: "",
    fm,
    body: "",
    isNew: true,
  };
  entries = [entry, ...entries];
  openEditor(entry);
  document.getElementById("input-title")?.focus();
}

// ---------- Boot & Event Wiring ----------
async function boot() {
  $("#login-view").hidden = true;
  $("#app-view").hidden = false;
  syncThemeButtons();

  const userChip = $("#user-chip");
  if (demo) {
    userChip.textContent = "Mode Demo";
    userChip.dataset.mode = "demo";
    collectionCounts.projects = demoEntries("projects").length;
    collectionCounts.certificates = demoEntries("certificates").length;
  } else {
    try {
      const user = await getUser(token);
      userChip.textContent = `@${user.login}`;
      delete userChip.dataset.mode;
      void listDir(token, COLLECTIONS.certificates.dir)
        .then((files) => {
          collectionCounts.certificates = files.length;
          updateCollectionCounts();
        })
        .catch(() => {});
    } catch {
      token = "";
      sessionStorage.removeItem("cms_token");
      $("#app-view").hidden = true;
      $("#login-view").hidden = false;
      setLoginStatus("Sesi GitHub berakhir. Silakan masuk kembali.", "info");
      return;
    }
  }

  await loadCollection("projects");
}

syncThemeButtons();
document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]").forEach((btn) =>
  btn.addEventListener("click", toggleTheme)
);

document.querySelectorAll<HTMLButtonElement>("[data-collection]").forEach((b) =>
  b.addEventListener("click", () => {
    const target = b.dataset.collection as CollectionName;
    if (target === collection && !$("#list-view").hidden) return;
    void (async () => {
      if (dirty) {
        const ok = await confirmAction({
          title: `Pindah ke ${COLLECTIONS[target].label}?`,
          message: "Ada perubahan belum disimpan pada entri saat ini yang akan dibuang.",
          okLabel: "Buang & pindah",
          danger: true,
        });
        if (!ok) return;
      }
      dirty = false;
      activeTab = "general";
      await loadCollection(target);
    })();
  })
);

$("#brand-home-btn").addEventListener("click", () => {
  if (!$("#editor-view").hidden) {
    void showListView();
  }
});

$("#back-to-list").addEventListener("click", () => void showListView());

const searchInput = $("#search-input") as HTMLInputElement;
const searchClear = $("#search-clear");
searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value;
  searchClear.hidden = !searchQuery;
  renderDashboard();
});
searchClear.addEventListener("click", () => {
  searchQuery = "";
  searchInput.value = "";
  searchClear.hidden = true;
  searchInput.focus();
  renderDashboard();
});

document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((btn) =>
  btn.addEventListener("click", () => {
    projectFilter = btn.dataset.filter as ProjectFilter;
    document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((b) =>
      b.classList.toggle("active", b === btn)
    );
    renderDashboard();
  })
);

$("#sort-select").addEventListener("change", (e) => {
  sortMode = (e.target as HTMLSelectElement).value as SortMode;
  renderDashboard();
});

$("#login-btn").addEventListener("click", login);
$("#logout-btn").addEventListener("click", () => void logout());
$("#save-btn").addEventListener("click", () => void save());
$("#save-btn-top").addEventListener("click", () => void save());
$("#discard-btn").addEventListener("click", () => void discardChanges());
$("#delete-btn").addEventListener("click", () => {
  if (current) void removeEntry(current);
});
$("#new-btn").addEventListener("click", () => void createEntry());
$("#toast-close").addEventListener("click", hideToast);

window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    if (!$("#app-view").hidden && !$("#editor-view").hidden) {
      e.preventDefault();
      if (dirty) void save();
    }
  }
});

window.addEventListener("beforeunload", (e) => {
  if (dirty) e.preventDefault();
});

if (demo || token) void boot();
