<div align="center">

![Bar Translator: translate in your address bar](assets/chrome-web-store/marquee-1400x560.png)

# Bar Translator

Translate a word or phrase right from your browser's address bar, while keeping your page in view. Take a look at the result, then copy it if you like.

[![Available in the Chrome Web Store](https://developer.chrome.com/static/docs/webstore/branding/image/UV4C4ybeBTsZt43U4xis.png)](https://chromewebstore.google.com/detail/Bar%20Translator/edigfnmbafijmbnplkmddhemkghjkhno)
[![Get the add-on for Firefox](https://extensionworkshop.com/assets/img/documentation/publish/get-the-addon-178x60px.dad84b42.png)](https://addons.mozilla.org/en-US/firefox/addon/bar-translator/)

In Brave, use the Chrome Web Store link above. For Microsoft Edge and other compatible desktop Chromium browsers, see the [local build instructions](USAGE.md#browser-builds).

[![CI status](https://github.com/oovz/bar-translator/actions/workflows/ci.yml/badge.svg)](https://github.com/oovz/bar-translator/actions/workflows/ci.yml)
[![Latest GitHub release](https://img.shields.io/github/v/release/oovz/bar-translator)](https://github.com/oovz/bar-translator/releases/latest)
[![MIT license](https://img.shields.io/github/license/oovz/bar-translator)](LICENSE)

</div>

## Start translating

1. Settings open in a new tab after installation. Pick your languages, then select **Grant access** for Google Web or add another translation service.
2. Head to the address bar with **Ctrl+L** on Windows/Linux or **Cmd+L** on macOS. Type `t`, then press **Space**.
3. Type a phrase and look for the translation in the address bar suggestions.

For example, `t fr Hello world` translates “Hello world” to French. Leave out `fr` to use your saved target language. You can also choose **Auto-detect** for the source language.

💡 To copy a finished translation, turn on **Enter to copy** in settings, allow clipboard access, and press **Enter** when the result is ready. There's more on shortcuts, browser differences, and provider setup in the [user guide](USAGE.md).

## Make it yours

- Switch languages for one phrase with a short code. Your saved defaults stay just as they are.
- Use Google Web or Lingva, connect a DeepL account, or add a managed or self-hosted LibreTranslate server.
- Give your DeepL and LibreTranslate setups their own names and choose the order to try them. If one can't translate, the next may receive the same text.

## Privacy you can understand

Your translation requests go directly to the providers you choose. Bar Translator doesn't collect usage analytics.

Your settings and API keys are stored on your device by default. If you choose **Sync**, your whole setup, including saved credentials, is shared through your browser account. The [privacy and storage guide](USAGE.md#permissions-and-privacy) has the details.

> [!WARNING]
> API keys, tokens, and other credentials are stored as plain text in your browser profile. Unauthorized access to that profile could expose them.

## Build from source

To try the code, you'll need Node.js 26 LTS (26.12.1 or later) and pnpm 12.26.0:

```bash
git clone https://github.com/oovz/bar-translator.git
cd bar-translator
pnpm install --frozen-lockfile
pnpm dev
```

See the [browser setup instructions](USAGE.md#browser-builds) to install a build and [CONTRIBUTING.md](CONTRIBUTING.md) for development and test commands.
