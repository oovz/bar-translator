import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import Sortable from 'sortablejs';
import { t } from '@/utils/i18n';
import { createInstance, getInstanceName, getInstanceOrder } from '@/utils/instances';
import { hasInstanceAccess, hasAnyInstanceAccess } from '@/utils/permissions';
import type { DeepLInstance, TranslationInstance, TranslationSetup } from '@/src/types';
import { groupInstances, moveInstance, reorderEnabledInstances } from '../components/instance-model';
import type { ConfigurableInstance, FocusRequest, ServiceListProps } from '../components/instance-model';

export function useInstanceFocus(request: FocusRequest | null, setRequest: (request: FocusRequest | null) => void,
    setup: TranslationSetup, busy: string | null) {
    useEffect(() => {
        if (!request) return;
        const target = instanceFocusTarget(request);
        if (!target || (target instanceof HTMLButtonElement && target.disabled)) return;
        target.focus();
        setRequest(null);
    }, [request, setup, busy]);
}

function instanceFocusTarget(request: FocusRequest) {
    if (request.editorId) return document.getElementById(`instance-name-${request.editorId}`);
    const row = [...document.querySelectorAll<HTMLElement>('[data-id]')].find(element => element.dataset.id === request.id);
    if (row) return row.querySelector<HTMLElement>('.service-disclosure') ?? row;
    return request.provider
        ? document.querySelector<HTMLElement>(`#available-providers [data-catalog-provider="${request.provider}"] [data-action="add-provider"]`)
        : null;
}

export function useUnsavedChangesGuard(dirty: boolean) {
    useEffect(() => {
        if (!dirty) return;
        const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
        window.addEventListener('beforeunload', guard);
        return () => window.removeEventListener('beforeunload', guard);
    }, [dirty]);
}

export function useInstanceAccess(instances: TranslationInstance[], setError: (error: string) => void) {
    const [access, setAccess] = useState<Record<string, boolean>>({});
    const [anyAccess, setAnyAccess] = useState<Record<string, boolean>>({});
    const accessRevision = useRef(0);
    useEffect(() => {
        let active = true;
        const refresh = async () => {
            const request = ++accessRevision.current;
            try {
                const grants = await Promise.all(instances.map(async instance => ({ id: instance.id,
                    all: await hasInstanceAccess(instance), any: await hasAnyInstanceAccess(instance),
                })));
                if (active && request === accessRevision.current) {
                    setAccess(Object.fromEntries(grants.map(grant => [grant.id, grant.all])));
                    setAnyAccess(Object.fromEntries(grants.map(grant => [grant.id, grant.any])));
                }
            } catch {
                if (active) setError(t('permissionCheckFailed'));
            }
        };
        void refresh();
        chrome.permissions.onAdded.addListener(refresh);
        chrome.permissions.onRemoved.addListener(refresh);
        return () => {
            active = false;
            chrome.permissions.onAdded.removeListener(refresh);
            chrome.permissions.onRemoved.removeListener(refresh);
        };
    }, [instances]);

    return { access, setAccess, anyAccess, setAnyAccess };
}

export function useInstanceSelection(setup: TranslationSetup, requestFocus: (request: FocusRequest) => void) {
    const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
    const [blockedIds, setBlockedIds] = useState<Record<string, boolean>>({});
    const [drafts, setDrafts] = useState<Partial<Record<'deepl' | 'libretranslate', ConfigurableInstance>>>({});
    const [replacedDefault, setReplacedDefault] = useState<DeepLInstance | undefined>();
    const { unusedDefault } = groupInstances(setup);
    const setExpanded = useCallback((id: string, expanded: boolean) => {
        setExpandedIds(current => current[id] === expanded ? current : { ...current, [id]: expanded });
    }, []);
    const setBlocked = useCallback((id: string, blocked: boolean) => {
        setBlockedIds(current => Boolean(current[id]) === blocked ? current : { ...current, [id]: blocked });
    }, []);
    const closeDraft = (providerId: 'deepl' | 'libretranslate') => {
        const id = drafts[providerId]?.id;
        if (id) {
            setExpandedIds(current => { const next = { ...current }; delete next[id]; return next; });
            setBlocked(id, false);
        }
        setDrafts(current => { const next = { ...current }; delete next[providerId]; return next; });
        if (providerId === 'deepl') setReplacedDefault(undefined);
        requestFocus({ id, provider: providerId });
    };
    const add = (providerId: 'deepl' | 'libretranslate') => {
        const draft = drafts[providerId];
        if (draft) {
            setExpanded(draft.id, true);
            requestFocus({ editorId: draft.id });
            return;
        }
        const instance = createInstance(providerId);
        if (providerId === 'deepl') setReplacedDefault(unusedDefault);
        setDrafts(current => ({ ...current, [providerId]: instance }));
        setExpanded(instance.id, true);
        requestFocus({ editorId: instance.id });
    };
    return { expandedIds, setExpanded, blockedIds, setBlocked, drafts, closeDraft, replacedDefault, add };
}

const priorityMotion = { duration: 170, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };

