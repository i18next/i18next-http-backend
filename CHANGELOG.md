### 4.1.5

- fix: a namespace made only of dots and slashes (`./.`, `/`) is now refused too, as the lone `.` is since 4.1.4. It names no folder: with a template that has the namespace as a folder, `/locales/././en.json` is requested as `/locales/en.json`

### 4.1.4

- fix: a lone `.` is refused as a language or namespace, as i18next-locize-backend does. It names no language, and `/locales/./translation.json` is requested as `/locales/translation.json`, outside of the language folders. Codes and namespaces with a dot in them (`en_US.UTF-8`, `my.ns`) work as before

### 4.1.3

- fix: a language code with `@`, such as the POSIX codes `sr@latin` or `en_US.UTF-8@euro` that i18next 27 and the language detector accept, is requested again (`/locales/sr@latin/translation.json`). Since 3.0.5 it was refused and i18next fell back without a word. `@` stays refused where it would change the host or userinfo of the request, also in a template that writes `https:` without `//` ([#211](https://github.com/i18next/i18next-http-backend/issues/211))

### 4.1.2

- fix: with `reloadInterval` (on by default on a server), the timer kept its backend and the i18next instance behind it in memory for good, so a server creating an i18next instance per request (instead of one instance and clones) kept every one of them, and reloaded all of them every hour. The timer now holds the backend through a `WeakRef` and stops at its first tick after the instance is gone. A second `init()` of the same backend replaces its timer instead of adding one.
- chore: tests run against i18next 27.2.9; CI also on Node 26.

### 4.1.1

- fix(types): `create` declares its optional fifth parameter, the callback it calls with the errors and the responses of the requests to `addPath`. i18next 27.2.4 passes it to backends that set `callbackApi: true`.

### 4.1.0

- fix: when the callback of a `fetch` request throws (for example an i18next `loaded` listener or the callback of `init` or `loadNamespaces`), it is no longer called a second time with that error. i18next counted the read twice, marked the namespace that had loaded fine as failed, and read it again when the message looked like a network error. The error is now thrown on, as on the XHR path: an unhandled rejection, which ends a Node.js process unless you handle `unhandledRejection`. An error thrown while reading the response (an `alternateFetch` response without `text()`) still goes to the callback. i18next 27.2.0 made the same change in its backend connector. Thanks @SudeepGowda55 ([#207](https://github.com/i18next/i18next-http-backend/pull/207))

### 4.0.10

Security release. See advisory [GHSA-qh2f-jh77-hfwf](https://github.com/i18next/i18next-http-backend/security/advisories/GHSA-qh2f-jh77-hfwf).

- security: refuse a request URL whose scheme or authority (host, port, userinfo) differs from what the `loadPath` / `addPath` template gives when the `lng` and `ns` values are plain data. With a template that puts `{{ns}}` in the host, e.g. `https://{{ns}}.cdn.example.com/{{lng}}.json`, an `ns` value of `@evil.example/x` (`@` ends the userinfo, since 4.0.1) or `evil.example/x` (`/` ends the host, since 3.0.6) sent the request, with its `customHeaders`, to `evil.example`. `/` and `@` stay allowed in `ns` for nested and scoped namespaces such as `@org/pkg`, and they keep working in the path. The check runs for `read` and `create`, and for `loadPath` / `addPath` functions that return a template. It includes the 4.0.3 check for a leading `//`, which it replaces. The default `/locales/{{lng}}/{{ns}}.json` and other templates with the placeholders in the path were not affected. A value in the host may now only contain letters, digits and `-._~!*'()`.

### 4.0.9

- fix: with i18next 26.7.1 or later, `reloadInterval` reloads everything i18next loaded or tried to load through the backend: the current languages and the languages loaded for clones (one per request on a server), and it retries the bundles that failed. 4.0.8 passed the fallback and `preload` languages to i18next's `reloadResources()`, which skipped a bundle that had failed to load, so a language missing after an outage at startup stayed missing (the backend's own reload before 4.0.8 read it again). With older i18next nothing changes.

### 4.0.8

- fix: with i18next 26.7.0 or later, `create` gets its callback. i18next 26.7.0 deprecates guessing the calling convention of a backend from the number of parameters of its methods; the backend now declares it with `callbackApi`, so i18next calls `read` and `create` with a callback (and passes `create` its options), and debug mode no longer logs the deprecation notice. Older i18next versions ignore it. `create(languages, namespace, key, fallbackValue, callback)` has five parameters, the number i18next reserved for the form without a callback, so i18next passed its options object as `callback`, and with a refused `lng` or `ns` value `create` called that object (a `TypeError` that i18next swallowed).
- `reloadInterval` reloads through `services.utils.reloadResources` with i18next 26.7.0 or later (with i18next's retries and the `loaded` event) instead of calling i18next's internal backend connector. It reloads the same languages as before: the fallback and `preload` languages. With older i18next nothing changes.

### 4.0.7

- fix: `queryStringParams` are now added before a `#fragment` in `loadPath` / `addPath`. They were appended after it, and as the fragment is never sent, the server did not get them: with `queryStringParams: { v: '1.2.3' }`, `/locales/en/ns.json?a=1#x` now requests `/locales/en/ns.json?a=1&v=1.2.3` instead of `/locales/en/ns.json?a=1`. URLs without a fragment are unchanged. Thanks @lprnmns ([#204](https://github.com/i18next/i18next-http-backend/pull/204))

### 4.0.6

- fix: when `XMLHttpRequest` throws synchronously (`open()` with an invalid URL, `setRequestHeader()` with an invalid `customHeaders` name, `send()`), the error is now passed to the callback. It was only logged with `console.log`, so the load never finished and i18next `init()` did not resolve. Now i18next takes its usual failed-load path. The XHR path is used when no `fetch` is available and for `file:` URLs. An XHR that completes inside `send()` (some polyfills and fake XHRs) is not called back a second time when its callback throws. Thanks @lprnmns ([#203](https://github.com/i18next/i18next-http-backend/pull/203))

### 4.0.5

- fix: a `loadPath` function whose promise rejects now reports the error to i18next. The read callback was never called, so `init()` / `loadNamespaces()` never settled (a react-i18next Suspense fallback stayed up for good) and in Node the unhandled rejection ended the process. i18next now takes its usual failed-load path (`failedLoading` event, "loading namespace ... failed" log) and `init()` resolves. The error is passed on without retry, like the other non-network errors. Thanks @nk-batman21 ([#201](https://github.com/i18next/i18next-http-backend/pull/201))

### 4.0.4

Security release. See advisory [GHSA-3cmx-xjww-583x](https://github.com/i18next/i18next-http-backend/security/advisories/GHSA-3cmx-xjww-583x).

- security: also reject `&`, `=` and `;` in `lng` and `ns` values. With a query-shaped `loadPath` / `addPath` template such as `/locales/resources.json?lng={{lng}}&ns={{ns}}` (the multiload shape the README documents), a value like `de&ns=private&admin=true` added or overrode query parameters on the request (HTTP parameter pollution). The 3.0.5 fix only rejected `?`, which covers the path position. The default `/locales/{{lng}}/{{ns}}.json` and other path-only templates were not affected. No language code or usable namespace name contains these characters, and `+`-joined multiload values such as `de+en` keep working.

### 4.0.3

Security release. See advisory [GHSA-9jhj-wvmw-cfx5](https://github.com/i18next/i18next-http-backend/security/advisories/GHSA-9jhj-wvmw-cfx5).

- security: refuse a request URL that starts with `//` (or `\`) when the `loadPath` / `addPath` template does not. With a template that puts `{{ns}}` directly after a leading `/` (e.g. `/{{ns}}/{{lng}}.json`), an `ns` value of `/evil.example` passed the per-value checks, because a single `/` is allowed for nested namespaces, but it joined the template's own `/` into `//evil.example/en.json`, a protocol-relative URL that browsers send to another origin. The 4.0.2 `//` check looked at the value only, so it missed this. The interpolated URL is now checked as a whole. The default `/locales/{{lng}}/{{ns}}.json`, templates with an origin, and protocol-relative CDN templates such as `//cdn.example/{{lng}}/{{ns}}.json` are not affected and keep working.

### 4.0.2

Security release. See advisory [GHSA-xvq9-wjp8-hwqf](https://github.com/i18next/i18next-http-backend/security/advisories/GHSA-xvq9-wjp8-hwqf).

- security: also reject `:` in `lng` and `ns` values, and `//` in `ns` values. With a `loadPath` / `addPath` template that *starts* with the placeholder (e.g. `{{lng}}/{{ns}}.json` — no origin and no leading `/`), a value such as `http:127.0.0.1:8080` was interpolated into an absolute URL and the request left the intended origin (SSRF / URL injection). The default `/locales/{{lng}}/{{ns}}.json` and every template with a leading path or origin were not affected, because a colon inside a path segment has no structural meaning there. No BCP-47 language code contains `:`, and `:` is i18next's default `nsSeparator`, so no usable namespace name does either — the tightened check has no legitimate collateral.

### 4.0.1

- fix: allow `@` in `ns` values so scoped-package-style namespace names such as `@organization/package-name` fetch correctly again ([#191](https://github.com/i18next/i18next-http-backend/issues/191)). 3.0.6 relaxed the `ns` check for `/` but left `@` in the shared denylist. In the URL path position `@` is a plain RFC 3986 pchar with no structural meaning; it stays blocked for `lng`, where it marks the userinfo/authority boundary. Every other pattern from the 3.0.5 advisory (`..`, `\`, `%`, `?`, `#`, whitespace, control chars, prototype keys, oversized inputs) remains blocked for both keys.

### 4.0.0

- BREAKING: drop `cross-fetch` dependency. `i18next-http-backend` now requires a host-provided `fetch`. This is available in Node ≥ 18 (stable since Node 21), all modern browsers, Deno, and Bun. For runtimes without native `fetch`, install a ponyfill yourself and inject it via `options.alternateFetch`, or stay on v3.x.
- BREAKING: minimum Node version is now 18 (`engines.node = ">=18"`).
- chore: simplified environment detection in `lib/request.js` — uses `globalThis` (with `global` / `window` fallbacks for legacy embedded runtimes) instead of separate `global.*` / `window.*` branches per API. XHR / ActiveXObject are still picked up if the host provides them, but no longer polyfilled.
- chore: declared `"sideEffects": false` for better tree-shaking by downstream bundlers.
- build: replaced babel + browserify + uglify-js with [`tsdown`](https://tsdown.dev) (rolldown + oxc). One config produces ESM, CJS, and the IIFE browser bundles. Drops `@babel/cli`, `@babel/core`, `@babel/preset-env`, `babel-plugin-add-module-exports`, `browserify`, `uglify-js`, the `fixcjs` rewrite hack, and the `--ignore cross-fetch` browserify flag. Side benefit: minified browser bundle shrinks from ~13 KB to ~6.8 KB (oxc minifier + no babel runtime helpers).
- build: ESM and CJS outputs are now bundled into a single `index.js` per format (previously one file per `lib/*.js` module). The package's `exports` map is unchanged, so this is invisible to consumers using documented entry points.
- lint: replaced `eslint-config-standard` (+ five plugins) with [`neostandard`](https://github.com/neostandard/neostandard) and migrated to ESLint 9 flat config (`eslint.config.mjs`). Removed deprecated `tslint` and `dtslint` — `test:typescript` now runs `tsc --noEmit` plus `tsd`.
- chore: tightened `.npmignore` — published tarball no longer includes the source `lib/`, the build configs (`tsdown.config.ts`, `eslint.config.mjs`, `tsconfig.json`), or the root `index.js` re-export shim. Drops from 21.3 KB → ~17 KB packed.
- docs: `alternateFetch` is now documented in the README options block as the supported escape hatch for fetch ponyfills, test mocking, and request interception. v4 migration note added to "Getting started".

### 3.0.6

- fix: allow forward slashes in `ns` values so nested namespace names (mapping to URL layouts such as `/locales/en/a/b.json`) fetch correctly again. 3.0.5's security fix applied the same strict URL-segment check to both `lng` and `ns`, which was correct for `lng` (no BCP-47 shape contains `/`) but over-strict for `ns` — nested namespaces containing `/` were never officially supported, but the behaviour fell out of the implicit string-substitution semantics of `loadPath` and is common enough in the wild to be worth accommodating. `isSafeUrlSegment` is now split into `isSafeLangUrlSegment` (strict — still rejects `/`) and `isSafeNsUrlSegment` (loose — allows `/` but still rejects `..`, `\`, URL-structure characters, control chars, prototype keys, and oversized inputs). `isSafeUrlSegment` is kept as a backwards-compatible alias for the strict check. The 3.0.5 security fix remains in force for every concrete attack pattern from the original advisory.

### 3.0.5

Security release — all issues found via an internal audit. See published advisory [GHSA-q89c-q3h5-w34g](https://github.com/i18next/i18next-http-backend/security/advisories/GHSA-q89c-q3h5-w34g).

- security: refuse to build request URLs when `lng` or `ns` values contain path-traversal, URL-structure (`?`, `#`, `%`, `@`, whitespace), path separators, control characters, prototype keys, or exceed 128 chars. Prevents path traversal / SSRF / URL injection via attacker-controlled language-code values. `isSafeUrlSegment` is permissive for legitimate i18next language codes (any BCP-47-like shape, underscores, hyphens, dots, `+`-joined multi-language requests) ([GHSA-q89c-q3h5-w34g](https://github.com/i18next/i18next-http-backend/security/advisories/GHSA-q89c-q3h5-w34g))
- security: per-instance `omitFetchOptions` — the fetch-options-stripping fallback is now scoped to a single backend instance via `options._omitFetchOptions` instead of a module-level boolean. One instance hitting a "not implemented" fetch error no longer permanently strips `requestOptions` (including `credentials`, `mode`, `cache`) from every other backend instance in the same process
- security: strip CR/LF/NUL and other C0/C1 control characters from `lng`/`ns` / URL values before they appear in error-callback strings (CWE-117 log forging)
- security: redact `user:password` credentials from URLs before including them in error-callback strings — prevents leaking basic-auth credentials embedded in `loadPath` / `addPath`
- security: iterate own enumerable keys only (`Object.keys` + prototype-key guard) in `addQueryString` and in the `customHeaders` loop in XHR mode — prevents prototype-pollution amplification into the URL and request headers
- chore: ignore `.env*` and `*.pem`/`*.key` files in `.gitignore`

### 3.0.4

- use own interpolation function for loadPath and addPath instead of relying on i18next's interpolator [i18next#2420](https://github.com/i18next/i18next/issues/2420) — this means only `{{lng}}` and `{{ns}}` placeholders are supported; custom interpolation prefix/suffix from i18next config no longer applies to backend paths

### 3.0.2

- optimize fetchApi selector

### 3.0.1

- try to get rid of top-level await

### 3.0.0

- fix for Deno 2 and removal of unnecessary .cjs file
- for esm build environments not supporting top-level await, you should import the `i18next-http-backend/cjs` export or stay at v2.6.2 or v2.7.1

### 2.7.3

- optimize fetchApi selector [backported]

### 2.7.1

- same as 2.6.2

### 2.7.0

- deprecated, same as v3.0.0

### 2.6.2

- improve network error detection across browsers [152](https://github.com/i18next/i18next-http-backend/pull/152)

### 2.6.1

- optimize "Failed to fetch" retry case [147](https://github.com/i18next/i18next-http-backend/issues/147)

### 2.6.0

- fix "Failed to fetch" retry case [147](https://github.com/i18next/i18next-http-backend/issues/147)

### 2.5.2

- dereference timers in node.js so that the process may exit when finished [139](https://github.com/i18next/i18next-http-backend/pull/139)

### 2.5.1

- fix: remove typeof window.document === 'undefined' check which deopt bundle optimization [137](https://github.com/i18next/i18next-http-backend/pull/137)

### 2.5.0

- added fetch interceptor to the Backend Options [133](https://github.com/i18next/i18next-http-backend/pull/133)

### 2.4.3

- fix: overriding options

### 2.4.2

- fix: mjs typings export

### 2.4.1

- fix: separate cjs and mjs typings

### 2.3.1

- fix for browser usage

### 2.3.0

- update deps

### 2.2.2

- hack for debug mode in react-native

### 2.2.1

- fix for types moduleResolution "node16"

### 2.2.0

- parseLoadPayload for POST request [110](https://github.com/i18next/i18next-http-backend/pull/110)

### 2.1.1

- regression fix for saveMissing signature [1890](https://github.com/i18next/i18next/issues/1890)

### 2.1.0

- typescript: export the backend options type [105](https://github.com/i18next/i18next-http-backend/pull/105)

### 2.0.2

- typescript: static type prop

### 2.0.1

- fix if url starts with file:// [100](https://github.com/i18next/i18next-http-backend/issues/100)

### 2.0.0

- typescript: update for major i18next version

