<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->string('icon')->nullable()->after('hero');
            $table->string('mockup_tablet')->nullable()->after('icon');
            $table->string('mockup_phone')->nullable()->after('mockup_tablet');
        });
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['icon', 'mockup_tablet', 'mockup_phone']);
        });
    }
};
