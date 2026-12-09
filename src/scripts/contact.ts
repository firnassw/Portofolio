function initContactClock(): void {
  const clockEl = document.querySelector<HTMLElement>("[data-tz-clock]");
  const labelEl = document.querySelector<HTMLElement>("[data-tz-label]");
  const statusEl = document.querySelector<HTMLElement>("[data-tz-status]");
  const offsetEl = document.querySelector<HTMLElement>("[data-tz-offset]");
  const modeButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-tz-mode]")];
  if (!clockEl || !statusEl || !offsetEl || !modeButtons.length) return;

  let mode: "local" | "visitor" = "local";

  const wibTimeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const wibHourFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    hour: "numeric",
    hour12: false,
  });

  const visitorTimeFmt = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const renderClock = () => {
    const now = new Date();
    const wibHour = Number(wibHourFmt.format(now)) % 24;

    if (mode === "local") {
      clockEl.textContent = wibTimeFmt.format(now);
      if (labelEl) labelEl.textContent = "Time in Yogyakarta · WIB";
    } else {
      clockEl.textContent = visitorTimeFmt.format(now);
      const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local";
      if (labelEl) labelEl.textContent = `Your time · ${localTz.replace(/_/g, " ")}`;
    }

    if (wibHour >= 8 && wibHour < 18) {
      statusEl.textContent = "Online in Yogyakarta — usually replies within a few hours.";
    } else if (wibHour >= 18 && wibHour < 23) {
      statusEl.textContent = "Evening in Yogyakarta — wrapping up, replying tonight or tomorrow.";
    } else {
      statusEl.textContent = "Late night in Yogyakarta — your message will be read first thing tomorrow.";
    }

    // Offset relative to Asia/Jakarta (UTC+7 = 420 minutes ahead of UTC)
    const visitorEastMin = -now.getTimezoneOffset();
    const diffMin = 420 - visitorEastMin;
    if (diffMin === 0) {
      offsetEl.textContent = "Asia/Jakarta · Same timezone as you (UTC+7)";
    } else {
      const absH = Math.round((Math.abs(diffMin) / 60) * 10) / 10;
      const unit = absH === 1 ? "hour" : "hours";
      const dir = diffMin > 0 ? "ahead of" : "behind";
      offsetEl.textContent = `Asia/Jakarta (UTC+7) · Yogyakarta is ${absH} ${unit} ${dir} you`;
    }
  };

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.dataset.tzMode === "visitor" ? "visitor" : "local";
      if (mode === nextMode) return;
      mode = nextMode;
      modeButtons.forEach((b) => {
        const active = b.dataset.tzMode === mode;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderClock();
    });
  });

  renderClock();
  window.setInterval(() => {
    if (!document.hidden) renderClock();
  }, 15000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) renderClock();
  });
}

function initCopyEmail(): void {
  const copyBtn = document.querySelector<HTMLButtonElement>("[data-copy-email]");
  const liveEl = document.querySelector<HTMLElement>("[data-copy-status]");
  if (!copyBtn) return;

  let resetTimer = 0;

  copyBtn.addEventListener("click", async () => {
    const email = copyBtn.dataset.copyEmail || "firnaswahid@gmail.com";
    let ok = false;

    try {
      await navigator.clipboard.writeText(email);
      ok = true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = email;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.append(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch {
        ok = false;
      }
    }

    if (ok) {
      copyBtn.classList.add("is-copied");
      copyBtn.textContent = "Copied ✓";
      if (liveEl) liveEl.textContent = `${email} copied to clipboard.`;
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        copyBtn.classList.remove("is-copied");
        copyBtn.textContent = "Copy";
      }, 2200);
    }
  });
}

export function initContactForm(): void {
  initContactClock();
  initCopyEmail();

  const form = document.getElementById("contact-form") as HTMLFormElement | null;
  if (!form) return;

  const statusEl = form.querySelector<HTMLElement>(".form__status");
  const planParam = new URLSearchParams(location.search).get("plan");
  if (planParam) {
    const target = [...form.querySelectorAll<HTMLInputElement>('input[name="type"]')].find(
      (r) => r.value.toLowerCase() === planParam.toLowerCase()
    );
    if (target) target.checked = true;
  }

  const nameInp = form.querySelector<HTMLInputElement>('input[name="name"]');
  const emailInp = form.querySelector<HTMLInputElement>('input[name="email"]');
  [nameInp, emailInp].forEach((inp) => {
    inp?.addEventListener("input", () => inp.classList.remove("is-invalid"));
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const hp = form.querySelector<HTMLInputElement>('input[name="website"]');
    if (hp && hp.value.trim() !== "") return;

    const nameVal = nameInp?.value.trim() || "";
    const emailVal = emailInp?.value.trim() || "";
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);

    let firstInvalid: HTMLInputElement | null = null;
    if (!nameVal) {
      nameInp?.classList.add("is-invalid");
      firstInvalid = nameInp ?? null;
    }
    if (!emailOk) {
      emailInp?.classList.add("is-invalid");
      if (!firstInvalid) firstInvalid = emailInp ?? null;
    }

    if (firstInvalid) {
      if (statusEl) {
        statusEl.className = "form__status mono is-error";
        statusEl.textContent = !nameVal
          ? "Please enter your name."
          : "Please enter a valid email address.";
      }
      firstInvalid.focus();
      return;
    }

    const fd = new FormData(form);
    const company = String(fd.get("company") || "–").trim() || "–";
    const type = String(fd.get("type") || "Website").trim();
    const when = String(fd.get("when") || "Flexible").trim() || "Flexible";
    const msg = String(fd.get("message") || "").trim();

    let sentServer = false;
    const isLocalStatic =
      location.hostname === "127.0.0.1" ||
      location.hostname === "localhost" ||
      location.protocol === "file:";
    const action = form.getAttribute("action") || "";
    if (!isLocalStatic && action && action !== "#") {
      try {
        const res = await fetch(action, { method: "POST", body: fd });
        sentServer = res.ok;
      } catch {
        sentServer = false;
      }
    }

    const subject = encodeURIComponent(`Project inquiry (${type}) – ${nameVal}`);
    const bodyText = encodeURIComponent(
      `Name: ${nameVal}\nCompany: ${company}\nProject: ${type}\nTimeline: ${when}\nEmail: ${emailVal}\n\nMessage:\n${msg || "–"}`
    );
    const mailHref = `mailto:firnaswahid@gmail.com?subject=${subject}&body=${bodyText}`;

    if (statusEl) {
      statusEl.className = "form__status mono is-ok";
      if (sentServer) {
        statusEl.textContent = `Thanks ${nameVal}! Your inquiry has been sent. I'll reply within 24 hours.`;
      } else {
        const link = document.createElement("a");
        link.href = mailHref;
        link.textContent = "Open email draft →";
        statusEl.replaceChildren(
          document.createTextNode(
            `Thanks ${nameVal}! Draft ready (${type}). `
          ),
          link
        );
      }
    }
  });
}
