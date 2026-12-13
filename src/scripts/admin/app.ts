import { parseMarkdownFile, serializeMarkdownFile, type Frontmatter } from "./yaml";
import {
  GitHubError, deleteFile, encodeBase64Utf8, getUser, listDir, readFile, writeFile,
} from "./github";

type CollectionName = "projects" | "certificates";
interface Entry {
  slug: string;
  path: string;
  sha: string;
  fm: Frontmatter;
  body: string;
  isNew?: boolean;
}

const COLLECTIONS: Record<CollectionName, { label: string; dir: string; order: string[] }> = {
  projects: {
    label: "Projects",
    dir: "src/content/projects",
    order: ["title", "year", "featured", "maintained", "sort_order", "published_order", "tools", "services", "bg", "image", "hero", "icon", "mockup_tablet", "mockup_phone", "gallery", "url", "intro", "story"],
  },
  certificates: {
    label: "Certificates",
    dir: "src/content/certificates",
    order: ["title", "issuer", "year", "image", "credential_url", "sort_order"],
  },
};

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const demo = new URLSearchParams(location.search).has("demo");
let token = sessionStorage.getItem("cms_token") ?? "";
let collection: CollectionName = "projects";
let entries: Entry[] = [];
let current: Entry | null = null;
let dirty = false;

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function setStatus(text: string, kind: "ok" | "err" | "info" = "info") {
  document.querySelectorAll<HTMLElement>(".status").forEach((el) => {
    el.textContent = text;
    el.dataset.kind = kind;
    el.hidden = !text;
  });
}

function slugify(title: string): string {
  return title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "untitled";
}

// ---------- demo seed (build-time content, read-only mock) ----------
const __DEMO_SEED__ = (window as unknown as { __DEMO_SEED__?: Record<string, Array<{ slug: string; source: string }>> }).__DEMO_SEED__;
function demoEntries(name: CollectionName): Entry[] {
  const seed = typeof __DEMO_SEED__ !== "undefined" ? __DEMO_SEED__[name] ?? [] : [];
  return seed.map((s) => {
    const { fm, body } = parseMarkdownFile(s.source);
    return { slug: s.slug, path: `${COLLECTIONS[name].dir}/${s.slug}.md`, sha: "demo", fm, body };
  });
}

// ---------- auth ----------
function login() {
  const popup = window.open("/api/auth", "cms-oauth", "width=640,height=760");
  if (!popup) { setStatus("Popup diblokir browser. Izinkan popup lalu coba lagi.", "err"); return; }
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
        sessionStorage.setItem("cms_token", token);
        void boot();
      } else {
        setStatus(`Login gagal: ${payload.error ?? "unknown error"}`, "err");
      }
    } catch {
      setStatus("Login gagal: respons OAuth tidak terbaca.", "err");
    }
  };
  window.addEventListener("message", onMessage);
}

function logout() {
  token = "";
  sessionStorage.removeItem("cms_token");
  location.reload();
}

// ---------- data ----------
async function loadCollection(name: CollectionName) {
  collection = name;
  document.querySelectorAll<HTMLButtonElement>("[data-collection]").forEach((b) =>
    b.classList.toggle("active", b.dataset.collection === name));
  $("#list-title").textContent = COLLECTIONS[name].label;
  if (demo) {
    entries = demoEntries(name);
  } else {
    setStatus("Memuat dari GitHub…");
    const files = await listDir(token, COLLECTIONS[name].dir);
    entries = await Promise.all(files.map(async (f) => {
      const { content, sha } = await readFile(token, f.path);
      const { fm, body } = parseMarkdownFile(content);
      return { slug: f.name.replace(/\.md$/, ""), path: f.path, sha, fm, body };
    }));
    setStatus("");
  }
  entries.sort((a, b) =>
    Number(b.fm.published_order ?? b.fm.sort_order ?? 0) - Number(a.fm.published_order ?? a.fm.sort_order ?? 0));
  renderList();
  if (entries[0]) select(entries[0]);
}

