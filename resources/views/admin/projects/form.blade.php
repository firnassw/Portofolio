@extends('admin.layout', ['title' => ($isEdit ? 'Edit: ' . $project->title : 'New Project') . ' – Wahid Firnas'])

@section('content')
@php
  $storySteps = $project->story ?? [];
  $defaultHeadings = ['Starting point', 'Idea', 'Solution', 'Result'];
@endphp
<div class="adm-head">
  <div>
    <p class="mono" style="color:var(--ink2);margin:0 0 8px"><a href="{{ route('admin.projects.index') }}">← Back to projects</a></p>
    <h1 class="adm-title">{{ $isEdit ? 'Edit Project.' : 'New Project.' }}</h1>
  </div>
  @if($isEdit)
    <a class="adm-link" href="/project/{{ $project->slug }}" target="_blank" rel="noopener">Preview live page ↗</a>
  @endif
</div>

<form class="adm-card" style="padding:28px" method="post" enctype="multipart/form-data"
      action="{{ $isEdit ? route('admin.projects.update', $project) : route('admin.projects.store') }}">
  @csrf
  @if($isEdit) @method('PUT') @endif

  <div class="fld-grid">
    <div class="fld">
      <label for="title">Project Title *</label>
      <input id="title" type="text" name="title" value="{{ old('title', $project->title) }}" placeholder="e.g. Aurora Studio App" required>
    </div>
    <div class="fld">
      <label for="slug">URL Slug (optional — auto-generated)</label>
      <input id="slug" type="text" name="slug" value="{{ old('slug', $project->slug) }}" placeholder="aurora-studio-app">
    </div>
  </div>

  <div class="fld-grid">
    <div class="fld">
      <label for="year">Year *</label>
      <input id="year" type="number" name="year" value="{{ old('year', $project->year) }}" min="2000" max="2099" required>
    </div>
    <div class="fld">
      <label for="sort_order">Sort Order (lower appears first)</label>
      <input id="sort_order" type="number" name="sort_order" value="{{ old('sort_order', $project->sort_order ?? 0) }}">
    </div>
  </div>

  <div class="fld-grid">
    <div class="fld">
      <label for="tools_input">Tech Stack / Tools (comma-separated)</label>
      <input id="tools_input" type="text" name="tools_input" value="{{ old('tools_input', implode(', ', $project->tools ?? [])) }}" placeholder="Laravel, TypeScript, Tailwind CSS">
    </div>
    <div class="fld">
      <label for="services_input">Services (optional, comma-separated)</label>
      <input id="services_input" type="text" name="services_input" value="{{ old('services_input', implode(', ', $project->services ?? [])) }}" placeholder="UI Design, Full-Stack Build">
    </div>
  </div>

  <div class="fld-grid">
    <div class="fld">
      <label for="url">Live Website URL (optional)</label>
      <input id="url" type="url" name="url" value="{{ old('url', $project->url) }}" placeholder="https://example.com/">
    </div>
    <div class="fld">
      <label for="bg">Card Fallback Gradient CSS</label>
      <input id="bg" type="text" name="bg" value="{{ old('bg', $project->bg) }}">
    </div>
  </div>

  <div class="check-row">
    <label><input id="featured-toggle" type="checkbox" name="featured" value="1" @checked(old('featured', $project->featured))> Mark as featured project (shows up to 3 featured cards on Home)</label>
    <label><input type="checkbox" name="maintained" value="1" @checked(old('maintained', $project->maintained))> Maintenance-only project (hides story &amp; horizontal gallery)</label>
  </div>

  <div class="fld" style="margin-top:10px">
    <label for="intro">Project Summary / Intro</label>
    <textarea id="intro" name="intro" rows="3" placeholder="Short editorial summary for the project detail hero...">{{ old('intro', $project->intro) }}</textarea>
  </div>

  <hr style="border:0;border-top:1px solid var(--line);margin:26px 0">
  <h2 style="margin:0 0 14px;font-size:22px;letter-spacing:-.03em">Images &amp; Gallery Upload</h2>

  <div class="fld-grid">
    <div class="fld">
      <label for="image_file">Upload Thumbnail Image (JPG, PNG, WebP, AVIF · max 5MB)</label>
      <input id="image_file" type="file" name="image_file" accept=".jpg,.jpeg,.png,.webp,.avif">
      @if($project->image)
        <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
          <img class="adm-thumb" src="{{ $project->image }}" alt="">
          <span class="mono" style="color:var(--ink2);word-break:break-all">{{ $project->image }}</span>
        </div>
      @endif
    </div>
    <div class="fld">
      <label for="image_url">Or Thumbnail Path / URL</label>
      <input id="image_url" type="text" name="image_url" value="{{ old('image_url', $project->image) }}" placeholder="/assets/dummy/velo-fleet/thumb.svg">
    </div>
  </div>

  <div class="fld-grid">
    <div class="fld">
      <label for="hero_file">Upload Hero Screenshot (optional; defaults to thumbnail)</label>
      <input id="hero_file" type="file" name="hero_file" accept=".jpg,.jpeg,.png,.webp,.avif">
    </div>
    <div class="fld">
      <label for="hero_url">Or Hero Path / URL</label>
      <input id="hero_url" type="text" name="hero_url" value="{{ old('hero_url', $project->hero) }}" placeholder="/assets/dummy/velo-fleet/0.svg">
    </div>
  </div>

  @php
    $featuredMediaFields = [
      ['icon', 'App Icon (Square PNG)', '/assets/featured/' . ($project->slug ?: 'my-project') . '/icon.png'],
      ['mockup_tablet', 'Left Tablet / Desktop Mockup (PNG)', '/assets/featured/' . ($project->slug ?: 'my-project') . '/mockup-tablet.png'],
      ['mockup_phone', 'Right Phone Mockup (PNG)', '/assets/featured/' . ($project->slug ?: 'my-project') . '/mockup-phone.png'],
    ];
  @endphp
  <div id="featured-media-section" style="padding:20px;border:1px solid #3a1fff33;border-radius:14px;background:var(--paper);margin:18px 0 22px"@if(!old('featured', $project->featured)) hidden @endif>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
      <span class="badge badge--blue">Featured Only</span>
      <strong style="font-size:16px;letter-spacing:-.02em">Featured Hover Preview Assets (optional)</strong>
    </div>
    <p class="mono" style="margin:0 0 18px;color:var(--ink2)">Upload transparent PNGs for the interactive hover showcase on Home. Empty fields automatically fall back to default assets.</p>
    @foreach($featuredMediaFields as [$fKey, $fLabel, $fPlaceholder])
    <div class="fld-grid">
      <div class="fld">
        <label for="{{ $fKey }}_file">{{ $fLabel }}</label>
        <input id="{{ $fKey }}_file" type="file" name="{{ $fKey }}_file" accept=".jpg,.jpeg,.png,.webp,.avif">
        @if($project->{$fKey})
          <div style="display:flex;align-items:center;gap:10px;margin-top:6px;flex-wrap:wrap">
            <img class="adm-thumb" src="{{ $project->{$fKey} }}" alt="">
            <span class="mono" style="color:var(--ink2);word-break:break-all;flex:1">{{ $project->{$fKey} }}</span>
            <label class="mono" style="font-size:11px;display:inline-flex;align-items:center;gap:5px"><input type="checkbox" name="clear_{{ $fKey }}" value="1"> Clear saved image</label>
          </div>
        @endif
      </div>
      <div class="fld">
        <label for="{{ $fKey }}_url">Or {{ $fLabel }} Path / URL</label>
        <input id="{{ $fKey }}_url" type="text" name="{{ $fKey }}_url" value="{{ old("{$fKey}_url", $project->{$fKey}) }}" placeholder="{{ $fPlaceholder }}">
      </div>
    </div>
    @endforeach
  </div>

  <div class="fld-grid">
    <div class="fld">
      <label for="gallery_files">Upload Gallery Views (multi-select up to 10 files)</label>
      <input id="gallery_files" type="file" name="gallery_files[]" multiple accept=".jpg,.jpeg,.png,.webp,.avif">
    </div>
    <div class="fld">
      <label for="gallery_urls">Or Add Gallery URLs (one per line)</label>
      <textarea id="gallery_urls" name="gallery_urls" rows="2" placeholder="/storage/projects/my-app/view-1.png"></textarea>
    </div>
  </div>

  @if(!empty($project->gallery))
  <div class="fld">
    <label>Current Gallery Views (check to remove)</label>
    <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:4px">
      @foreach($project->gallery as $gPath)
      <label style="display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--line);border-radius:10px;background:var(--paper)">
        <img class="adm-thumb" src="{{ $gPath }}" alt="">
        <span class="mono" style="font-size:11px"><input type="checkbox" name="remove_gallery[]" value="{{ $gPath }}"> Remove</span>
      </label>
      @endforeach
    </div>
  </div>
  @endif

  <hr style="border:0;border-top:1px solid var(--line);margin:26px 0">
  <h2 style="margin:0 0 14px;font-size:22px;letter-spacing:-.03em">4-Step Case Study Story (optional)</h2>

  <div class="fld-grid">
    @for($i = 0; $i < 4; $i++)
    <div style="padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--paper)">
      <div class="fld">
        <label>0{{ $i + 1 }} Heading</label>
        <input type="text" name="story_title[{{ $i }}]" value="{{ old("story_title.$i", $storySteps[$i]['title'] ?? ($isEdit ? '' : $defaultHeadings[$i])) }}" placeholder="{{ $defaultHeadings[$i] }}">
      </div>
      <div class="fld" style="margin-bottom:0">
        <label>0{{ $i + 1 }} Description</label>
        <textarea name="story_text[{{ $i }}]" rows="2" placeholder="Describe this stage...">{{ old("story_text.$i", $storySteps[$i]['text'] ?? '') }}</textarea>
      </div>
    </div>
    @endfor
  </div>

  <div style="display:flex;gap:12px;margin-top:26px">
    <button class="adm-btn" type="submit">{{ $isEdit ? 'Save Changes' : 'Create Project' }} →</button>
    <a class="adm-btn adm-btn--dark" href="{{ route('admin.projects.index') }}">Cancel</a>
  </div>
</form>
<script>
  (function () {
    var toggle = document.getElementById('featured-toggle');
    var section = document.getElementById('featured-media-section');
    if (!toggle || !section) return;
    var sync = function () { section.hidden = !toggle.checked; };
    toggle.addEventListener('change', sync);
    sync();
  })();
</script>
@endsection
