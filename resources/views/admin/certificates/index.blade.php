@extends('admin.layout', ['title' => 'Manage Certificates – Wahid Firnas'])

@section('content')
<div class="adm-head">
  <div>
    <p class="mono" style="color:var(--ink2);margin:0 0 8px">// {{ $certificates->count() }} CERTIFICATES IN DATABASE</p>
    <h1 class="adm-title">Certificates.</h1>
  </div>
  <a class="adm-btn" href="{{ route('admin.certificates.create') }}">+ Add Certificate</a>
</div>

<div class="adm-card">
  <table class="adm-table">
    <thead>
      <tr>
        <th>Preview</th>
        <th>Certificate &amp; Issuer</th>
        <th>Year</th>
        <th>Credential URL</th>
        <th style="text-align:right">Actions</th>
      </tr>
    </thead>
    <tbody>
      @forelse($certificates as $c)
      <tr>
        <td><img class="adm-thumb" src="{{ $c->image }}" alt="{{ $c->title }}"></td>
        <td>
          <strong>{{ $c->title }}</strong>
          <div class="mono" style="color:var(--ink2)">{{ $c->issuer }}</div>
        </td>
        <td class="mono">{{ $c->year }}</td>
        <td class="mono" style="color:var(--ink2)">
          @if($c->credential_url)
            <a href="{{ $c->credential_url }}" target="_blank" rel="noopener" style="text-decoration:underline">Verify ↗</a>
          @else
            —
          @endif
        </td>
        <td style="text-align:right;white-space:nowrap">
          <a class="adm-link" href="{{ route('admin.certificates.edit', $c) }}" style="margin-right:6px">Edit</a>
          <form method="post" action="{{ route('admin.certificates.destroy', $c) }}" style="display:inline"
                data-confirm-title="Delete {{ $c->title }}?"
                data-confirm="This will permanently remove &quot;{{ $c->title }}&quot; from your About page showcase."
                data-confirm-cta="Yes, delete">
            @csrf
            @method('DELETE')
            <button class="adm-btn adm-btn--danger" type="submit">Delete</button>
          </form>
        </td>
      </tr>
      @empty
      <tr>
        <td colspan="5" style="text-align:center;padding:40px" class="mono">No certificates yet. Click "+ Add Certificate" to upload your first credential.</td>
      </tr>
      @endforelse
    </tbody>
  </table>
</div>
@endsection
