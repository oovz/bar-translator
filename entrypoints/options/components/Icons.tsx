const paths = {
    alert: 'M8 2 14.5 13H1.5L8 2ZM8 6v3m0 2h.01',
    chevron: 'm6 4 4 4-4 4',
    down: 'M8 3v10m-4-4 4 4 4-4',
    plus: 'M8 3v10M3 8h10',
    swap: 'M2 5h11m-3-3 3 3-3 3M14 11H3m3-3-3 3 3 3',
    trash: 'M2.5 4h11m-9 0 .7 9h5.6l.7-9M6 4V2h4v2M7 7v3m2-3v3',
    up: 'M8 13V3m-4 4 4-4 4 4',
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
    return <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        <path d={paths[name]} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>;
}

export function Chevron({ expanded }: { expanded: boolean }) {
    return <span class="disclosure-chevron" data-expanded={expanded}><Icon name="chevron" /></span>;
}