function renderList() {
  const list = $("#entry-list");
  list.innerHTML = entries.map((e) => `
    <button class="entry ${current?.slug === e.slug ? "active" : ""}" data-slug="${esc(e.slug)}">
      ${e.fm.image ? `<img src="${esc(e.fm.image)}" alt="" loading="lazy">` : `<span class="entry-noimg"></span>`}
      <span class="entry-meta">
        <strong>${esc(e.fm.title ?? e.slug)}</strong>
        <small>${esc(e.fm.year ?? "")}${e.fm.featured ? " · Featured" : ""}${e.isNew ? " · Draft baru" : ""}</small>
      </span>
    </button>`).join("") || `<p class="empty">Belum ada entri.</p>`;
  list.querySelectorAll<HTMLButtonElement>("[data-slug]").forEach((b) =>
    b.addEventListener("click", () => {
      const entry = entries.find((e) => e.slug === b.dataset.slug);
      if (entry) select(entry);
    }));
}

function field(label: string, inner: string, hint = ""): string {
  return `<label class="field"><span>${label}</span>${inner}${hint ? `<small>${hint}</small>` : ""}</label>`;
}
function textInput(name: string, value: unknown, type = "text"): string {
  return `<input type="${type}" name="${name}" value="${esc(value ?? "")}">`;
}
function imageField(name: string, label: string, value: unknown): string {
  return field(label, `
    <span class="image-field">
      ${value ? `<img src="${esc(value)}" alt="">` : ""}
      <input type="text" name="${name}" value="${esc(value ?? "")}" placeholder="/storage/… atau https://…">
      <label class="upload">Upload<input type="file" accept="image/*" data-upload="${name}" hidden></label>
    </span>`);
}

