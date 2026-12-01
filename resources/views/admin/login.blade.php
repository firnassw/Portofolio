@extends('admin.layout', ['title' => 'Admin Login – Wahid Firnas'])

@section('content')
<div style="max-width:440px;margin:8vh auto 0">
  <img src="/assets/logo/logo-wahid.svg" alt="Wahid Firnas" width="48" height="48" style="display:block;margin-bottom:18px">
  <p class="mono" style="color:var(--ink2);margin:0 0 10px">// PORTFOLIO BACKEND</p>
  <h1 class="adm-title" style="margin-bottom:24px">Sign in.</h1>
  <div class="adm-card" style="padding:28px">
    <form method="post" action="{{ route('admin.login.submit') }}">
      @csrf
      <div class="fld">
        <label for="email">Email</label>
        <input id="email" type="email" name="email" value="{{ old('email') }}" autocomplete="email" required autofocus>
      </div>
      <div class="fld">
        <label for="password">Password</label>
        <input id="password" type="password" name="password" autocomplete="current-password" required>
      </div>
      <div class="check-row" style="padding-top:4px">
        <label><input type="checkbox" name="remember" value="1"> Keep me signed in</label>
      </div>
      <button class="adm-btn" type="submit" style="width:100%;justify-content:center;margin-top:8px">Enter Admin Panel →</button>
    </form>
  </div>
  <p class="mono" style="margin-top:16px"><a href="/">← Back to portfolio</a></p>
</div>
@endsection
