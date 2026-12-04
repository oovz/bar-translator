import { useEffect, useState } from 'preact/hooks';
import { usePreferences } from './hooks/usePreferences';
import { getSourceLanguages, getTargetLanguages, OVERRIDABLE_LANGUAGES, fromUserInput } from '@/utils/languages';
import { ServiceList } from './components/ServiceList';
import { CopySettings } from './components/CopySettings';
import { PrivacySettings } from './components/PrivacySettings';
import { Combobox } from './components/Combobox';
import { DisclosurePanel } from './components/DisclosurePanel';
import { Chevron, Icon } from './components/Icons';
import { getInstanceName } from '@/utils/instances';
import { t } from '@/utils/i18n';
import type { TranslationSetup, UserPreferences } from '@/src/types';
import type { PreferenceUpdate } from './hooks/usePreferences';

const VARIANT_KEY_MAP: Record<string, string> = {
    'zh-CN': 'lang_variant_simple',
    'zh-TW': 'lang_variant_traditional',
    'pt-PT': 'lang_variant_portugal',
    'pt-BR': 'lang_variant_brazil',
    'en-US': 'lang_variant_us',
    'en-GB': 'lang_variant_uk',
};

export default function App() {
    const {
        preferences,
        setup,
        conflict,
        migrationError,
        storageType,
        changingStorage,
        changeStorageType,
        loading,
        ready,
        reload,
        retryMigration,
        error,
        updatePreferences,
        updateSetup
    } = usePreferences();

    useSettingsPageLifecycle(loading, ready);

    if (loading) {
        return (
            <div class="loading" role="status">
                {t('loading')}
            </div>
        );
    }

    if (!ready) {
        return <div class="feedback feedback-error" role="alert">
            <span>{error || t('settingsLoadFailed')}</span>
            <button class="btn btn-sm" onClick={() => void reload()}>{t('retry')}</button>
        </div>;
    }

    const editingDisabled = changingStorage || Boolean(migrationError) || conflict?.reason === 'migration';

    return (
        <main class="settings-sheet">
            <SettingsHeader setup={setup} />
            {error && <div class="feedback feedback-error" role="alert">{error}</div>}
            {migrationError && <div class="feedback feedback-warning" role="alert">
                <span>{t('setupMigrationPending')}</span>
                <button class="btn btn-sm" onClick={() => void retryMigration()}>{t('retry')}</button>
            </div>}
            <fieldset class="settings-fieldset settings-sheet" data-storage-pending={changingStorage} disabled={editingDisabled}>
                <section class="section" aria-labelledby="languages-heading">
                    <h2 class="section-title" id="languages-heading">{t('sectionDefaultLanguages')}</h2>
                    <div class="settings-group">
                        <DefaultLanguages preferences={preferences} updatePreferences={updatePreferences} />
                        <RegionalDialects preferences={preferences} updatePreferences={updatePreferences} />
                    </div>
                </section>
                <ServiceList setup={setup} updateSetup={updateSetup} />
            </fieldset>

            <section class="section" aria-labelledby="behavior-heading">
                <h2 class="section-title" id="behavior-heading">{t('sectionBehavior')}</h2>
                <div class="settings-group">
                    <fieldset class="settings-fieldset" data-storage-pending={changingStorage} disabled={editingDisabled}>
                        <CopySettings copyEnabled={setup.copyEnabled} updateSetup={updateSetup} />
                    </fieldset>
                    <PrivacySettings storageType={storageType} conflict={conflict} changingStorage={changingStorage}
                        changeStorageType={changeStorageType} />
                </div>
                <p class="feedback feedback-warning credential-warning">
                    <Icon name="alert" />
                    <span>{t('credentialStorageWarning')}</span>
                </p>
            </section>

            <footer class="footer">
                <p>{t('privacyDesc')}</p>
                <p dangerouslySetInnerHTML={{ __html: t('footerUsage') }} />
            </footer>
        </main>
    );
}

function SettingsHeader({ setup }: { setup: TranslationSetup }) {
    const { defaultSourceLang, defaultTargetLang, fallbackOrder } = setup.preferences;
    const primary = setup.instances.find(instance => instance.id === fallbackOrder[0]);
    return <header class="sheet-header">
        <div class="sheet-brand">
            <img src="/icons/icon-32.png" alt="" width="28" height="28" />
            <div>
                <h1>{t('extName')}</h1>
                <p>{t('settingsSubtitle')}</p>
            </div>
        </div>
        <div class="shortcut-preview" role="group" aria-label={t('shortcutPreview')}>
            <kbd translate={false}>t</kbd>
            <code translate={false}>hello</code>
            <span class="shortcut-route" title={primary && getInstanceName(primary)}>
                <bdi translate={false}>{defaultSourceLang} → {defaultTargetLang}</bdi>
                {primary && <> · <bdi>{getInstanceName(primary)}</bdi></>}
            </span>
        </div>
    </header>;
}

