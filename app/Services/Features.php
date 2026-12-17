<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class Features
{
    private const AVAILABLE = [
        'terminal' => ['name' => 'Terminal', 'description' => 'Allow new terminal connections to your projects.'],
        'confirm_delete' => ['name' => 'Confirm before deleting', 'description' => 'Ask you to type delete-name first. When off, one click deletes permanently.'],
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

    /** Require the typed confirmation before something is deleted, unless it is turned off. */
    public function confirmDeletion(Request $request, string $name): void
    {
        if ($this->enabled('confirm_delete')) {
            $request->validate(
                ['confirmation' => ['required', Rule::in(['delete-'.$name])]],
                ['confirmation.*' => "Type delete-{$name} to confirm."],
            );
        }
    }

    public function set(string $feature, bool $enabled): void
    {
        abort_unless(isset(self::AVAILABLE[$feature]), 404);

        $this->settings->put('feature_'.$feature, $enabled ? '1' : '0');
    }
}
