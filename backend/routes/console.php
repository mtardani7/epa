<?php

use Illuminate\Support\Facades\Artisan;
use App\Models\Role;
use App\Models\User;

Artisan::command('epa:about', function () { $this->info('Employee Performance Assessment API'); });

Artisan::command('epa:create-admin {email} {name}', function () {
    $email = strtolower((string) $this->argument('email'));
    $name = trim((string) $this->argument('name'));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $name === '') {
        $this->error('Email dan nama admin tidak valid.');
        return 1;
    }
    if (User::query()->where('email', $email)->exists()) {
        $this->error('Email tersebut sudah digunakan.');
        return 1;
    }
    $password = (string) $this->secret('Buat kata sandi admin (minimal 12 karakter)');
    $confirmation = (string) $this->secret('Ulangi kata sandi admin');
    if (strlen($password) < 12) {
        $this->error('Kata sandi minimal 12 karakter.');
        return 1;
    }
    if (!hash_equals($password, $confirmation)) {
        $this->error('Konfirmasi kata sandi tidak cocok.');
        return 1;
    }
    $role = Role::query()->where('key', config('epa.roles.admin'))->firstOrFail();
    User::create(['role_id' => $role->id, 'name' => $name, 'email' => $email, 'password' => $password]);
    $this->info('Admin EPA berhasil dibuat.');
    return 0;
});
