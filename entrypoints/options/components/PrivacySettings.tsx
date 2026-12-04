import { useState } from 'preact/hooks';
import type { CredentialStorageType, SetupConflict, SetupResolution } from '@/src/types';
import { getInstanceName } from '@/utils/instances';
import { t } from '@/utils/i18n';

interface PrivacySettingsProps {
    readonly storageType: CredentialStorageType;
    readonly conflict?: SetupConflict;
    readonly changingStorage: boolean;
    readonly changeStorageType: (storageType: CredentialStorageType, resolution?: SetupResolution) => Promise<void>;
}

export function PrivacySettings({ storageType, conflict, changingStorage, changeStorageType }: PrivacySettingsProps) {
    const [failedType, setFailedType] = useState<CredentialStorageType | null>(null);
    const [animateSelection, setAnimateSelection] = useState(false);
    const change = async (nextType: CredentialStorageType, animate: boolean, resolution?: SetupResolution) => {
        setAnimateSelection(animate);
        setFailedType(null);
        try {
            await changeStorageType(nextType, resolution);
        } catch {
            setFailedType(nextType);
        }
    };
    const choose = (choice: SetupResolution['choice'], animate: boolean) => {
        if (conflict) void change(conflict.destinationStorage, animate, { token: conflict.token, choice });
    };
    const summary = (setup: SetupConflict['source']) => {
        const enabled = setup.preferences.fallbackOrder.map(id => setup.instances.find(instance => instance.id === id))
            .filter(instance => instance !== undefined).map(getInstanceName);
        return <div class="setting-hint">
            <div>{setup.preferences.defaultSourceLang} → {setup.preferences.defaultTargetLang}</div>
            <div>{enabled.length ? enabled.join(' → ') : t('noServicesEnabled')}</div>
        </div>;
    };

    return <div id="storage" tabIndex={-1}>
        <div class="setting-row">
            <div class="setting-info">
                <span class="setting-label" id="storage-label">{t('labelStorage')}</span>
                <div class="setting-hint" id="storage-description">
                    {storageType === 'sync' ? t('storageSyncWarning') : t('storageLocalHint')}
                </div>
            </div>
            <div class="storage-control" role="group" aria-labelledby="storage-label" aria-describedby="storage-description"
                aria-busy={changingStorage} data-storage={storageType} data-animate={animateSelection}>
                <span class="storage-selection" aria-hidden="true" />
                {(['local', 'sync'] as const).map(mode => <button type="button" key={mode} class="storage-option"
                    aria-pressed={storageType === mode} aria-disabled={changingStorage} onClick={event => {
                        if (!changingStorage && mode !== storageType) void change(mode, event.detail > 0);
                    }}>
                    {t(mode === 'local' ? 'storageLocal' : 'storageSync')}
                </button>)}
            </div>
        </div>
        {conflict && <div class="setup-conflict" role="region" aria-label={t('setupConflictTitle')}>
            <div class="setting-label">{t('setupConflictTitle')}</div>
            <p class="setting-hint">{t('setupConflictDesc')}</p>
            <div class="form-row">
                <div class="form-group"><strong>{t('currentSetup')}</strong>{summary(conflict.source)}</div>
                <div class="form-group"><strong>{t('savedSetup')}</strong>{summary(conflict.destination)}</div>
            </div>
            <div class="instance-editor-actions">
                <button class="btn btn-sm btn-primary" disabled={changingStorage} onClick={event => choose('use-destination', event.detail > 0)}>{t('useSavedSetup')}</button>
                <button class="btn btn-sm" disabled={changingStorage} onClick={event => choose('replace-destination', event.detail > 0)}>{t('replaceSavedSetup')}</button>
            </div>
        </div>}
        {failedType && <div class="feedback feedback-error" role="alert">
            <span>{t('storageChangeFailed')}</span>
            <button class="btn btn-sm" disabled={changingStorage} onClick={event => void change(failedType, event.detail > 0)}>{t('retry')}</button>
        </div>}
    </div>;
}
