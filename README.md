# project-panca

## Shared plugin utilities

`panca-shared.js` holds the helpers that every `panca-*.js` plugin used to duplicate
(HTML escaping, JSON fetch, response unwrapping, style injection, plugin registration, formatting).
It exposes `window.PancaShared` and **must be loaded before any plugin file**:

```html
<script src="/plugins/panca-shared.js"></script>
<script src="/plugins/panca-music-v11.js"></script>
```

A plugin loaded without it throws a clear error naming the missing dependency.

| Helper | Purpose |
| --- | --- |
| `escapeHtml(v)` | Escape `& < > " '` for interpolation into HTML |
| `buildUrl(path, query)` | Append an encoded query string, skipping empty values |
| `fetchJson(path, {query, ...init})` | Fetch + JSON parse; throws `error`/`message`/`raw`/`HTTP <status>` |
| `postJson(path, body, options)` | `fetchJson` with `POST` and a JSON content type |
| `pickField(obj, keys, fallback)` | First non-empty value among `keys` |
| `pickNumber(obj, keys)` | First finite number among `keys`, else `null` |
| `toList(payload)` | Array from `payload` or its `data`/`result`/`results`/`items` (and nested `.items`) |
| `unwrap(payload)` | `payload.data` / `payload.result` / `payload` |
| `findMediaUrl(node)` | Recursively find the first http(s) media URL |
| `injectStyle(id, css)` | Insert a `<style>` once per id |
| `navigateHome()` | `showPage('home')` → `navigateTo('home')` → `location.hash` |
| `registerPlugin(plugin)` | Push into `window.PANCA_PLUGINS`, deduped by `id`/`name` |
| `formatDuration(seconds)` | `m:ss` |
| `formatNumber(value, options)` | `Intl.NumberFormat('en-US')`, `-` for empty |
| `textSetter(getRoot)` / `htmlSetter(getRoot)` | `(selector, value)` setters scoped to a root element |

## Run

```bash
npm install
npm start
```
