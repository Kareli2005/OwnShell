import type { SVGAttributes } from 'react';

/** The same drawing as public/favicon.svg. */
export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg {...props} viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
            <rect width="64" height="64" rx="14" fill="#0a0a0a" />
            <g
                transform="translate(8 8)"
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path stroke="#10b981" d="M42.5 27.3A19 19 0 1 0 27.3 42.5" />
                <path stroke="#fff" d="M17 16.5 25 24l-8 7.5M34 40.5h8" />
            </g>
        </svg>
    );
}
