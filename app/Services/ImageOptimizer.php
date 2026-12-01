<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ImageOptimizer
{
    public static function storeOptimized(
        UploadedFile $file,
        string $directory,
        string $prefix,
        int $maxWidth = 1600,
        int $quality = 82
    ): string {
        $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
        $baseName = "{$prefix}-" . Str::random(6);

        if (function_exists('imagewebp') && in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
            $webpBinary = self::encodeWebp($file->getRealPath(), $ext, $maxWidth, $quality);
            if ($webpBinary !== null) {
                $relPath = trim($directory, '/') . "/{$baseName}.webp";
                Storage::disk('public')->put($relPath, $webpBinary);
                return '/storage/' . $relPath;
            }
        }

        $safeExt = $ext === 'svg' ? 'png' : $ext;
        $stored = Storage::disk('public')->putFileAs(
            trim($directory, '/'),
            $file,
            "{$baseName}.{$safeExt}"
        );

        return '/storage/' . ltrim((string) $stored, '/');
    }

    private static function encodeWebp(string|false $path, string $ext, int $maxWidth, int $quality): ?string
    {
        if (!$path || !is_file($path)) {
            return null;
        }

        $src = match ($ext) {
            'jpg', 'jpeg' => @imagecreatefromjpeg($path),
            'png' => @imagecreatefrompng($path),
            'webp' => @imagecreatefromwebp($path),
            default => null,
        };

        if (!$src) {
            return null;
        }

        $origW = imagesx($src);
        $origH = imagesy($src);
        if ($origW <= 0 || $origH <= 0) {
            imagedestroy($src);
            return null;
        }

        $target = $src;
        if ($origW > $maxWidth) {
            $newW = $maxWidth;
            $newH = max(1, (int) round($origH * ($newW / $origW)));
            $resized = imagecreatetruecolor($newW, $newH);
            imagealphablending($resized, false);
            imagesavealpha($resized, true);
            $transparent = imagecolorallocatealpha($resized, 0, 0, 0, 127);
            imagefilledrectangle($resized, 0, 0, $newW, $newH, $transparent);
            imagecopyresampled($resized, $src, 0, 0, 0, 0, $newW, $newH, $origW, $origH);
            imagedestroy($src);
            $target = $resized;
        } elseif (!imageistruecolor($target)) {
            imagepalettetotruecolor($target);
        }

        imagealphablending($target, false);
        imagesavealpha($target, true);

        ob_start();
        $ok = imagewebp($target, null, $quality);
        $data = ob_get_clean();
        imagedestroy($target);

        return ($ok && is_string($data) && $data !== '') ? $data : null;
    }
}
