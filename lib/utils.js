const arr = []
const each = arr.forEach
const slice = arr.slice

const UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype']

export function defaults (obj) {
  each.call(slice.call(arguments, 1), (source) => {
    if (source) {
      for (const prop of Object.keys(source)) {
        if (UNSAFE_KEYS.indexOf(prop) > -1) continue
        if (obj[prop] === undefined) obj[prop] = source[prop]
      }
    }
  })
  return obj
}

// Shared denylist: the patterns that are always unsafe to interpolate into a
// URL, regardless of whether the value is a language code or a namespace
// name. Blocks directory escape (`..`), values of only dots and slashes,
// Windows path separators (`\`), URL-structure characters that would terminate
// the path (`?`, `#`, `%`, whitespace), scheme delimiters (`:`), query separators (`&`, `=`, `;`),
// control characters, prototype keys, empty strings, and oversized inputs.
// What differs per key is whether `/` is allowed, see the two per-key
// helpers below.
function isSafeUrlSegmentBase (v) {
  if (typeof v !== 'string') return false
  if (v.length === 0 || v.length > 128) return false
  if (UNSAFE_KEYS.indexOf(v) > -1) return false
  // only dots and slashes names no folder: `/locales/./ns.json` is `/locales/ns.json`
  if (/^[./]+$/.test(v) || v.indexOf('..') > -1) return false
  if (v.indexOf('\\') > -1) return false
  // Block characters that would terminate/restructure the URL:
  // `?` (starts query), `#` (starts fragment), `%` (percent-encoded bypass
  // of `..`/`/` via `%2E%2E`/`%2F`), space (ambiguous), `:` (scheme
  // delimiter — when the template starts with the placeholder, e.g.
  // `{{lng}}/{{ns}}.json`, a value like `http:127.0.0.1:8080` turns the
  // whole URL absolute and redirects the request to another origin; see
  // GHSA-xvq9-wjp8-hwqf). No language code and no usable i18next namespace
  // (`:` is the default `nsSeparator`) contains a colon. `&`, `=` and `;`
  // separate query parameters: with a query-shaped template such as
  // `/locales/resources.json?lng={{lng}}&ns={{ns}}`, a value like
  // `de&ns=private` would add or override parameters (GHSA-3cmx-xjww-583x).
  if (/[?#%:&=;\s]/.test(v)) return false
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1F\x7F]/.test(v)) return false
  return true
}

// Strict, also rejects `/`. Applied to `lng`: no language code contains `/`.
// `@` is allowed: i18next 27, the language detector and
// i18next-http-middleware accept POSIX codes such as `sr@latin` and
// `en_US.UTF-8@euro` (#211). In the path position `@` is a plain RFC 3986
// pchar; a template that puts `{{lng}}` in the host is covered by
// `interpolateUrl`, which refuses a value that changes the scheme or authority.
export function isSafeLangUrlSegment (v) {
  if (!isSafeUrlSegmentBase(v)) return false
  if (v.indexOf('/') > -1) return false
  return true
}

// Loose — allows `/` and `@`. Applied to `ns`:
// nested namespace names like `a/b` that map to subfolder URL layouts
// (`/locales/en/a/b.json`) and scoped-package-style names like
// `@org/package-name` are documented/common i18next patterns and were
// rejected in 3.0.5 as an unintended regression. In the URL path position
// both characters are plain RFC 3986 pchars with no structural meaning; a
// template that puts `{{ns}}` in the host is covered by `interpolateUrl`,
// which refuses a value that changes the scheme or authority.
// Directory escape is still prevented — `..` is still blocked, `\` is
// still blocked, URL-structure characters are still blocked — so the
// security fix remains in force for every concrete attack pattern from
// the original advisory.
export function isSafeNsUrlSegment (v) {
  if (!isSafeUrlSegmentBase(v)) return false
  // `//` is never a legitimate nested-namespace shape, and when the template
  // starts with `{{ns}}` a value like `//evil.example/x` becomes a
  // protocol-relative URL that browsers resolve to a foreign origin.
  if (v.indexOf('//') > -1) return false
  return true
}

// Backwards-compatible alias for the strict check. Kept because 3.0.5
// exported this symbol; external callers (if any) get the pre-fix behaviour.
export const isSafeUrlSegment = isSafeLangUrlSegment

// Per-interpolation-key routing: `lng` gets strict, `ns` gets loose.
// Unknown keys fall back to strict (fail-closed).
const SAFETY_CHECK_BY_KEY = {
  lng: isSafeLangUrlSegment,
  ns: isSafeNsUrlSegment
}

