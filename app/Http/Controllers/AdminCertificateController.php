<?php

namespace App\Http\Controllers;

use App\Models\Certificate;
use App\Services\ImageOptimizer;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminCertificateController extends Controller
{
    public function index()
    {
        $certificates = Certificate::orderByDesc('year')
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get();

        return view('admin.certificates.index', compact('certificates'));
    }

    public function create()
    {
        return view('admin.certificates.form', [
            'certificate' => new Certificate([
                'year' => (int) date('Y'),
                'sort_order' => (Certificate::max('sort_order') ?? 0) + 1,
            ]),
            'isEdit' => false,
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validateAndPrepare($request);
        $certificate = Certificate::create($data);

        return redirect()
            ->route('admin.certificates.index')
            ->with('status', "Certificate \"{$certificate->title}\" created.");
    }

    public function edit(Certificate $certificate)
    {
        return view('admin.certificates.form', [
            'certificate' => $certificate,
            'isEdit' => true,
        ]);
    }

    public function update(Request $request, Certificate $certificate)
    {
        $oldImage = $certificate->image;
        $data = $this->validateAndPrepare($request, $certificate);
        $certificate->update($data);

        if ($oldImage && $oldImage !== $certificate->image) {
            $this->deleteStoredAsset($oldImage);
        }

        return redirect()
            ->route('admin.certificates.index')
            ->with('status', "Certificate \"{$certificate->title}\" updated.");
    }

    public function destroy(Certificate $certificate)
    {
        $title = $certificate->title;
        $oldImage = $certificate->image;
        $certificate->delete();

        if ($oldImage) {
            $this->deleteStoredAsset($oldImage);
        }

        return redirect()
            ->route('admin.certificates.index')
            ->with('status', "Certificate \"{$title}\" deleted.");
    }

    private function validateAndPrepare(Request $request, ?Certificate $existing = null): array
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'issuer' => ['required', 'string', 'max:120'],
            'year' => ['required', 'integer', 'min:2000', 'max:2099'],
            'credential_url' => ['nullable', 'url', 'max:500'],
            'sort_order' => ['nullable', 'integer', 'min:-999', 'max:9999'],
            'image_url' => ['nullable', 'string', 'max:500'],
            'image_file' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
        ]);

        $image = trim((string) ($validated['image_url'] ?? ''));
        if ($request->hasFile('image_file')) {
            $image = $this->storeAsset($request->file('image_file'), $validated['title']);
        } elseif ($image === '' && $existing) {
            $image = $existing->image;
        }

        if ($image === '') {
            throw ValidationException::withMessages([
                'image_file' => 'Please upload a certificate image or enter an image URL.',
            ]);
        }

        return [
            'title' => $validated['title'],
            'issuer' => $validated['issuer'],
            'year' => (int) $validated['year'],
            'image' => $image,
            'credential_url' => !empty($validated['credential_url']) ? trim($validated['credential_url']) : null,
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ];
    }

    private function storeAsset(UploadedFile $file, string $title): string
    {
        $slug = Str::slug($title) ?: 'certificate';

        return ImageOptimizer::storeOptimized($file, 'certificates', "{$slug}-" . time(), 1600);
    }

    private function deleteStoredAsset(string $path): void
    {
        if (str_starts_with($path, '/storage/certificates/')) {
            $rel = substr($path, strlen('/storage/'));
            if (Storage::disk('public')->exists($rel)) {
                Storage::disk('public')->delete($rel);
            }
        }
    }
}
