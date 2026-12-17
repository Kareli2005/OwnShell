<?php

namespace App\Services;

class TerminalTarget
{
    public function __construct(private Settings $settings, private ProjectsFolder $folder) {}

    public function mode(): string
    {
        return $this->settings->get('terminal_mode') === 'server' ? 'server' : 'container';
    }

    /** The projects folder as the server itself sees it. */
    public function serverRoot(): string
    {
        return $this->settings->get('terminal_server_root') ?? (string) config('ownshell.terminal.server_projects_root');
    }

    public function save(string $mode, ?string $serverRoot): void
    {
        $this->settings->put('terminal_mode', $mode);

        if ($serverRoot !== null) {
            $this->settings->put('terminal_server_root', rtrim($serverRoot, '/'));
        }
    }

    /** Translate a resolved project path to the machine that runs the shell. */
    public function directory(string $path): string
    {
        if ($this->mode() === 'container') {
            return $path;
        }

        $root = (string) realpath($this->folder->current());

        return $this->serverRoot().substr($path, strlen($root));
    }

    public function socketPath(): string
    {
        return $this->mode() === 'server' ? '/terminal/server/ws' : '/terminal/ws';
    }

    public function serverReachable(): bool
    {
        $connection = @fsockopen((string) config('ownshell.terminal.server_host'), (int) config('ownshell.terminal.server_port'), timeout: 1);

        if ($connection === false) {
            return false;
        }

        fclose($connection);

        return true;
    }
}
