import { clamp, reducedMotion } from "./utils";

interface ProjectData {
  slug: string;
  title: string;
  featured: boolean;
  maintained: boolean;
  year: number;
  tools: string[];
  services: string[];
  bg: string;
  image: string;
  hero: string;
  gallery: string[];
  url: string | null;
  intro: string;
  story: { title: string; text: string }[];
}

export function initProjectDetail(): void {
  const dataEl = document.getElementById("projects-data");
  const headEl = document.querySelector<HTMLElement>(".case-head");
  if (!dataEl || !headEl) return;

  let projects: ProjectData[] = [];
  try {
    projects = JSON.parse(dataEl.textContent || "[]");
  } catch {
    return;
  }
  if (!projects.length) return;

  const esc = (str: unknown) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const slug = new URLSearchParams(location.search).get("p") || headEl.dataset.slug || "";
  let idx = projects.findIndex((item) => item.slug === slug);
  if (idx < 0) idx = 0;

  const p = projects[idx];
  const heroSrc = p.hero || p.image;
  const pageTitle = `${p.title} – Wahid Firnas`;
  document.title = pageTitle;
  const descText = p.intro
    ? String(p.intro).replace(/\s+/g, " ").trim().slice(0, 155)
    : `${p.title} — project case study by Wahid Firnas.`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", descText);

  const indexEl = headEl.querySelector<HTMLElement>(".case-head__index");
  if (indexEl) {
    indexEl.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(projects.length).padStart(2, "0")}`;
  }

  const titleEl = headEl.querySelector<HTMLElement>(".case-head__title");
  if (titleEl) {
    titleEl.setAttribute("aria-label", p.title);
    titleEl.innerHTML = p.title
      .split(" ")
      .map(
        (word) =>
          `<span class="case-head__word" aria-hidden="true">${[...word]
            .map(
              (ch) =>
                `<span class="case-head__ch${/[-–]/.test(ch) ? " case-head__ch--dash" : ""}"><span>${esc(ch)}</span></span>`
            )
            .join("")}</span>`
      )
      .join(" ");
  }

  const metaEl = headEl.querySelector<HTMLElement>(".case-head__meta");
  if (metaEl) {
    const metaRows: [string, string][] = [["Year", String(p.year)]];
    if (p.services?.length) metaRows.push(["Services", p.services.join(", ")]);
    if (p.tools?.length) metaRows.push(["Tools", p.tools.join(", ")]);
    metaEl.innerHTML =
      metaRows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("") +
      (p.url
        ? `<div><dt>Live</dt><dd><a href="${esc(p.url)}" target="_blank" rel="noopener">Visit website ↗</a></dd></div>`
        : "");
  }

  if (!reducedMotion && titleEl) {
    const letters = [...titleEl.querySelectorAll<HTMLElement>(".case-head__ch > span")];
    const metaBlocks = [
      ...headEl.querySelectorAll<HTMLElement>(".case-head__top, .case-head__meta > div"),
    ];
    letters.forEach((el) => {
      el.style.transform = "translateY(140%)";
    });
    metaBlocks.forEach((el) => {
      el.style.opacity = "0";
      el.style.transform = "translateY(24px)";
      el.style.transition = "opacity .8s var(--ease), transform .8s var(--ease)";
    });
    requestAnimationFrame(() => {
      letters.forEach((el, i) => {
        el.style.transitionDelay = `${i * 0.028}s`;
        el.style.transform = "translateY(0)";
      });
      metaBlocks.forEach((el, i) => {
        el.style.transitionDelay = `${0.35 + i * 0.07}s`;
        el.style.opacity = "1";
        el.style.transform = "none";
      });
    });
  }

  const shotImg = document.querySelector<HTMLImageElement>(".shot__img");
  if (shotImg) {
    shotImg.src = heroSrc;
    shotImg.alt = `Screenshot of ${p.title}`;
  }

  const introEl = document.querySelector<HTMLElement>(".case-intro__text");
  let wordSpans: HTMLElement[] = [];
  if (introEl) {
    const introText = p.intro || `${p.title} — designed and built by Wahid Firnas.`;
    introEl.innerHTML = introText
      .split(" ")
      .map((w) => `<span>${esc(w)}</span>`)
      .join(" ");
    wordSpans = [...introEl.querySelectorAll<HTMLElement>("span")];
    if (!reducedMotion) {
      wordSpans.forEach((s) => {
        s.style.opacity = "0.14";
      });
    }
  }

  const storySec = document.querySelector<HTMLElement>(".case-story");
  const storyStepsEl = document.querySelector<HTMLElement>(".case-story__steps");
  if (storySec && storyStepsEl && p.story?.length) {
    storySec.hidden = false;
    storyStepsEl.innerHTML = p.story
      .map(
        (step, i) =>
          `<li class="case-story__step"><span class="case-story__num mono">${String(i + 1).padStart(2, "0")}</span><h2 class="case-story__title">${esc(step.title)}</h2><p class="case-story__text">${esc(step.text)}</p></li>`
      )
      .join("");
  }

  const viewsSec = document.querySelector<HTMLElement>(".views");
  const viewsPin = viewsSec?.querySelector<HTMLElement>(".views__pin");
  const viewsTrack = viewsSec?.querySelector<HTMLElement>(".views__track");
  const countTotalEl = viewsSec?.querySelector<HTMLElement>(".views__count span");
  const countCurEl = viewsSec?.querySelector<HTMLElement>(".views__count b");
  let gallerySlides: HTMLElement[] = [];
  let maxX = 0;

  const updateViewsLayout = () => {
    if (!viewsSec || !viewsPin || !viewsTrack || viewsSec.hidden || reducedMotion) return;
    const padLeft = parseFloat(getComputedStyle(viewsTrack).paddingLeft || "0");
    maxX = Math.max(0, viewsTrack.scrollWidth - window.innerWidth + padLeft);
    viewsSec.style.height = `${Math.round(viewsPin.offsetHeight + maxX)}px`;
  };

  if (viewsSec && viewsPin && viewsTrack && !p.maintained && p.gallery?.length) {
    const slides = p.gallery.filter((src) => src !== heroSrc);
    if (slides.length) {
      viewsSec.hidden = false;
      viewsTrack.innerHTML = slides
        .map(
          (src, i) =>
            `<figure class="view"><img src="${esc(src)}" alt="View ${i + 1} of ${esc(p.title)}" decoding="async"></figure>`
        )
        .join("");
      gallerySlides = [...viewsTrack.querySelectorAll<HTMLElement>(".view")];
      if (countTotalEl) countTotalEl.textContent = String(slides.length).padStart(2, "0");

      if (!reducedMotion) {
        updateViewsLayout();
        const imgs = [...viewsTrack.querySelectorAll<HTMLImageElement>("img")];
        Promise.all(
          imgs.map((imgEl) => (imgEl.decode ? imgEl.decode().catch(() => {}) : Promise.resolve()))
        ).then(updateViewsLayout);
        addEventListener("resize", updateViewsLayout);
      } else {
        viewsTrack.style.overflowX = "auto";
        viewsTrack.style.maxWidth = "100%";
      }
    }
  }

  const visitSec = document.querySelector<HTMLElement>(".visit");
  const visitLink = visitSec?.querySelector<HTMLAnchorElement>(".visit__link");
  const visitHost = visitSec?.querySelector<HTMLElement>(".visit__host");
  if (visitSec && visitLink && p.url) {
    visitSec.hidden = false;
    visitLink.href = p.url;
    if (visitHost) {
      try {
        visitHost.textContent = new URL(p.url).host.replace(/^www\./, "");
      } catch {
        visitHost.textContent = p.url;
      }
    }
  }

  const nextIdx = (idx + 1) % projects.length;
  const nextP = projects[nextIdx];
  const nextLink = document.querySelector<HTMLAnchorElement>(".next__link");
  if (nextLink && nextP) {
    nextLink.href = `/project/${nextP.slug}`;
    const nextIdxEl = nextLink.querySelector<HTMLElement>(".next__index");
    const nextNameEl = nextLink.querySelector<HTMLElement>(".next__name");
    const nextShotImg = nextLink.querySelector<HTMLImageElement>(".next__shot img");
    if (nextIdxEl) {
      nextIdxEl.textContent = `${String(nextIdx + 1).padStart(2, "0")} / ${String(projects.length).padStart(2, "0")}`;
    }
    if (nextNameEl) nextNameEl.textContent = nextP.title;
    if (nextShotImg) {
      nextShotImg.src = nextP.image;
      nextShotImg.alt = nextP.title;
    }
  }

  let scrollScheduled = false;
  const onProjectScroll = () => {
    scrollScheduled = false;
    const vh = window.innerHeight || 900;

    if (introEl && wordSpans.length && !reducedMotion) {
      const r = introEl.getBoundingClientRect();
      const progress = clamp((vh * 0.85 - r.top) / Math.max(1, vh * 0.35 + r.height), 0, 1);
      const n = wordSpans.length;
      for (let i = 0; i < n; i++) {
        const wProg = clamp(progress * n - i * 0.72, 0, 1);
        wordSpans[i].style.opacity = (0.14 + 0.86 * wProg).toFixed(3);
      }
    }

    if (viewsSec && !viewsSec.hidden && viewsTrack && !reducedMotion) {
      if (!maxX) updateViewsLayout();
      const rect = viewsSec.getBoundingClientRect();
      const progress = maxX > 0 ? clamp(-rect.top / maxX, 0, 1) : 0;
      viewsTrack.style.transform = `translate3d(${(-progress * maxX).toFixed(1)}px, 0, 0)`;
      if (countCurEl) {
        countCurEl.textContent = String(
          Math.min(gallerySlides.length, Math.floor(progress * gallerySlides.length) + 1)
        ).padStart(2, "0");
      }
      const vw = window.innerWidth || 1440;
      for (const slide of gallerySlides) {
        const sr = slide.getBoundingClientRect();
        const centerDist = clamp((sr.left + sr.width * 0.5 - vw * 0.5) / (vw * 0.65), 0, 1);
        slide.style.transform = `rotate(${(centerDist * 3).toFixed(2)}deg) scale(${(1 - centerDist * 0.08).toFixed(4)})`;
      }
    }
  };

  onProjectScroll();
  window.addEventListener(
    "scroll",
    () => {
      if (scrollScheduled) return;
      scrollScheduled = true;
      requestAnimationFrame(onProjectScroll);
    },
    { passive: true }
  );
}
