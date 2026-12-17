import { useMedia } from '@/hooks/use-media';

export type Layout = 'phone' | 'tablet' | 'desktop';

/**
 * Pick the layout of a full-screen page. A phone on its side is still a phone,
 * and a large iPad is still a tablet.
 */
export function useLayout(): { layout: Layout; docked: boolean } {
    const phone = useMedia(
        '(max-width: 767px), (pointer: coarse) and (max-height: 500px)',
    );
    const tablet = useMedia(
        '(max-width: 1023px), (pointer: coarse) and (max-width: 1366px)',
    );
    const roomy = useMedia('(min-width: 1024px)');
    const layout = phone ? 'phone' : tablet ? 'tablet' : 'desktop';

    return {
        layout,
        docked: layout === 'desktop' || (layout === 'tablet' && roomy),
    };
}
