import { test, expect } from './fixtures';
import { addInstance, languageInput, message, openSettings, chooseLanguage, observeSettings } from './setup-ui';

test('swaps fixed languages and persists both choices in the local setup', async ({ context, extensionId }) => {
    const page = await openSettings(context, extensionId);
    const swap = page.getByRole('button', { name: await message(page, 'swapLanguages'), exact: true });
    await expect(swap).toBeDisabled();
    await chooseLanguage(page, 'source', 'French');
    await chooseLanguage(page, 'target', 'Spanish');
    await swap.click();
    await expect(await languageInput(page, 'source')).toHaveValue('Spanish');
    await expect(await languageInput(page, 'target')).toHaveValue('French');
    const shortcut = page.getByRole('group', { name: await message(page, 'shortcutPreview'), exact: true });
    await expect(shortcut).toContainText('es → fr');
    await page.reload();
    await expect(await languageInput(page, 'source')).toHaveValue('Spanish');
    await expect(await languageInput(page, 'target')).toHaveValue('French');
});

test('persists regional language overrides', async ({ context, extensionId }) => {
    const page = await openSettings(context, extensionId);
    const disclosureName = await message(page, 'sectionRegionalDialects');
    const chineseLabel = `${await message(page, 'lang_zh')} (zh)`;
    const disclosure = page.getByRole('button', { name: disclosureName, exact: true });
    const chinese = page.getByLabel(chineseLabel, { exact: true });
    await expect(chinese).toBeHidden();
    await disclosure.press('Enter');
    await chinese.selectOption('zh-TW');
    await expect(disclosure).toHaveAccessibleDescription('zh → zh-TW');
    await observeSettings(page, async observer => {
        await observer.getByRole('button', { name: disclosureName, exact: true }).click();
        await expect(observer.getByLabel(chineseLabel, { exact: true })).toHaveValue('zh-TW');
    });
    await page.reload();
    await disclosure.click();
    await expect(chinese).toHaveValue('zh-TW');
});

test('repairs revoked clipboard access while keeping copying enabled', async ({ context, extensionId }) => {
    const page = await openSettings(context, extensionId, true);
    const copy = page.locator('#copy input[type="checkbox"]');
    await expect(copy).not.toBeChecked();
    await copy.click();
    await expect(copy).toBeChecked();
    expect(await page.evaluate(() => window.settingsPermissionMock.requests)).toEqual([
        { permissions: ['clipboardWrite', 'offscreen'] },
    ]);

    await page.evaluate(() => window.settingsPermissionMock.revoke({ permissions: ['clipboardWrite'] }));
    await expect(copy).toBeChecked();
    const grant = page.locator('#copy').getByRole('button', { name: await message(page, 'grantAccess'), exact: true });
    await expect(grant).toBeVisible();
    await grant.click();
    await expect(grant).toHaveCount(0);
    await copy.click();
    await expect(copy).not.toBeChecked();
    await expect.poll(() => page.evaluate(() => window.settingsPermissionMock.removals)).toEqual([
        { permissions: ['clipboardWrite', 'offscreen'] },
    ]);
    await page.reload();
    await expect(copy).not.toBeChecked();
});

for (const colorScheme of ['light', 'dark'] as const) {
    test(`keeps configuration and copying keyboard-usable on a narrow ${colorScheme} page`, async ({ context, extensionId }, testInfo) => {
        const page = await openSettings(context, extensionId, true);
        await page.setViewportSize({ width: 360, height: 840 });
        await page.emulateMedia({ colorScheme });
        const { row: deepl } = await addInstance(page, 'deepl');
        await expect(deepl.getByLabel(await message(page, 'instanceName'), { exact: true })).toBeVisible();

        const copy = page.getByRole('checkbox', { name: await message(page, 'enableCopy'), exact: true });
        await copy.focus();
        await copy.press('Space');
        await expect(copy).toBeChecked();
        await expect(copy).toBeFocused();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await copy.press('Space');
        await expect(copy).not.toBeChecked();
        await page.screenshot({ path: testInfo.outputPath(`narrow-${colorScheme}.png`), fullPage: true });
    });
}
