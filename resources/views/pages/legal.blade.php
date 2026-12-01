@extends('layouts.site', [
  'activePath' => $activeNav,
  'title' => $heading . ' – Wahid Firnas',
  'description' => $description,
  'withOutro' => true,
])

@section('content')
<section class="page-hero">
  <p class="eyebrow mono">Legal</p>
  <h1 style="font-size:clamp(56px,9vw,130px)">{{ $heading }}.</h1>
  <p class="lede">{{ $description }}</p>
</section>
@endsection
