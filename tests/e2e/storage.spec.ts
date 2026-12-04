import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { addInstance, chooseLanguage, configure, languageInput, message, nameAndKey, openSettings, saveInstance } from './setup-ui';

test('uses or replaces a saved setup when changing storage', async ({ context, extensionId }) => {
    const page = await openSettings(context, extensionId, true);
    const { local, sync } = await storageChoices(page);
    await expect(local).toHaveAttribute('aria-pressed', 'true');
    const { row: deepl } = await addInstance(page, 'deepl');
    await nameAndKey(page, deepl, 'Local account', 'local-account-fixture:fx');
    await chooseLanguage(page, 'target', 'French');
    const privateService = await addInstance(page, 'libretranslate');
    await privateService.row.getByLabel(await message(page, 'instanceName'), { exact: true }).fill('Private service');
    await saveInstance(page, privateService.row);
    const copy = page.locator('#copy input[type="checkbox"]');
    await copy.click();
    await expect(copy).toBeChecked();

    await sync.press('Enter');
    await expect(sync).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('region', { name: await message(page, 'setupConflictTitle'), exact: true })).toHaveCount(0);
    await nameAndKey(page, deepl, 'Shared account', 'shared-account-fixture');
    await chooseLanguage(page, 'target', 'Spanish');
    await copy.click();
    await expect(copy).not.toBeChecked();
    await privateService.row.getByRole('button', { name: await message(page, 'deleteNamedInstance', ['Private service']), exact: true }).click();
    await privateService.row.locator('[data-action="confirm-delete"]').click();
    await expect(privateService.row).toHaveCount(0);

    await local.click();
    const conflict = page.getByRole('region', { name: await message(page, 'setupConflictTitle'), exact: true });
    await expect(conflict).toBeVisible();
    await expect(sync).toHaveAttribute('aria-pressed', 'true');
    await expect(await languageInput(page, 'target')).toHaveValue('Spanish');
    await expect(deepl.locator('.service-name')).toHaveText('Shared account');
    await expect(conflict).not.toContainText('local-account-fixture');
    await expect(conflict).not.toContainText('shared-account-fixture');
    await conflict.getByRole('button', { name: await message(page, 'useSavedSetup'), exact: true }).click();
    await expect(local).toHaveAttribute('aria-pressed', 'true');
    await expect(conflict).toHaveCount(0);
    await expect(deepl.locator('.service-name')).toHaveText('Local account');
    await expect(privateService.row.locator('.service-name')).toHaveText('Private service');
    await expect(await languageInput(page, 'target')).toHaveValue('French');
    await expect(copy).toBeChecked();

    await sync.click();
    await expect(conflict).toBeVisible();
    await conflict.getByRole('button', { name: await message(page, 'replaceSavedSetup'), exact: true }).click();
    await expect(sync).toHaveAttribute('aria-pressed', 'true');
    await expect(conflict).toHaveCount(0);
    await page.reload();
    await expect(sync).toHaveAttribute('aria-pressed', 'true');
    await expect(deepl.locator('.service-name')).toHaveText('Local account');
    await expect(privateService.row.locator('.service-name')).toHaveText('Private service');
    await expect(await languageInput(page, 'target')).toHaveValue('French');
    await expect(copy).toBeChecked();
    await expect(page.locator('#copy').getByRole('button', { name: await message(page, 'grantAccess'), exact: true })).toBeVisible();
    await configure(page, deepl);
    await expect(deepl.getByLabel(await message(page, 'apiKeyLabel'), { exact: true })).toHaveValue('local-account-fixture:fx');
});

for (const stage of ['destination', 'selection'] as const) {
    test(`keeps the local setup usable after a ${stage} write failure and retries safely`, async ({ context, extensionId }) => {
        const page = await openSettings(context, extensionId);
        const { row: deepl } = await addInstance(page, 'deepl');
        await nameAndKey(page, deepl, 'Recoverable account', 'recoverable-fixture:fx');
        await chooseLanguage(page, 'target', 'French');
        await page.evaluate(failure => {
            const area = failure === 'destination' ? chrome.storage.sync : chrome.storage.local;
            const original = area.set;
            Reflect.set(area, 'set', async () => {
                Reflect.set(area, 'set', original);
                throw new Error('Storage unavailable');
            });
        }, stage);
        const { local, sync } = await storageChoices(page);
        await sync.click();
        await expect(page.getByRole('alert').first()).toBeVisible();
        await expect(local).toHaveAttribute('aria-pressed', 'true');
        await expect(deepl.getByLabel(await message(page, 'apiKeyLabel'), { exact: true })).toHaveValue('recoverable-fixture:fx');
        await expect(await languageInput(page, 'target')).toHaveValue('French');
        await page.getByRole('button', { name: await message(page, 'retry'), exact: true }).click();
        await expect(sync).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByRole('alert')).toHaveCount(0);
        await page.reload();
        await expect(sync).toHaveAttribute('aria-pressed', 'true');
        await expect(deepl.locator('.service-name')).toHaveText('Recoverable account');
        await expect(await languageInput(page, 'target')).toHaveValue('French');
        await configure(page, deepl);
        await expect(deepl.getByLabel(await message(page, 'apiKeyLabel'), { exact: true })).toHaveValue('recoverable-fixture:fx');
    });
}

async function storageChoices(page: Page) {
    const group = page.getByRole('group', { name: await message(page, 'labelStorage'), exact: true });
    return {
        local: group.getByRole('button', { name: await message(page, 'storageLocal'), exact: true }),
        sync: group.getByRole('button', { name: await message(page, 'storageSync'), exact: true }),
    };
}
