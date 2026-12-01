<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{ $title ?? 'Admin – Wahid Firnas' }}</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta name="theme-color" content="#3a1fff">
  <style>
    @font-face{font-family:"Bricolage Grotesque";font-style:normal;font-weight:200 800;font-display:swap;src:url(/assets/bricolage.woff2) format("woff2")}
    @font-face{font-family:"JetBrains Mono";font-style:normal;font-weight:400 700;font-display:swap;src:url(/assets/jbmono.woff2) format("woff2")}
    :root{
      --paper:#f3f0e7; --paper2:#e8e3d6; --ink:#121212; --ink2:#55524b;
      --line:rgba(18,18,18,.12); --brand:#3a1fff; --moss:#2b2b2a; --hot:#ff5b2e;
      --display:"Bricolage Grotesque",system-ui,sans-serif;
      --mono:"JetBrains Mono",ui-monospace,monospace;
      --ease:cubic-bezier(.16,1,.3,1);
    }
    *{box-sizing:border-box}
    body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--display);line-height:1.5}
    a{color:inherit;text-decoration:none}
    .mono{font-family:var(--mono);font-size:12px}
    .adm-bar{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px clamp(16px,3vw,40px);background:#fff;border-bottom:1px solid var(--line)}
    .adm-brand{display:inline-flex;align-items:center;gap:10px;font-weight:800;font-size:18px;letter-spacing:-.04em}
    .adm-brand img{display:block;width:32px;height:32px;flex:none}
    .adm-brand span{color:var(--brand)}
    .adm-nav{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
    .adm-link{padding:7px 14px;border-radius:99px;border:1px solid var(--line);font-family:var(--mono);font-size:12px;transition:.2s}
    .adm-link:hover{border-color:var(--ink);background:var(--paper)}
    .adm-link.is-active{background:var(--brand);color:#fff;border-color:var(--brand)}
    .adm-btn{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:99px;border:0;background:var(--brand);color:#fff;font-family:var(--display);font-weight:600;font-size:14px;cursor:pointer;transition:.2s}
    .adm-btn:hover{background:#2a12d6}
    .adm-btn--dark{background:var(--ink)}
    .adm-btn--dark:hover{background:var(--moss)}
    .adm-btn--hot{background:var(--hot);color:#121212}
    .adm-btn--hot:hover{background:#e84a1f;color:#fff}
    .adm-btn--ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}
    .adm-btn--ghost:hover{background:var(--paper);border-color:var(--ink)}
    .adm-btn--danger{background:transparent;color:#b91c1c;border:1px solid rgba(185,28,28,.35);padding:7px 13px;font-size:12px;font-family:var(--mono)}
    .adm-btn--danger:hover{background:#fee2e2}
    .adm-wrap{max-width:1180px;margin:0 auto;padding:36px clamp(16px,3vw,40px) 80px}
    .adm-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px;margin-bottom:28px}
    .adm-title{margin:0;font-size:clamp(32px,4.5vw,56px);font-weight:800;letter-spacing:-.045em;line-height:.95}
    .adm-err{margin-bottom:20px;padding:12px 16px;border-radius:12px;background:#ff5b2e18;border:1px solid var(--hot);color:#b3330d;font-family:var(--mono);font-size:12px}
    .adm-card{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden}
    .adm-table{width:100%;border-collapse:collapse}
    .adm-table th,.adm-table td{padding:14px 16px;text-align:left;border-bottom:1px solid var(--line);vertical-align:middle}
    .adm-table th{font-family:var(--mono);font-size:11px;text-transform:uppercase;color:var(--ink2);background:var(--paper2)}
    .adm-thumb{width:96px;height:48px;border-radius:8px;object-fit:cover;background:var(--paper2);border:1px solid var(--line);display:block}
    .badge{display:inline-block;padding:3px 9px;border-radius:99px;font-family:var(--mono);font-size:11px;border:1px solid var(--line)}
    .badge--blue{background:#3a1fff14;color:var(--brand);border-color:#3a1fff33}
    .badge--orange{background:#515d1c16;color:var(--moss);border-color:#515d1c38}
    .fld-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}
    .fld{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}
    .fld label{font-family:var(--mono);font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--ink2)}
    .fld input[type=text],.fld input[type=url],.fld input[type=number],.fld input[type=email],.fld input[type=password],.fld textarea,.fld select{
      width:100%;padding:11px 13px;border-radius:10px;border:1px solid rgba(18,18,18,.22);background:var(--paper);font:inherit;font-size:15px;color:var(--ink);outline:none
    }
    .fld input:focus,.fld textarea:focus{border-color:var(--brand);background:#fff}
    .fld input[type=file]{padding:9px;border-radius:10px;border:1px dashed rgba(18,18,18,.3);background:var(--paper);font-family:var(--mono);font-size:12px}
    .check-row{display:flex;gap:24px;flex-wrap:wrap;padding:12px 0}
    .check-row label{display:inline-flex;align-items:center;gap:8px;font-weight:600;cursor:pointer}

    /* Floating toast notifications */
    .adm-toasts{position:fixed;right:24px;bottom:24px;z-index:90;display:flex;flex-direction:column;gap:10px;max-width:min(380px,calc(100vw - 32px));pointer-events:none}
    .adm-toast{position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;padding:14px 16px 16px;border-radius:16px;background:var(--ink);color:var(--paper);box-shadow:0 20px 50px rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.1);pointer-events:auto;overflow:hidden;animation:toast-in .45s var(--ease);transition:opacity .28s,transform .35s var(--ease)}
    .adm-toast.is-leaving{opacity:0;transform:translateY(12px) scale(.96)}
    @keyframes toast-in{0%{opacity:0;transform:translateY(16px) scale(.95)}}
    .adm-toast__dot{width:10px;height:10px;border-radius:50%;background:var(--brand);box-shadow:0 0 0 4px #3a1fff38}
    .adm-toast--err .adm-toast__dot{background:var(--hot);box-shadow:0 0 0 4px #ff5b2e38}
    .adm-toast__body{min-width:0}
    .adm-toast__label{margin:0;font-family:var(--mono);font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:#a39f95}
    .adm-toast__msg{margin:2px 0 0;font-size:14px;font-weight:600;line-height:1.35;color:#fff}
    .adm-toast__close{display:grid;place-items:center;width:28px;height:28px;border:0;border-radius:99px;background:rgba(255,255,255,.08);color:var(--paper);font-size:16px;line-height:1;cursor:pointer;transition:.2s}
    .adm-toast__close:hover{background:rgba(255,255,255,.18)}
    .adm-toast__bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:var(--brand);transform-origin:left center;animation:toast-bar 4.5s linear forwards}
    .adm-toast--err .adm-toast__bar{background:var(--hot)}
    .adm-toast:hover .adm-toast__bar{animation-play-state:paused}
    @keyframes toast-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}

    /* Custom confirmation modal */
    .adm-modal{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:20px;opacity:0;visibility:hidden;transition:opacity .25s ease,visibility .25s ease}
    .adm-modal.is-open{opacity:1;visibility:visible}
    .adm-modal__backdrop{position:absolute;inset:0;background:rgba(18,18,18,.48);backdrop-filter:blur(6px)}
    .adm-modal__panel{position:relative;z-index:1;width:min(440px,100%);padding:28px;border-radius:22px;background:#fff;border:1px solid var(--line);box-shadow:0 32px 90px rgba(0,0,0,.3);transform:scale(.95) translateY(10px);transition:transform .35s var(--ease)}
    .adm-modal.is-open .adm-modal__panel{transform:none}
    .adm-modal__eyebrow{margin:0 0 8px;font-family:var(--mono);font-size:11px;color:var(--hot);letter-spacing:.05em}
    .adm-modal__title{margin:0 0 10px;font-size:28px;font-weight:800;letter-spacing:-.04em;line-height:1.05}
    .adm-modal__text{margin:0 0 24px;color:var(--ink2);font-size:15px;line-height:1.45}
    .adm-modal__actions{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap}

    @media (max-width:760px){
      .fld-grid{grid-template-columns:1fr}
      .adm-table th:nth-child(4),.adm-table td:nth-child(4){display:none}
      .adm-toasts{right:16px;left:16px;bottom:16px;max-width:none}
    }
  </style>
</head>
<body>
@auth
<header class="adm-bar">
  <a class="adm-brand" href="{{ route('admin.projects.index') }}"><img src="/assets/logo/logo-wahid.svg" alt="" width="32" height="32" decoding="async"><span>wahid <span>firnas</span> <span class="mono" style="color:var(--ink2);font-weight:400">/ admin</span></span></a>
  <nav class="adm-nav">
    <a class="adm-link {{ request()->routeIs('admin.projects.*') ? 'is-active' : '' }}" href="{{ route('admin.projects.index') }}">Projects</a>
    <a class="adm-link {{ request()->routeIs('admin.certificates.*') ? 'is-active' : '' }}" href="{{ route('admin.certificates.index') }}">Certificates</a>
    <a class="adm-link" href="/about#certificates" target="_blank" rel="noopener">View public site ↗</a>
    <form method="post" action="{{ route('admin.logout') }}" style="margin:0">
      @csrf
      <button class="adm-link" type="submit" style="background:none;cursor:pointer">Sign out</button>
    </form>
  </nav>
</header>
@endauth

<main class="adm-wrap">
  @if($errors->any())
    <div class="adm-err">
      @foreach($errors->all() as $err)
        <div>• {{ $err }}</div>
      @endforeach
    </div>
  @endif
  @yield('content')
</main>

<div class="adm-toasts" id="adm-toasts" aria-live="polite" aria-atomic="true">
  @if(session('status'))
  <div class="adm-toast" role="status" data-auto-dismiss="4500">
    <span class="adm-toast__dot" aria-hidden="true"></span>
    <div class="adm-toast__body">
      <p class="adm-toast__label">Updated</p>
      <p class="adm-toast__msg">{{ session('status') }}</p>
    </div>
    <button class="adm-toast__close" type="button" aria-label="Dismiss notification">&times;</button>
    <span class="adm-toast__bar" aria-hidden="true"></span>
  </div>
  @endif
  @if($errors->any())
  <div class="adm-toast adm-toast--err" role="alert" data-auto-dismiss="5500">
    <span class="adm-toast__dot" aria-hidden="true"></span>
    <div class="adm-toast__body">
      <p class="adm-toast__label">Check input</p>
      <p class="adm-toast__msg">{{ $errors->first() }}</p>
    </div>
    <button class="adm-toast__close" type="button" aria-label="Dismiss notification">&times;</button>
    <span class="adm-toast__bar" aria-hidden="true"></span>
  </div>
  @endif
</div>

<div class="adm-modal" id="adm-confirm-modal" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="adm-modal-title">
  <div class="adm-modal__backdrop" data-modal-close></div>
  <div class="adm-modal__panel">
    <p class="adm-modal__eyebrow">// CONFIRM DELETE</p>
    <h2 class="adm-modal__title" id="adm-modal-title">Delete item?</h2>
    <p class="adm-modal__text" id="adm-modal-text">This action cannot be undone.</p>
    <div class="adm-modal__actions">
      <button class="adm-btn adm-btn--ghost" type="button" data-modal-close>Cancel</button>
      <button class="adm-btn adm-btn--hot" type="button" id="adm-modal-confirm">Yes, delete</button>
    </div>
  </div>
</div>

<script>
  (function () {
    // 1. Toast auto-dismiss & manual close
    document.querySelectorAll('.adm-toast').forEach(function (toast) {
      var dur = parseInt(toast.dataset.autoDismiss || '4500', 10);
      var timer = null;
      var dismiss = function () {
        if (toast.classList.contains('is-leaving')) return;
        toast.classList.add('is-leaving');
        setTimeout(function () { toast.remove(); }, 320);
      };
      var schedule = function (ms) {
        clearTimeout(timer);
        timer = setTimeout(dismiss, ms);
      };
      toast.querySelector('.adm-toast__close')?.addEventListener('click', dismiss);
      toast.addEventListener('mouseenter', function () { clearTimeout(timer); });
      toast.addEventListener('mouseleave', function () { schedule(2000); });
      schedule(dur);
    });

    // 2. Custom confirmation modal for form[data-confirm]
    var modal = document.getElementById('adm-confirm-modal');
    if (!modal) return;
    var titleEl = document.getElementById('adm-modal-title');
    var textEl = document.getElementById('adm-modal-text');
    var confirmBtn = document.getElementById('adm-modal-confirm');
    var pendingForm = null;

    var closeModal = function () {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      pendingForm = null;
    };

    document.addEventListener('submit', function (e) {
      var form = e.target.closest('form[data-confirm]');
      if (!form) return;
      e.preventDefault();
      pendingForm = form;
      titleEl.textContent = form.dataset.confirmTitle || 'Confirm action';
      textEl.textContent = form.dataset.confirm || 'Are you sure you want to continue?';
      confirmBtn.textContent = form.dataset.confirmCta || 'Confirm';
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      confirmBtn.focus();
    });

    confirmBtn.addEventListener('click', function () {
      if (!pendingForm) return;
      var form = pendingForm;
      pendingForm = null;
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      HTMLFormElement.prototype.submit.call(form);
    });

    modal.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) {
        closeModal();
      }
    });
  })();
</script>
</body>
</html>
