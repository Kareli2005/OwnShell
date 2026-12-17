<?php

namespace App\Services;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\IpUtils;

class AccessRules
{
    private const IPS = 'access_ips';

    private const LOCATION = 'access_location';

    private const SESSION = 'access_location_passed';

    public function __construct(private Settings $settings) {}

    /** @return list<string> */
    public function ips(): array
    {
        return json_decode($this->settings->get(self::IPS) ?? '[]', true);
    }

    /** @param  list<string>  $ips */
    public function saveIps(array $ips): void
    {
        $this->settings->put(self::IPS, (string) json_encode($ips));
    }

    /** @param  list<string>|null  $ips */
    public function allowsIp(?string $ip, ?array $ips = null): bool
    {
        $ips ??= $this->ips();

        return $ips === [] || ($ip !== null && IpUtils::checkIp($ip, $ips));
    }

    /** @return array{latitude: float, longitude: float, radius: int}|null */
    public function location(): ?array
    {
        return json_decode($this->settings->get(self::LOCATION) ?? 'null', true);
    }

    /** @param  array{latitude: float, longitude: float, radius: int}|null  $location */
    public function saveLocation(?array $location): void
    {
        $location === null
            ? $this->settings->forget(self::LOCATION)
            : $this->settings->put(self::LOCATION, (string) json_encode($location));
    }

    /**
     * Whether a position is within the radius, in metres, of the allowed place.
     *
     * @param  array{latitude: float, longitude: float, radius: int}  $location
     */
    public function isNear(array $location, float $latitude, float $longitude): bool
    {
        [$fromLat, $toLat] = [deg2rad($location['latitude']), deg2rad($latitude)];
        $a = sin(($toLat - $fromLat) / 2) ** 2
            + cos($fromLat) * cos($toLat) * sin(deg2rad($longitude - $location['longitude']) / 2) ** 2;

        return 2 * 6_371_000 * asin(min(1, sqrt($a))) <= $location['radius'];
    }

    public function passLocation(Request $request): void
    {
        $request->session()->put(self::SESSION, $this->settings->get(self::LOCATION));
    }

    /** Whether this session already passed the current location rule. */
    public function hasPassedLocation(Request $request): bool
    {
        $rule = $this->settings->get(self::LOCATION);

        return $rule === null || $request->session()->get(self::SESSION) === $rule;
    }

    public function reset(): void
    {
        $this->settings->forget(self::IPS, self::LOCATION);
    }
}