function renderForm(entry: Entry) {
  const fm = entry.fm;
  const form = $("#editor-form") as HTMLFormElement;
  let html = "";
  if (collection === "projects") {
    const story = (Array.isArray(fm.story) ? fm.story : []) as Array<{ title: string; text: string }>;
    html = `
      <div class="grid2">
        ${field("Title", textInput("title", fm.title))}
        ${field("Year", textInput("year", fm.year, "number"))}
      </div>
      <div class="grid2">
        ${field("Sort order (Work)", textInput("sort_order", fm.sort_order, "number"))}
        ${field("Latest order (Home)", textInput("published_order", fm.published_order, "number"))}
      </div>
      <div class="toggles">
        <label><input type="checkbox" name="featured" ${fm.featured ? "checked" : ""}> Featured on Home</label>
        <label><input type="checkbox" name="maintained" ${fm.maintained ? "checked" : ""}> Hide gallery (maintained)</label>
      </div>
      <div class="grid2">
        ${field("Tools & tech", textInput("tools", Array.isArray(fm.tools) ? fm.tools.join(", ") : ""), "Pisahkan dengan koma")}
        ${field("Services", textInput("services", Array.isArray(fm.services) ? fm.services.join(", ") : ""), "Pisahkan dengan koma")}
      </div>
      ${field("Live website URL", textInput("url", fm.url))}
      ${field("Fallback background", textInput("bg", fm.bg))}
      ${imageField("image", "Thumbnail image", fm.image)}
      <div class="grid2">
        ${imageField("hero", "Hero image (opsional)", fm.hero)}
        ${imageField("icon", "Featured card icon (opsional)", fm.icon)}
      </div>
      <div class="grid2">
        ${imageField("mockup_tablet", "Tablet mockup (opsional)", fm.mockup_tablet)}
        ${imageField("mockup_phone", "Phone mockup (opsional)", fm.mockup_phone)}
      </div>
      ${field("Gallery screenshots", `<textarea name="gallery" rows="3" placeholder="Satu URL gambar per baris">${esc(Array.isArray(fm.gallery) ? fm.gallery.join("\n") : "")}</textarea>`)}
      ${field("Intro summary", `<textarea name="intro" rows="4">${esc(fm.intro ?? "")}</textarea>`)}
      <fieldset class="story"><legend>Case study story</legend>
        <div id="story-list">
        ${story.map((s, i) => `
          <div class="story-item" data-i="${i}">
            <div class="story-head"><span>Section ${i + 1}</span>
              <button type="button" class="mini danger" data-story-del="${i}">Hapus</button></div>
            ${field("Section title", `<input type="text" name="story_title_${i}" value="${esc(s.title)}">`)}
            ${field("Section text", `<textarea name="story_text_${i}" rows="3">${esc(s.text)}</textarea>`)}
          </div>`).join("")}
        </div>
        <button type="button" class="mini" id="story-add">+ Tambah section</button>
      </fieldset>`;
  } else {
    html = `
      ${field("Title", textInput("title", fm.title))}
      <div class="grid2">
        ${field("Issuer", textInput("issuer", fm.issuer))}
        ${field("Year", textInput("year", fm.year, "number"))}
      </div>
      ${imageField("image", "Certificate image", fm.image)}
      ${field("Credential verification URL", textInput("credential_url", fm.credential_url))}
      ${field("Sort order", textInput("sort_order", fm.sort_order, "number"))}`;
  }
  html += `
    <div class="body-editor">
      <div class="body-head"><span>Body (Markdown)</span>
        <span class="seg"><button type="button" id="tab-write" class="active">Write</button><button type="button" id="tab-preview">Preview</button></span>
      </div>
      <textarea name="body" id="body-input" rows="10" placeholder="Tulis isi Markdown di sini…">${esc(entry.body)}</textarea>
      <div id="body-preview" class="preview" hidden></div>
    </div>`;
  form.innerHTML = html;
  dirty = false;
  updateSaveState();
  form.querySelectorAll("input, textarea").forEach((el) =>
    el.addEventListener("input", () => { dirty = true; updateSaveState(); }));
  form.querySelectorAll<HTMLInputElement>("[data-upload]").forEach((input) =>
    input.addEventListener("change", () => void uploadImage(input)));
  $("#story-add")?.addEventListener("click", () => {
    collectForm();
    const story = (Array.isArray(current!.fm.story) ? [...current!.fm.story] : []) as Array<{ title: string; text: string }>;
    story.push({ title: "", text: "" });
    current!.fm.story = story;
    renderForm(current!);
    dirty = true; updateSaveState();
  });
  form.querySelectorAll<HTMLButtonElement>("[data-story-del]").forEach((b) =>
    b.addEventListener("click", () => {
      collectForm();
      const story = (Array.isArray(current!.fm.story) ? [...current!.fm.story] : []) as Array<{ title: string; text: string }>;
      story.splice(Number(b.dataset.storyDel), 1);
      current!.fm.story = story;
      renderForm(current!);
      dirty = true; updateSaveState();
    }));
  const writeTab = $("#tab-write"), previewTab = $("#tab-preview");
  writeTab.addEventListener("click", () => {
    writeTab.classList.add("active"); previewTab.classList.remove("active");
    $("#body-input").hidden = false; $("#body-preview").hidden = true;
  });
  previewTab.addEventListener("click", () => {
    previewTab.classList.add("active"); writeTab.classList.remove("active");
    $("#body-input").hidden = true;
    const pv = $("#body-preview");
    pv.hidden = false;
    pv.innerHTML = renderMarkdown(($("#body-input") as HTMLTextAreaElement).value);
  });
}

