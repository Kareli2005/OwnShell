<?php

namespace App\Providers;

use App\Models\User;
use App\Services\ServerAgent;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Logout;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Event::listen(Logout::class, $this->stopWorkerWhenLastSessionEnds(...));
    }

    /**
     * Stop the work of a user on the server once none of their sessions is left.
     */
    protected function stopWorkerWhenLastSessionEnds(Logout $event): void
    {
        if (! $event->user instanceof User || config('session.driver') !== 'database') {
            return;
        }

        $others = DB::table('sessions')
            ->where('user_id', $event->user->id)
            ->where('id', '!=', session()->getId())
            ->exists();

        if (! $others) {
            rescue(fn () => app(ServerAgent::class)->call('users.close', ['username' => $event->user->username]), report: false);
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
