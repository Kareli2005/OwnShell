import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg {...props} viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
            <g
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="M42.5 27.3A19 19 0 1 0 27.3 42.5" />
                <path d="M17 16.5 25 24l-8 7.5" />
                <path d="M34 40.5h8" />
            </g>
        </svg>
    );
}
