<?php

use App\Exceptions\PathNotAllowed;
use App\Services\PathGuard;
use App\Services\ProjectsFolder;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->base = sys_get_temp_dir().'/ownshell-'.bin2hex(random_bytes(6));
    File::makeDirectory($this->base.'/root/app', recursive: true);
    File::makeDirectory($this->base.'/root-other');
    symlink($this->base.'/root-other', $this->base.'/root/escape');
    symlink($this->base.'/root/app', $this->base.'/root/alias');

    config(['ownshell.default_projects_root' => $this->base.'/root', 'ownshell.allow_symlinks' => false]);
});

afterEach(fn () => File::deleteDirectory($this->base));

test('paths inside the root are resolved', function () {
    expect(app(PathGuard::class)->resolve('app'))->toBe(realpath($this->base.'/root/app'));
});

test('paths outside the root are refused', function (string $path) {
    app(PathGuard::class)->resolve($path);
})->with(['..', '../root-other', 'app/../../root-other', 'escape', 'missing', "app\0"])
    ->throws(PathNotAllowed::class);

test('links inside the root are refused unless allowed', function () {
    expect(fn () => app(PathGuard::class)->resolve('alias'))->toThrow(PathNotAllowed::class);

    config(['ownshell.allow_symlinks' => true]);

    expect(app(PathGuard::class)->resolve('alias'))->toBe(realpath($this->base.'/root/app'));
    expect(fn () => app(PathGuard::class)->resolve('escape'))->toThrow(PathNotAllowed::class);
});

test('a removed projects folder is refused', function () {
    app(ProjectsFolder::class)->useCustom($this->base.'/root/app');
    File::deleteDirectory($this->base.'/root/app');

    app(PathGuard::class)->root();
})->throws(PathNotAllowed::class);