export function useInstancePriority(enabledIds: string[], updateSetup: ServiceListProps['updateSetup']) {
    const serviceListRef = useRef<HTMLUListElement>(null);
    const latest = useRef({ enabledIds, updateSetup });
    latest.current = { enabledIds, updateSetup };
    const motion = usePriorityMotion(serviceListRef, enabledIds);
    const move = (id: string, offset: number, animate: boolean) => {
        const clear = motion.prepare(animate);
        void updateSetup(current => moveInstance(current, id, offset)).then(saved => {
            if (!saved) clear?.();
        });
    };

    useEffect(() => {
        const list = serviceListRef.current;
        if (!list) return;
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
        const animationDuration = (matches: boolean) => matches ? 0 : priorityMotion.duration;
        const sortable = Sortable.create(list, {
            animation: animationDuration(Boolean(reducedMotion?.matches)), easing: priorityMotion.easing,
            handle: '.drag-handle', ghostClass: 'sortable-ghost', dragClass: 'sortable-drag',
            draggable: '.service-item.enabled',
            onChoose: motion.cancel,
            onEnd(event) {
                const from = event.oldDraggableIndex;
                const to = event.newDraggableIndex;
                if (from === undefined || to === undefined || from === to) return;
                const snapshot = [...latest.current.enabledIds];
                const [moved] = snapshot.splice(from, 1);
                if (!moved) return;
                snapshot.splice(to, 0, moved);
                void latest.current.updateSetup(current => reorderEnabledInstances(current, snapshot)).then(saved => {
                    if (!saved && list.isConnected) sortable.sort(latest.current.enabledIds);
                });
            },
        });
        const updateMotion = (event: MediaQueryListEvent) => {
            sortable.option('animation', animationDuration(event.matches));
            if (event.matches) motion.cancel();
        };
        reducedMotion?.addEventListener('change', updateMotion);
        return () => {
            reducedMotion?.removeEventListener('change', updateMotion);
            sortable.destroy();
        };
    }, []);

    return { serviceListRef, move };
}

function usePriorityMotion(listRef: { current: HTMLUListElement | null }, enabledIds: readonly string[]) {
    const pending = useRef<{ ids: readonly string[]; positions: Map<Element, number> } | null>(null);
    const animations = useRef(new WeakMap<Element, Animation>());
    const rows = () => Array.from(listRef.current?.children ?? []);
    const cancelAnimations = (items: Element[]) => {
        for (const row of items) animations.current.get(row)?.cancel();
    };
    const cancel = () => {
        pending.current = null;
        cancelAnimations(rows());
    };
    const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const prepare = (animate: boolean) => {
        if (!animate || reduceMotion()) {
            cancel();
            return;
        }
        const request = { ids: enabledIds, positions: new Map(rows().map(row => [row, row.getBoundingClientRect().top])) };
        pending.current = request;
        return () => {
            if (pending.current === request) pending.current = null;
        };
    };

    useLayoutEffect(() => {
        const request = pending.current;
        if (!request || (enabledIds.length === request.ids.length && enabledIds.every((id, index) => id === request.ids[index]))) return;
        pending.current = null;
        const items = rows();
        cancelAnimations(items);
        if (reduceMotion()) return;

        // Invert the committed layout change before paint and let each row settle into its new position.
        const offsets = items.map(row => {
            const top = row.getBoundingClientRect().top;
            return [row, (request.positions.get(row) ?? top) - top] as const;
        });
        for (const [row, offset] of offsets) {
            if (offset === 0) continue;
            animations.current.set(row, row.animate(
                [{ transform: `translateY(${offset}px)` }, { transform: 'none' }],
                priorityMotion,
            ));
        }
    }, [enabledIds]);

    return { prepare, cancel };
}

interface RemovalContext {
    setup: TranslationSetup;
    updateSetup: ServiceListProps['updateSetup'];
    setBusy: (id: string | null) => void;
    setError: (error: string) => void;
    cleanAccess: (previous: TranslationSetup) => Promise<void>;
    requestFocus: (request: FocusRequest) => void;
    announce: (message: string) => void;
    expanded: string | null;
    setExpanded: (id: string | null) => void;
}
export async function removeConfiguredInstance(instance: TranslationInstance, context: RemovalContext) {
    const { setup, updateSetup, setBusy, setError, cleanAccess, requestFocus, announce, expanded, setExpanded } = context;
    setBusy(instance.id);
    setError('');
    const saved = await updateSetup(current => ({ ...current,
        instances: current.instances.filter(candidate => candidate.id !== instance.id),
        instanceOrder: getInstanceOrder(current).filter(id => id !== instance.id),
        preferences: { ...current.preferences, fallbackOrder: current.preferences.fallbackOrder.filter(id => id !== instance.id) },
    }));
    if (saved) {
        await cleanAccess(setup);
        if (expanded === instance.id) setExpanded(null);
        announce(t('instanceDeletedStatus', [getInstanceName(instance)]));
        requestFocus({ provider: instance.providerId });
    }
    setBusy(null);
}