function useSettingsPageLifecycle(loading: boolean, ready: boolean) {
    useEffect(() => {
        document.title = t('extName') + ' ' + t('settings');
        document.documentElement.lang = browser.i18n.getUILanguage().replaceAll('_', '-');
        // Remove data left by the retired analytics client from this extension's origin.
        const token = 'phc_yI0ofU7zKrbDyBlCEwGTfsT5EkfcGnmmUE2XRewGg3h';
        const keys = [
            `ph_${token}_posthog`, `__ph_opt_in_out_${token}`,
            `ph_${token}_window_id`, `ph_${token}_primary_window_exists`,
        ];
        for (const storage of [window.localStorage, window.sessionStorage]) {
            for (const key of keys) storage.removeItem(key);
        }
    }, []);

    useEffect(() => {
        if (loading || !ready) return;
        focusSection();
        window.addEventListener('hashchange', focusSection);
        return () => window.removeEventListener('hashchange', focusSection);
    }, [loading, ready]);
}

interface LanguageSettingsProps {
    preferences: UserPreferences;
    updatePreferences: (updates: PreferenceUpdate) => Promise<boolean>;
}

function DefaultLanguages({ preferences, updatePreferences }: LanguageSettingsProps) {
    const sourceLanguages = getSourceLanguages();
    const targetLanguages = getTargetLanguages();
    return (
        <div class="language-pair">
            <div class="form-group">
                <label htmlFor="default-source-language">{t('labelSource')}</label>
                <Combobox
                    id="default-source-language"
                    value={preferences.defaultSourceLang}
                    options={sourceLanguages}
                    onChange={(val) => updatePreferences({ defaultSourceLang: val })}
                />
            </div>
            <button type="button" class="btn swap-languages" aria-label={t('swapLanguages')}
                title={t(preferences.defaultSourceLang === 'auto' ? 'swapNeedsSource' : 'swapLanguages')}
                disabled={preferences.defaultSourceLang === 'auto'}
                onClick={() => void updatePreferences(current => current.defaultSourceLang === 'auto' ? {} : {
                    defaultSourceLang: current.defaultTargetLang,
                    defaultTargetLang: current.defaultSourceLang,
                })}>
                <Icon name="swap" />
            </button>
            <div class="form-group">
                <label htmlFor="default-target-language">{t('labelTarget')}</label>
                <Combobox
                    id="default-target-language"
                    value={preferences.defaultTargetLang}
                    options={targetLanguages}
                    onChange={(val) => updatePreferences({ defaultTargetLang: val })}
                />
            </div>
        </div>
    );
}

function RegionalDialects({ preferences, updatePreferences }: LanguageSettingsProps) {
    const [disclosure, setDisclosure] = useState({ expanded: false, animate: false });
    const { expanded, animate } = disclosure;
    const overrides = Object.entries(preferences.languageOverrides ?? {});
    const summary = overrides.map(([code, variant]) => `${code} → ${variant}`).join(', ');

    return (
        <>
            <button type="button" class="dialect-trigger" aria-expanded={expanded} aria-controls="regional-dialects"
                aria-describedby="dialect-summary" data-animate={animate}
                onClick={event => setDisclosure({ expanded: !expanded, animate: event.detail > 0 })}>
                <Chevron expanded={expanded} />
                <span>{t('sectionRegionalDialects')}</span>
                <span class="dialect-summary" id="dialect-summary" aria-hidden="true" title={summary || undefined}>
                    {summary ? <span translate={false}>{summary}</span> : t('defaultLanguageCodes')}
                </span>
            </button>
            <DisclosurePanel id="regional-dialects" open={expanded} animate={animate}>
                <div class="dialect-panel">
                    <p class="section-description">
                        {t('regionalDialectsDesc')}
                    </p>
                    <div class="dialect-grid">
                        {Object.entries(OVERRIDABLE_LANGUAGES).map(([isoCode, config]) => (
                            <div class="form-group" key={isoCode}>
                                <label htmlFor={`language-variant-${isoCode}`}>{t(`lang_${isoCode}`)} ({isoCode})</label>
                                <select
                                    id={`language-variant-${isoCode}`}
                                    class="select"
                                    value={preferences.languageOverrides?.[isoCode] || ''}
                                    onChange={(e) => {
                                        const value = e.currentTarget.value;
                                        updatePreferences(current => {
                                            const overrides = { ...(current.languageOverrides || {}) };
                                            if (value) overrides[isoCode] = value;
                                            else delete overrides[isoCode];
                                            return { languageOverrides: overrides };
                                        });
                                    }}
                                >
                                    <option value="">{t('optionDefault', [fromUserInput(isoCode)])}</option>
                                    {config.options.map(opt => (
                                        <option key={opt.code} value={opt.code}>
                                            {t(VARIANT_KEY_MAP[opt.code] || opt.name)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        ))}
                    </div>
                </div>
            </DisclosurePanel>
        </>
    );
}

function focusSection() {
    const id = window.location.hash.slice(1);
    if (id === 'providers' || id === 'copy') {
        const section = document.getElementById(id);
        section?.focus();
        section?.scrollIntoView?.();
    }
}