// Strip control characters (CR/LF/NUL/C0/C1) from a string so it cannot
// inject fake log lines when concatenated into an error message (CWE-117).
export function sanitizeLogValue (v) {
  if (typeof v !== 'string') return v
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\r\n\x00-\x1F\x7F]/g, ' ')
}

// Redact user:password credentials from a URL-like string before logging.
// Handles both full URLs and malformed ones — on parse failure, falls back
// to a regex that matches the userinfo portion of the authority.
export function redactUrlCredentials (u) {
  if (typeof u !== 'string' || u.length === 0) return u
  try {
    const parsed = new URL(u)
    if (parsed.username || parsed.password) {
      parsed.username = ''
      parsed.password = ''
      return parsed.toString()
    }
    return u
  } catch (e) {
    return u.replace(/(\/\/)[^/@\s]+@/g, '$1')
  }
}

export function hasXMLHttpRequest () {
  return (typeof XMLHttpRequest === 'function' || typeof XMLHttpRequest === 'object')
}

/**
 * Determine whether the given `maybePromise` is a Promise.
 *
 * @param {*} maybePromise
 *
 * @returns {Boolean}
 */
function isPromise (maybePromise) {
  return !!maybePromise && typeof maybePromise.then === 'function'
}

/**
 * Convert any value to a Promise than will resolve to this value.
 *
 * @param {*} maybePromise
 *
 * @returns {Promise}
 */
export function makePromise (maybePromise) {
  if (isPromise(maybePromise)) {
    return maybePromise
  }

  return Promise.resolve(maybePromise)
}

const interpolationRegexp = /\{\{(.+?)\}\}/g
export function interpolate (str, data) {
  return str.replace(interpolationRegexp, (match, key) => {
    const k = key.trim()
    if (UNSAFE_KEYS.indexOf(k) > -1) return match
    const value = data[k]
    return value != null ? value : match
  })
}

// The scheme and authority (`https://user@host:port`) at the start of a URL
// or relative reference (RFC 3986, appendix B), with `\` counted as `/` as
// browsers do for http(s) URLs. This part decides where the request goes.
// After a special scheme (http, https, ws, wss, ftp) a URL parser reads the
// authority with any number of slashes, also none: `https:cdn.example.com/x`
// goes to cdn.example.com, so that counts as the authority as well.
const URL_SCHEME_AND_AUTHORITY = /^(?:(?:https?|wss?|ftp):[/\\]*[^/\\?#]*|([^:/\\?#]+:)?([/\\]{2}[^/\\?#]*)?)/i

// URL-specific variant: reject values that fail the URL-segment safety
// check. Returns `null` if any substitution is unsafe — callers should bail
// out cleanly rather than issue the request. For multi-value joins
// (`en+de`), validates each `+`-separated segment independently.
export function interpolateUrl (str, data) {
  let unsafe = false
  const fill = (encode) => str.replace(interpolationRegexp, (match, key) => {
    const k = key.trim()
    if (UNSAFE_KEYS.indexOf(k) > -1) return match
    const value = data[k]
    if (value == null) return match
    const check = SAFETY_CHECK_BY_KEY[k] || isSafeLangUrlSegment // fail-closed on unknown keys
    const segments = String(value).split('+')
    for (const seg of segments) {
      if (!check(seg)) {
        unsafe = true
        return match
      }
    }
    return encode(segments.join('+'))
  })
  const result = fill(v => v)
  if (unsafe) return null
  // The per-value checks cannot see where the template puts the value. In
  // the path, `/` and `@` are plain characters (nested and scoped namespaces
  // such as `@org/pkg`), but in the host they move the request elsewhere:
  // with `https://{{ns}}.cdn.example.com/{{lng}}.json`, an ns of
  // `@evil.example/x` or `evil.example/x` sends it to `evil.example`
  // (GHSA-qh2f-jh77-hfwf), and with `/{{ns}}/{{lng}}.json`, an ns of
  // `/evil.example` yields the protocol-relative `//evil.example/en.json`
  // (GHSA-9jhj-wvmw-cfx5). So the result must keep the scheme and authority
  // the template gets with the same values percent-encoded, i.e. as plain data.
  // A value in the host may therefore only hold letters, digits and `-._~!*'()`.
  const asData = fill(encodeURIComponent)
  if (result.match(URL_SCHEME_AND_AUTHORITY)[0] !== asData.match(URL_SCHEME_AND_AUTHORITY)[0]) return null
  return result
}
