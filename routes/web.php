<?php

use App\Http\Controllers\AdminAuthController;
use App\Http\Controllers\AdminCertificateController;
use App\Http\Controllers\AdminProjectController;
use App\Http\Controllers\PortfolioController;
use Illuminate\Support\Facades\Route;

// Public portfolio routes
Route::get('/', [PortfolioController::class, 'home'])->name('home');
Route::get('/work', [PortfolioController::class, 'work'])->name('work');
Route::get('/project/{slug?}', [PortfolioController::class, 'project'])->name('project');
Route::get('/about', [PortfolioController::class, 'about'])->name('about');
Route::get('/contact', [PortfolioController::class, 'contact'])->name('contact');

Route::get('/impressum', fn () => app(PortfolioController::class)->legal('impressum'));
Route::get('/datenschutz', fn () => app(PortfolioController::class)->legal('datenschutz'));
Route::get('/agb', fn () => app(PortfolioController::class)->legal('agb'));
Route::get('/sitemap.xml', [PortfolioController::class, 'sitemap'])->name('sitemap');

// Admin auth routes
Route::get('/admin', fn () => redirect()->route('admin.projects.index'));
Route::get('/admin/login', [AdminAuthController::class, 'showLogin'])->name('admin.login');
Route::post('/admin/login', [AdminAuthController::class, 'login'])->middleware('throttle:5,1')->name('admin.login.submit');
Route::post('/admin/logout', [AdminAuthController::class, 'logout'])->name('admin.logout');

// Protected admin CRUD routes
Route::middleware('auth')->prefix('admin')->name('admin.')->group(function () {
    Route::resource('projects', AdminProjectController::class)->except(['show']);
    Route::resource('certificates', AdminCertificateController::class)->except(['show']);
});
