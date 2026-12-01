<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->unsignedSmallInteger('year')->default(2026);
            $table->boolean('featured')->default(false);
            $table->boolean('maintained')->default(false);
            $table->json('tools')->nullable();
            $table->json('services')->nullable();
            $table->string('bg')->default('linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)');
            $table->string('image');
            $table->string('hero')->nullable();
            $table->json('gallery')->nullable();
            $table->string('url')->nullable();
            $table->text('intro')->nullable();
            $table->json('story')->nullable();
            $table->integer('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('projects');
    }
};