function renderMarkdown(md: string): string {
  const lines = esc(md).split(/\n/);
  const out: string[] = [];
  let inList = false;
  for (const line of lines) {
    const inline = (s: string) => s
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    if (/^#{1,3}\s/.test(line)) {
      if (inList) { out.push("</ul>"); inList = false; }
      const level = line.match(/^#+/)![0].length;
      out.push(`<h${level + 1}>${inline(line.replace(/^#+\s/, ""))}</h${level + 1}>`);
    } else if (/^[-*]\s/.test(line)) {
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`<li>${inline(line.replace(/^[-*]\s/, ""))}</li>`);
    } else if (line.trim() === "") {
      if (inList) { out.push("</ul>"); inList = false; }
    } else {
      if (inList) { out.push("</ul>"); inList = false; }
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  if (inList) out.push("</ul>");
  return out.join("\n") || `<p class="empty">Belum ada isi.</p>`;
}

function collectForm() {
  if (!current) return;
  const form = $("#editor-form") as HTMLFormElement;
  const data = new FormData(form);
  const get = (n: string) => String(data.get(n) ?? "").trim();
  const num = (n: string) => parseInt(get(n), 10) || 0;
  const list = (n: string) => get(n).split(",").map((s) => s.trim()).filter(Boolean);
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
      if (v) fm[k] = v; else delete fm[k];
    }
    fm.gallery = get("gallery").split(/\n/).map((s) => s.trim()).filter(Boolean);
    fm.url = get("url") || null;
    fm.intro = get("intro");
    const story: Array<{ title: string; text: string }> = [];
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

function select(entry: Entry) {
  if (dirty && current && current.slug !== entry.slug &&
      !confirm("Ada perubahan belum disimpan. Pindah entri dan buang perubahan?")) return;
  current = entry;
  $("#editor-title").textContent = String(entry.fm.title ?? entry.slug);
  $("#editor-slug").textContent = entry.path;
  renderList();
  renderForm(entry);
  document.body.classList.add("editing");
}

function updateSaveState() {
  const btn = $("#save-btn") as HTMLButtonElement;
  btn.disabled = !dirty;
  btn.textContent = dirty ? "Simpan & commit" : "Tersimpan";
}

async function uploadImage(input: HTMLInputElement) {
  const file = input.files?.[0];
  if (!file || !current) return;
  const fieldName = input.dataset.upload!;
  if (demo) { setStatus("Mode demo: upload dinonaktifkan.", "info"); return; }
  setStatus(`Mengunggah ${file.name}…`);
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    buf.forEach((b) => { binary += String.fromCharCode(b); });
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-");
    const path = `public/storage/${collection}/${Date.now()}-${safe}`;
    await writeFile(token, path, btoa(binary), `cms: upload ${safe}`);
    collectForm();
    current.fm[fieldName] = path.replace(/^public/, "");
    renderForm(current);
    dirty = true; updateSaveState();
    setStatus(`Gambar terunggah ke ${path}. Jangan lupa simpan entri.`, "ok");
  } catch (err) {
    setStatus(`Upload gagal: ${err instanceof Error ? err.message : err}`, "err");
  }
}

async function save() {
  if (!current) return;
  collectForm();
  if (!String(current.fm.title ?? "").trim()) { setStatus("Title wajib diisi.", "err"); return; }
  if (!String(current.fm.image ?? "").trim()) { setStatus("Image wajib diisi.", "err"); return; }
  if (current.isNew) {
    current.slug = slugify(String(current.fm.title));
    if (entries.some((e) => e !== current && e.slug === current!.slug)) {
      setStatus(`Slug "${current.slug}" sudah dipakai entri lain. Ganti title.`, "err");
      return;
    }
    current.path = `${COLLECTIONS[collection].dir}/${current.slug}.md`;
  }
  const source = serializeMarkdownFile(current.fm, current.body, COLLECTIONS[collection].order);
  if (demo) {
    dirty = false; current.isNew = false; updateSaveState(); renderList();
    setStatus("Mode demo: perubahan hanya lokal, tidak di-commit.", "ok");
    return;
  }
  const btn = $("#save-btn") as HTMLButtonElement;
  btn.disabled = true; btn.textContent = "Menyimpan…";
  try {
    const result = await writeFile(
      token, current.path, encodeBase64Utf8(source),
      `cms: ${current.isNew ? "create" : "update"} ${collection}/${current.slug}`,
      current.isNew ? undefined : current.sha,
    );
    current.sha = result.sha;
    current.isNew = false;
    dirty = false;
    $("#editor-slug").textContent = current.path;
    renderList(); updateSaveState();
    setStatus(`Tersimpan dan ter-commit. Situs akan ter-deploy ulang otomatis.`, "ok");
  } catch (err) {
    const msg = err instanceof GitHubError && err.status === 409
      ? "Konflik: file berubah di repo sejak dimuat. Muat ulang halaman lalu ulangi edit."
      : err instanceof Error ? err.message : String(err);
    setStatus(`Simpan gagal: ${msg}`, "err");
    updateSaveState();
  }
}

async function remove() {
  if (!current) return;
  if (!confirm(`Hapus "${current.fm.title}" dari repo? Ini membuat commit penghapusan.`)) return;
  if (demo || current.isNew) {
    entries = entries.filter((e) => e !== current);
    current = null; dirty = false;
    renderList();
    if (entries[0]) select(entries[0]);
    setStatus(demo ? "Mode demo: entri dihapus lokal saja." : "Draft dibuang.", "ok");
    return;
  }
  try {
    await deleteFile(token, current.path, current.sha, `cms: delete ${collection}/${current.slug}`);
    entries = entries.filter((e) => e !== current);
    current = null; dirty = false;
    renderList();
    if (entries[0]) select(entries[0]);
    setStatus("Entri terhapus dan ter-commit.", "ok");
  } catch (err) {
    setStatus(`Hapus gagal: ${err instanceof Error ? err.message : err}`, "err");
  }
}

function createEntry() {
  const year = new Date().getFullYear();
  const fm: Frontmatter = collection === "projects"
    ? { title: "", year, featured: false, maintained: false, sort_order: 10, published_order: 10, tools: [], services: [], bg: "linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)", image: "", gallery: [], url: null, intro: "", story: [] }
    : { title: "", issuer: "", year, image: "", credential_url: null, sort_order: 10 };
  const entry: Entry = { slug: "baru", path: `${COLLECTIONS[collection].dir}/baru.md`, sha: "", fm, body: "", isNew: true };
  entries = [entry, ...entries];
  dirty = false;
  select(entry);
  dirty = true; updateSaveState();
  ($("#editor-form input[name=title]") as HTMLInputElement)?.focus();
}

async function boot() {
  $("#login-view").hidden = true;
  $("#app-view").hidden = false;
  if (demo) {
    $("#user-chip").textContent = "Mode demo";
  } else {
    try {
      const user = await getUser(token);
      $("#user-chip").textContent = `@${user.login}`;
    } catch {
      logout();
      return;
    }
  }
  try {
    await loadCollection("projects");
  } catch (err) {
    setStatus(`Gagal memuat konten: ${err instanceof Error ? err.message : err}`, "err");
  }
}

document.querySelectorAll<HTMLButtonElement>("[data-collection]").forEach((b) =>
  b.addEventListener("click", () => {
    if (dirty && !confirm("Ada perubahan belum disimpan. Pindah koleksi dan buang perubahan?")) return;
    dirty = false;
    void loadCollection(b.dataset.collection as CollectionName).catch((err) =>
      setStatus(`Gagal memuat: ${err instanceof Error ? err.message : err}`, "err"));
  }));
$("#login-btn").addEventListener("click", login);
$("#logout-btn").addEventListener("click", logout);
$("#save-btn").addEventListener("click", () => void save());
$("#delete-btn").addEventListener("click", () => void remove());
$("#new-btn").addEventListener("click", createEntry);
$("#back-btn").addEventListener("click", () => document.body.classList.remove("editing"));
window.addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });

if (demo || token) void boot();
