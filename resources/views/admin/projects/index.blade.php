@extends('admin.layout', ['title' => 'Manage Projects – Wahid Firnas'])

@section('content')
<div class="adm-head">
  <div>
    <p class="mono" style="color:var(--ink2);margin:0 0 8px">// {{ $projects->count() }} PROJECTS IN DATABASE</p>
    <h1 class="adm-title">Projects.</h1>
  </div>
  <a class="adm-btn" href="{{ route('admin.projects.create') }}">+ Add Project</a>
</div>

<div class="adm-card">
  <table class="adm-table">
    <thead>
      <tr>
        <th>Preview</th>
        <th>Title &amp; Slug</th>
        <th>Year</th>
        <th>Stack / Role</th>
        <th>Status</th>
        <th style="text-align:right">Actions</th>
      </tr>
    </thead>
    <tbody>
      @forelse($projects as $p)
      <tr>
        <td><img class="adm-thumb" src="{{ $p->image }}" alt="{{ $p->title }}"></td>
        <td>
          <strong><a href="/project/{{ $p->slug }}" target="_blank" rel="noopener">{{ $p->title }}</a></strong>
          <div class="mono" style="color:var(--ink2)">/{{ $p->slug }}</div>
        </td>
        <td class="mono">{{ $p->year }}</td>
        <td class="mono" style="color:var(--ink2)">
          @if(!empty($p->tools))
            {{ implode(', ', $p->tools) }}
          @elseif(!empty($p->services))
            {{ implode(', ', $p->services) }}
          @else
            —
          @endif
        </td>
        <td>
          @if($p->featured)
            <span class="badge badge--blue">Featured</span>
          @endif
          @if($p->maintained)
            <span class="badge badge--orange">Maintained</span>
          @endif
          @if(!$p->featured && !$p->maintained)
            <span class="badge">Standard</span>
          @endif
        </td>
        <td style="text-align:right;white-space:nowrap">
          <a class="adm-link" href="{{ route('admin.projects.edit', $p) }}" style="margin-right:6px">Edit</a>
          <form method="post" action="{{ route('admin.projects.destroy', $p) }}" style="display:inline"
                data-confirm-title="Delete {{ $p->title }}?"
                data-confirm="This will permanently remove &quot;{{ $p->title }}&quot; and any uploaded images from your portfolio."
                data-confirm-cta="Yes, delete">
            @csrf
            @method('DELETE')
            <button class="adm-btn adm-btn--danger" type="submit">Delete</button>
          </form>
        </td>
      </tr>
      @empty
      <tr>
        <td colspan="6" style="text-align:center;padding:40px" class="mono">No projects yet. Click "+ Add Project" to upload your first case study.</td>
      </tr>
      @endforelse
    </tbody>
  </table>
</div>
@endsection
