import { html, reducedMotion } from "./utils";

const themeMedia = matchMedia("(prefers-color-scheme: dark)");

export const isDarkTheme = (): boolean => html.dataset.theme === "dark";

export function initNav(onThemeChange?: () => void): void {
  // Forward Netlify Identity invite/recovery/confirmation hashes cleanly to /admin/
  if (
    location.hash &&
    /#(invite_token|recovery_token|confirmation_token|email_change_token)=/.test(location.hash) &&
    !location.pathname.startsWith("/admin")
  ) {
    location.replace(`/admin/${location.hash}`);
    return;
  }

  const bar = document.querySelector<HTMLElement>(".bar");
  const toggle = document.querySelector<HTMLButtonElement>(".bar__menu-btn");
  const menu = document.getElementById("menu");
  const drawerCloseBtn = menu?.querySelector<HTMLButtonElement>(".drawer__close");

  const setMenuOpen = (open: boolean) => {
    if (!toggle || !menu) return;
    const wasFocusedInside = menu.contains(document.activeElement);
    html.classList.toggle("menu-open", open);
    menu.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (open) {
      menu.removeAttribute("inert");
      bar?.classList.remove("is-away");
      requestAnimationFrame(() => drawerCloseBtn?.focus({ preventScroll: true }));
    } else {
      menu.setAttribute("inert", "");
      if (wasFocusedInside) toggle.focus({ preventScroll: true });
    }
  };

  toggle?.addEventListener("click", () => setMenuOpen(!menu?.classList.contains("is-open")));
  menu?.querySelectorAll("[data-drawer-close]").forEach((el) =>
    el.addEventListener("click", () => setMenuOpen(false))
  );
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu?.classList.contains("is-open")) setMenuOpen(false);
  });
  menu?.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      if (menu.classList.contains("is-open")) setMenuOpen(false);
    })
  );

  const themeBtn = document.querySelector<HTMLButtonElement>(".bar__theme");

  const syncThemeButton = (theme: string) => {
    if (!themeBtn) return;
    const dark = theme === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  };

  const applyTheme = (theme: "dark" | "light", persist = false) => {
    html.dataset.theme = theme;
    html.style.colorScheme = theme;
    if (persist) {
      try {
        localStorage.setItem("wf-theme", theme);
      } catch {
        // Ignore storage restrictions
      }
    }
    syncThemeButton(theme);
    window.dispatchEvent(new CustomEvent("wf-theme-change", { detail: { theme } }));
    if (onThemeChange) {
      try {
        onThemeChange();
      } catch {
        // Ignore downstream errors
      }
    }
  };

  syncThemeButton(html.dataset.theme || (themeMedia.matches ? "dark" : "light"));

  let themeFadeTimer = 0;
  let activeThemeVT: ViewTransition | null = null;

  const toggleThemeWithAnimation = (triggerEl: HTMLButtonElement) => {
    const next: "dark" | "light" = isDarkTheme() ? "light" : "dark";
    const goingDark = next === "dark";
    if (reducedMotion) {
      applyTheme(next, true);
      return;
    }

    if (typeof document.startViewTransition === "function") {
      const r = triggerEl?.getBoundingClientRect();
      const x = r ? r.left + r.width / 2 : innerWidth - 40;
      const y = r ? r.top + r.height / 2 : 34;
      const endRadius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

      html.dataset.themeDir = goingDark ? "to-dark" : "to-light";
      html.classList.add("is-theme-vt");
      const vt = document.startViewTransition(() => {
        applyTheme(next, true);
      });
      activeThemeVT = vt;
      vt.ready
        .then(() => {
          if (activeThemeVT !== vt) return;
          if (goingDark) {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
                transform: ["scale(1.015)", "scale(1)"],
                transformOrigin: [`${x}px ${y}px`, `${x}px ${y}px`],
              },
              {
                duration: 820,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                fill: "both",
                pseudoElement: "::view-transition-new(root)",
              }
            );
          } else {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                  `circle(0px at ${x}px ${y}px)`,
                ],
                transform: ["scale(1)", "scale(1.012)"],
                transformOrigin: [`${x}px ${y}px`, `${x}px ${y}px`],
              },
              {
                duration: 760,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                fill: "both",
                pseudoElement: "::view-transition-old(root)",
              }
            );
          }
        })
        .catch(() => {});
      vt.finished.finally(() => {
        if (activeThemeVT === vt) {
          activeThemeVT = null;
          html.classList.remove("is-theme-vt");
          delete html.dataset.themeDir;
        }
      });
      return;
    }

    clearTimeout(themeFadeTimer);
    html.classList.add("is-theme-fade");
    applyTheme(next, true);
    themeFadeTimer = window.setTimeout(() => html.classList.remove("is-theme-fade"), 580);
  };

  themeBtn?.addEventListener("click", () => toggleThemeWithAnimation(themeBtn));

  themeMedia.addEventListener?.("change", (e) => {
    try {
      const saved = localStorage.getItem("wf-theme");
      if (saved === "dark" || saved === "light") return;
    } catch {
      // Ignore storage errors
    }
    applyTheme(e.matches ? "dark" : "light", false);
  });

  let lastScrollY = scrollY;
  let barAnchorY = scrollY;
  addEventListener(
    "scroll",
    () => {
      if (!bar) return;
      const y = scrollY;
      const menuOpen = menu?.classList.contains("is-open");
      if (menuOpen || y < 120) {
        bar.classList.remove("is-away");
        barAnchorY = y;
      } else {
        const dirChangedDown = y > lastScrollY && barAnchorY > lastScrollY;
        const dirChangedUp = y < lastScrollY && barAnchorY < lastScrollY;
        if (dirChangedDown || dirChangedUp) barAnchorY = lastScrollY;
        if (y - barAnchorY >= 10) {
          bar.classList.add("is-away");
          barAnchorY = y;
        } else if (barAnchorY - y >= 10) {
          bar.classList.remove("is-away");
          barAnchorY = y;
        }
      }
      lastScrollY = y;
    },
    { passive: true }
  );

  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (!id || id === "#") return;
      const target = id === "#top" ? document.body : document.querySelector(id);
      if (target) {
        e.preventDefault();
        const dest = id === "#top" ? 0 : target.getBoundingClientRect().top + scrollY;
        if (window.__wfScrollTo && !reducedMotion) {
          window.__wfScrollTo(dest);
        } else {
          window.scrollTo({ top: dest, behavior: reducedMotion ? "auto" : "smooth" });
        }
      }
    });
  });
}
