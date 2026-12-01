@extends('admin.layout', ['title' => ($isEdit ? 'Edit: ' . $certificate->title : 'New Certificate') . ' – Wahid Firnas'])

@section('content')
<div class="adm-head">
  <div>
    <p class="mono" style="color:var(--ink2);margin:0 0 8px"><a href="{{ route('admin.certificates.index') }}">← Back to certificates</a></p>
    <h1 class="adm-title">{{ $isEdit ? 'Edit Certificate.' : 'New Certificate.' }}</h1>
  </div>
  <a class="adm-link" href="/about#certificates" target="_blank" rel="noopener">Preview showcase ↗</a>
</div>

<form class="adm-card" style="padding:28px" method="post" enctype="multipart/form-data"
      action="{{ $isEdit ? route('admin.certificates.update', $certificate) : route('admin.certificates.store') }}">
  @csrf
  @if($isEdit) @method('PUT') @endif

  <div class="fld-grid">
    <div class="fld">
      <label for="title">Certificate Title *</label>
      <input id="title" type="text" name="title" value="{{ old('title', $certificate->title) }}" placeholder="e.g. Google UX Design" required>
    </div>
    <div class="fld">
      <label for="issuer">Issuer / Organization *</label>
      <input id="issuer" type="text" name="issuer" value="{{ old('issuer', $certificate->issuer) }}" placeholder="e.g. Coursera · Google" required>
    </div>
  </div>

  <div class="fld-grid">
    <div class="fld">
      <label for="year">Year Issued *</label>
      <input id="year" type="number" name="year" value="{{ old('year', $certificate->year) }}" min="2000" max="2099" required>
    </div>
    <div class="fld">
      <label for="sort_order">Sort Order (lower appears first within same year)</label>
      <input id="sort_order" type="number" name="sort_order" value="{{ old('sort_order', $certificate->sort_order ?? 0) }}">
    </div>
  </div>

  <div class="fld">
    <label for="credential_url">Credential Verification URL (optional)</label>
    <input id="credential_url" type="url" name="credential_url" value="{{ old('credential_url', $certificate->credential_url) }}" placeholder="https://coursera.org/verify/...">
  </div>

  <div class="fld-grid">
    <div class="fld">
      <label for="image_file">Upload Certificate Image (JPG, PNG, WebP, AVIF · max 5MB)</label>
      <input id="image_file" type="file" name="image_file" accept=".jpg,.jpeg,.png,.webp,.avif">
      @if($certificate->image)
        <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
          <img class="adm-thumb" src="{{ $certificate->image }}" alt="">
          <span class="mono" style="color:var(--ink2);word-break:break-all">{{ $certificate->image }}</span>
        </div>
      @endif
    </div>
    <div class="fld">
      <label for="image_url">Or Image Path / URL</label>
      <input id="image_url" type="text" name="image_url" value="{{ old('image_url', $certificate->image) }}" placeholder="/assets/dummy/certs/ux-design.svg">
    </div>
  </div>

  <div style="display:flex;gap:12px;margin-top:26px">
    <button class="adm-btn" type="submit">{{ $isEdit ? 'Save Changes' : 'Create Certificate' }} →</button>
    <a class="adm-btn adm-btn--dark" href="{{ route('admin.certificates.index') }}">Cancel</a>
  </div>
</form>
@endsection
