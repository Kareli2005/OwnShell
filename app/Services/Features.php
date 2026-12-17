<?php

namespace App\Services;

class Features
{
    private const AVAILABLE = [
        'terminal' => ['name' => 'Terminal', 'description' => 'Allow new terminal connections to your projects.'],
    ];

    public function __construct(private Settings $settings) {}

    public function enabled(string $feature): bool
    {
        return isset(self::AVAILABLE[$feature]) && $this->settings->get('feature_'.$feature) !== '0';
    }

    /** @return list<array{key: string, name: string, description: string, enabled: bool}> */
    public function all(): array
    {
        return array_map(
            fn (string $key) => ['key' => $key, ...self::AVAILABLE[$key], 'enabled' => $this->enabled($key)],
            array_keys(self::AVAILABLE),
        );
    }

    public function set(string $feature, bool $enabled): void
    {
        abort_unless(isset(self::AVAILABLE[$feature]), 404);

        $this->settings->put('feature_'.$feature, $enabled ? '1' : '0');
    }
}
