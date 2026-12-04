import type { ComponentChildren } from 'preact';

export function DisclosurePanel({ id, open, animate, label, children }: {
    id: string;
    open: boolean;
    animate: boolean;
    label?: string;
    children: ComponentChildren;
}) {
    return <div id={id} class="disclosure-panel" role={label ? 'group' : undefined} aria-label={label}
        hidden={!open} inert={!open} aria-hidden={open ? undefined : true} data-animate={animate}>
        <div class="disclosure-content">{children}</div>
    </div>;
}
