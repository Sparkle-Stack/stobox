# Sparkle Novel Source Handbook

[简体中文](Guide.zh-CN.md) · [Bilingual offline reader](index.html)

**Local imports and API reference** · 2026-12-19 · Client snapshot `26717469` · Format 1 · Module 2 · Result 1

Build a JS source that turns authorized site data into searchable, browsable and readable books in Sparkle. This handbook includes working files, function signatures, field limits, parsing recipes and packaging instructions.

> Start with 01–02 and implement the four operations in 03–06. For websites see 07–09, for JSON packaging see 12, for troubleshooting see 13, and for the AI brief see 14.

| Authoring and models | Requests and tools |
| --- | --- |
| [01 · Import a source and read a chapter](#s01) | [08 · HTTP requests and responses](#s08) |
| [02 · Two file formats and three declarations](#s02) | [09 · Writing HTML and JSON rules](#s09) |
| [03 · Search and pagination](#s03) | [10 · Host capabilities, state and storage](#s10) |
| [04 · Book fields and detail](#s04) | [11 · Encoding, compression and binary helpers](#s11) |
| [05 · Volumes and the complete catalog](#s05) | [12 · JSON packages and a local packer](#s12) |
| [06 · Chapter text, preload, downloads and illustrations](#s06) | [13 · Updates, caching and troubleshooting](#s13) |
| [07 · Network policy](#s07) | [14 · A brief for an AI source author](#s14) |

<a id="s01"></a>

## 01 · Import a source and read a chapter

**Trying it out?** Pick a file below. **Writing a source?** Run Lantern first, then adapt the page rules in Harbor. **Working with an AI?** Supply this document and the task brief in section 14.

| File | What it demonstrates | Query and expected result |
| --- | --- | --- |
| [Lantern JS](examples/lantern.sparkle.js) | Working script, cursor, volumes and download flag | Search `Lantern` or `纸灯`. One book per page, two pages |
| [Lantern JSON](examples/lantern.sparkle.json) | Full module and checksum | Same ID and version as the JS file. Pick either one |
| [Harbor JS](examples/harbor.sparkle.js) | HTML selectors, field mapping and a split chapter | Search `Harbor` or `港湾`. One book, two volumes. Chapter one joins two pages |

1. Extract the kit and sign in to Sparkle. Open **Novels → Settings → Import sources (导入书源) → Source manager (书源管理) → +** in the top right. Select a `.js` or `.json` file. Keep the ZIP, HTML reader and handbook out of the selection.
2. Check that the source is enabled. Return to novel search, select the source and try the query. Open the book, check the table of contents, then read both chapters.
3. Lantern chapter one contains “The boat reached the shore.” Harbor chapter one contains “Fog rolled in.” followed by “A bell rang.” Both demos should return a valid empty page for `no-match`.
4. Both demos carry their own books and pages. The scripts make no live site requests. The app may still synchronize the signed-in account. Import files only from trusted authors. Both file formats execute scripts.

**File selection**　The in-app pickers on Android and Windows support multiple files. Files are processed in selection order. One failed file leaves other successful imports in place. External “Open with” handles `.js` sources. Use the in-app picker for generic `.json` files. The Favorites picker handles local books in EPUB, TXT and CBZ.

### A complete JS file

Save the entire block as UTF-8 `lantern.sparkle.js` without the Markdown fences. The two books are fictional. The array index is a teaching cursor. For a real site, follow its pagination contract.

```js
/* @sparkle-novel-source
{
  "formatVersion": 1,
  "source": {
    "id": "local.guide.lantern",
    "label": "纸灯 · Lantern",
    "description": "离线示例 / Offline demo · Search: Lantern",
    "version": 1,
    "capabilities": ["search", "detail", "catalog", "chapter-text", "download"],
    "requiredHostCapabilities": ["novel.contract.v1"]
  },
  "networkPolicy": {
    "allowedMethods": ["GET"],
    "allowedRoutes": [{"method": "GET", "path": "/unused"}]
  }
}
*/
const manifest = {
  sourceId: "local.guide.lantern", label: "纸灯 · Lantern",
  domain: "novel", protocolVersion: 2, resultProtocolVersion: 1,
  capabilities: ["search", "detail", "catalog", "chapter-text"],
  requiredHostCapabilities: ["novel.contract.v1"]
}
const sourceId = manifest.sourceId
const books = [
  {sourceId, bookId: "b1", title: "纸灯 · Lantern I", author: "林 / Lin", status: "完结"},
  {sourceId, bookId: "b2", title: "纸灯 · Lantern II", author: "林 / Lin", status: "连载"}
]
function lookup(bookId) {
  const book = books.find(b => b.bookId === bookId)
  if (!book) throw new Error("Unknown book")
  return book
}
async function search(ctx, {query, page, cursor}) {
  const hits = books.filter(b => b.title.toLowerCase().includes(query.toLowerCase()))
  const offset = page - 1
  if (cursor != null && cursor !== String(offset)) throw new Error("Bad cursor")
  const hasMore = page < hits.length
  return {sourceId, query, page, items: hits.slice(offset, offset + 1),
          hasMore, nextCursor: hasMore ? String(page) : null, totalCount: hits.length}
}
async function detail(ctx, {bookId}) {
  const b = lookup(bookId)
  return {...b, categories: ["短篇 / Short fiction"], latestChapterTitle: "桥 / Bridge",
          description: b.bookId === "b1" ? "灯亮了。 / A light comes on." : "灯归来。 / The light returns."}
}
async function catalog(ctx, {bookId}) {
  lookup(bookId)
  return {sourceId, bookId, chapters: [
    {chapterId: "c1", title: "渡口 / Ferry", volume: "I", order: 0},
    {chapterId: "c2", title: "桥 / Bridge", volume: "II", order: 1}
  ]}
}
async function chapter(ctx, {bookId, chapterId, title, purpose}) {
  const b = lookup(bookId)
  const lines = chapterId === "c1" ? ["船靠岸了。", "The boat reached the shore."]
              : chapterId === "c2" ? ["桥上亮起一盏纸灯。", "A lantern lit the bridge."]
              : null
  if (!lines) throw new Error("Unknown chapter")
  return {sourceId, bookId, chapterId, title, paragraphs: [b.title, ...lines], images: []}
}
```

### Make it your own

Copy the file. Replace both `source.id` in the header and `manifest.sourceId` in the script with your stable ID. Update the labels together. Keep all four functions and their output shapes. Replace the embedded records with site requests and parsing. Start with search and detail, then add the catalog and chapter text. Each operation must work independently because a reader can open a chapter directly from history.

<a id="s02"></a>

## 02 · Two file formats and three declarations

A JS source starts with a declaration comment followed by JavaScript. A JSON package stores that script in the `module.sourceCode` string. Both run in QuickJS. The importer reads one Sparkle object per file. Legado-style `ruleSearch` objects, XPath rule sets, arrays of sources and subscription URLs require conversion.

| Location | JS file | JSON file |
| --- | --- | --- |
| Root | Comment contains `formatVersion: 1`, `source`, `networkPolicy` and optional `credentials` | Root object contains `formatVersion: 1`, `source` and `module` |
| Listing and flags | `source` | `source` |
| Execution module | Built and hashed on import | Supplied as `module` with policy and configuration, see section 12 |
| Runtime declaration | `const manifest = …` in the code | `manifest` inside `module.sourceCode` |

**File boundaries**　Use a nonblank filename ending in `.js` or `.json`, 1–1,048,576 bytes of strict UTF-8. A leading BOM and whitespace are accepted. The JS file must start with `/* @sparkle-novel-source` after that prefix. The first closing `*/` must start at index 65,536 or earlier. Use strict JSON inside the comment with double quotes, no trailing commas, nested comments or embedded closing markers. The script itself must be 1–524,288 UTF-8 bytes.

### source · Manager metadata

| Field | Type and default | Authoring rule |
| --- | --- | --- |
| `id` | string · required | `^[a-z0-9][a-z0-9._-]{0,63}$`. Use a stable namespace such as `local.mai.library` |
| `label` | string · required | Nonblank, up to 80 UTF-16 units. Unicode is fine |
| `version` | integer · required | Positive Long. Start at 1 and increment. Avoid `"1.0"` |
| `description` / `icon` | string · `""` | Length ≤ 500 / 2,048 respectively. A sample query helps. Icon is a compatibility field |
| `executionMode` / `protocolVersion` | `"client-js"` / `1` | Defaults are valid. Explicit values must match |
| `capabilities` | string[] · `[]` | List all four core capabilities. Add `download` here for offline downloads |
| `requiredHostCapabilities` | string[] · `[]` | Declare actual dependencies. Include `novel.contract.v1` by convention. Must match the module as a set |
| `sortOrder` | Int · `0` | Saved user order takes precedence |
| `enabled` / `available` / `hidden` / `isLocal` | boolean | Managed by the importer and account preferences. Omit them |

### manifest · Script contract

```js
const manifest = {
  sourceId: "local.mai.library",
  label: "Example Library",
  domain: "novel",
  protocolVersion: 2,
  resultProtocolVersion: 1,
  capabilities: ["search", "detail", "catalog", "chapter-text"],
  requiredHostCapabilities: ["novel.contract.v1", "http.generic.v1", "html.generic.v1"]
}
```

- Match `source.id`, `module.sourceId`, `manifest.sourceId` and every returned `sourceId` exactly. Keep labels and host dependencies aligned. `manifest.label` must be a nonempty string.
- `source.protocolVersion` is **1**. Both `manifest` and `module` use `protocolVersion` **2** and result protocol **1**. Increment only your release `version`.
- `module.capabilities` must contain exactly the four core entries, once each. `manifest.capabilities` requires all four and may also contain `download`. The download gate reads `source.capabilities`. Downloads call `chapter`. There is no separate `download()`.
- Define `async function search(ctx, input)`, `detail`, `catalog` and `chapter` at top level. Validation checks function names. Plain declarations suffice without `module.exports`. Keep top-level work to declarations and pure computation. Validation runs without `ctx`.
- Recommendations, rankings, trending terms and discovery use dedicated host paths. Local sources need four functions. Adding `recommendations` to the module capability list fails validation and cannot take over those screens.

<a id="s03"></a>

## 03 · Search and pagination

`async function search(ctx, input) → Promise<SearchResult>`

**All four operations**　The host supplies the context `ctx` and a plain object `input`. Return a JSON-serializable object directly with `return {…}`. Avoid pre-serialized strings, bare arrays, `undefined`, cycles and `BigInt` values. The serialized result is limited to 8 MiB. String lengths count UTF-16 units unless a byte limit is specified.

### First request and response

```json
{"query":"Lantern","page":1}
```

```json
{
  "sourceId": "local.guide.lantern",
  "query": "Lantern",
  "page": 1,
  "items": [
    {"sourceId":"local.guide.lantern","bookId":"b1","title":"纸灯 · Lantern I","author":"林 / Lin","status":"完结"}
  ],
  "hasMore": true,
  "nextCursor": "1",
  "totalCount": 2
}
```

| Direction and field | Type | Contract |
| --- | --- | --- |
| `input.query` | string | Trimmed upstream, nonblank, ≤ 200. Transform for the site if needed and echo the original input |
| `input.page` | Int | 1–10,000. Convert to zero-based only when addressing a zero-based site |
| `input.cursor` | string? | Cursor from the last page. Usually absent on first load |
| `sourceId` / `query` / `page` | string / string / Int | Return the source ID and exact input query and page. Omitted page defaults to 1 and fails on later pages |
| `items` | Book[] · `[]` | 0–1,000 books before deduplication. Every item needs `sourceId`. See section 4 |
| `hasMore` | boolean · `false` | Use `true` only when the next page is available. Use a Boolean, never a string or 0/1 |
| `nextCursor` | string? · `null` | Carry forward the next token. Omit for page-only APIs |
| `totalCount` | Int? · `null` | Total matches for this query. Omit if unknown. A page length is rarely the total |

### Second page and termination

```json
{"query":"Lantern","page":2,"cursor":"1"}
```

```json
{
  "sourceId":"local.guide.lantern",
  "query":"Lantern",
  "page":2,
  "items":[{"sourceId":"local.guide.lantern","bookId":"b2","title":"纸灯 · Lantern II","author":"林 / Lin","status":"连载"}],
  "hasMore":false,
  "nextCursor":null,
  "totalCount":2
}
```

1. For numbered pages use a reliable next-page indicator or total. For cursor APIs pass the next token back to the client. Fetch the requested page only. Detect repeated tokens and loops.
2. Results are deduplicated within a page and across appended pages by `sourceId + ":" + bookId`. Stable IDs connect search, favorites and history. Avoid page numbers, list positions and titles as IDs.
3. Return `{sourceId, query, page, items: [], hasMore: false}` for confirmed zero matches. Throw a useful error for timeouts, rate limits, sign-in pages, unexpected layouts or missing required fields. This preserves the distinction between failure and an empty search.

<a id="s04"></a>

## 04 · Book fields and detail

`async function detail(ctx, input) → Promise<Book>`

Search `items[]` and detail share the same Book model. Return the fields already available during search. Detail must work from `bookId` alone. The host does not pass the previous title, URL or search record.

```json
{"bookId":"b1"}
```

```json
{
  "sourceId":"local.guide.lantern",
  "bookId":"b1",
  "title":"纸灯 · Lantern I",
  "author":"林 / Lin",
  "status":"完结",
  "categories":["短篇 / Short fiction"],
  "latestChapterTitle":"桥 / Bridge",
  "description":"灯亮了。 / A light comes on."
}
```

| Field | Type and default | Meaning |
| --- | --- | --- |
| `sourceId` | string · required | Exactly `manifest.sourceId` |
| `bookId` | string · required | Nonblank, ≤ 128. Echo the requested ID. Preserve leading zeros and read long numeric IDs as strings |
| `title` | string · required | Nonblank book title |
| `author` | string · `""` | Author display name |
| `cover` | string · `""` | Prefer absolute HTTPS URLs. In HTML use `img.attr("abs:src")` |
| `description` | string · `""` | Plain synopsis with meaningful line breaks |
| `status` | string · `""` | Display text such as `Ongoing` or `Completed`. Map from verified site fields. Leave unknown status blank |
| `categories` | string[] · `[]` | Genre or tag array such as `["Fantasy","Adventure"]`. The field is named `categories` |
| `wordCount` | Long? · `null` | Integer. Convert `12.5 万` to `125000`. Omit if unreliable |
| `latestChapterTitle` | string · `""` | Latest chapter title, separate from publication status |

`score` is transient in the book model. Local search and detail have no rating-display contract. Omit absent non-nullable optional fields or supply the correct default. Avoid `null` for string fields with empty-string defaults.

<a id="s05"></a>

## 05 · Volumes and the complete catalog

`async function catalog(ctx, input) → Promise<Catalog>`

```json
{"bookId":"b1"}
```

```json
{
  "sourceId":"local.guide.lantern",
  "bookId":"b1",
  "chapters":[
    {"chapterId":"c1","title":"渡口 / Ferry","volume":"I","order":0},
    {"chapterId":"c2","title":"桥 / Bridge","volume":"II","order":1}
  ]
}
```

| Field | Type and default | Contract |
| --- | --- | --- |
| `sourceId` / `bookId` | string · required | Current source and requested book ID |
| `chapters` | Chapter[] · required | 1–100,000 entries within the 8 MiB result limit. Return a flat list in reading order |
| `chapterId` | string · required | Nonblank, stable and unique within the book. Titles can repeat |
| `title` | string · required | Nonblank chapter title. Keep volume headings out of the chapter list |
| `volume` | string · `""` | Repeat the volume name on its chapters. Omit for ungrouped books |
| `order` | Int · `0` | Assign 0, 1, 2… across volumes after deduplication. Keep array order correct too |
| `locked` | boolean · `false` | Marks restricted chapters. The script must respect access controls |
| `wordCount` / `publishedAt` | Int? / string? · `null` | Chapter length and publication time. Omit unverified values |

**Paginated site catalogs**　The host sends only `bookId`. Join site pages in one call. Check the book on every page, track visited tokens and retain the first occurrence of each `chapterId`. For newest-first sites, restore reading order after merging, then assign `order`. Throw on cycles, missing pages or an exhausted budget to keep partial catalogs out of cache.

If chapter numbers restart at 1 in every volume, combine stable volume and chapter IDs into a string such as `v2-c1`. Decode it consistently in `chapter`.

<a id="s06"></a>

## 06 · Chapter text, preload, downloads and illustrations

`async function chapter(ctx, input) → Promise<Content>`

```json
{"bookId":"b1","chapterId":"c1","title":"渡口 / Ferry","purpose":"read"}
```

```json
{
  "sourceId":"local.guide.lantern",
  "bookId":"b1",
  "chapterId":"c1",
  "title":"渡口 / Ferry",
  "paragraphs":["纸灯 · Lantern I","船靠岸了。","The boat reached the shore."],
  "images":[]
}
```

| Field | Type | Contract |
| --- | --- | --- |
| `input.bookId` / `input.chapterId` / `input.title` | string | Book ID, chapter ID and catalog title. Volume and arbitrary metadata are absent |
| `input.purpose` | string | `read` for reading, `preload` for prefetch, `download` for offline use. Same output for each |
| `sourceId` / `bookId` / `chapterId` | string · required | Current source plus both requested IDs, matched exactly |
| `title` | string · required | Use `input.title` if the page omits a title |
| `paragraphs` | string[] · `[]` | One plain string per paragraph in reading order. Remove blank lines, ads, site notices and navigation |
| `images` | string[] · `[]` | Up to 4,096 HTTP(S) URLs. Image-only chapters may supply pictures alone |

After normalizing illustrations, paragraphs must be nonempty with a combined length of 1–2,000,000. Characters U+E000 through U+F8FF are rejected. The host also rejects known site failure messages such as “（内容加载失败，请刷新或更换浏览器）”. The host calculates `contentHash` and `ruleVersion`. Leave `imageReferer` and `imageRatios` to the client.

### Interleaving text and images

```json
{
  "sourceId":"local.mai.library",
  "bookId":"42",
  "chapterId":"a",
  "title":"Harbor",
  "paragraphs":["The fog lifted.","【插图 1】","A ship appeared."],
  "images":["https://library.example.invalid/art/1.jpg","/art/2.jpg"]
}
```

- Use the literal paragraph `【插图 1】` even in English. Keep one ASCII space and start numbering at 1. Valid unplaced images are appended in order, including the second picture above.
- The root of `networkPolicy.allowedOrigins[0]` resolves relative images and supplies their Referer. See section 7. Use absolute URLs without a base. Invalid addresses are skipped. Content still needs valid text or pictures. Cached URLs do not guarantee offline image files.
- For split chapters, verify that “next” stays within the chapter, require advancing part numbers and set a limit. Fail the whole chapter if a remaining part is missing. See `chapter` in `harbor.sparkle.js`. Its four-part limit is a sample choice.

<a id="s07"></a>

## 07 · Network policy

Place this object at `networkPolicy` in the JS header or `module.networkPolicy` in JSON. **Even an offline demo requires a valid method and route** to pass import. The policy below uses a reserved example domain. Narrow its paths to the site you are authorized to use.

```json
{
  "allowedOrigins":["https://library.example.invalid"],
  "allowedMethods":["GET","POST"],
  "allowedRoutes":[
    {"method":"GET","path":"/search"},
    {"method":"GET","path":"/books/","pathPrefix":true},
    {"method":"POST","path":"/api/search","contentType":"application/json"},
    {"method":"POST","path":"/form/search","contentType":"application/x-www-form-urlencoded"}
  ],
  "allowedHeaders":["Accept","Accept-Language"],
  "maxRequestBytes":524288,
  "maxResponseBytes":2097152,
  "maxRedirects":0
}
```

| Field | Constraints |
| --- | --- |
| `allowedMethods` | Nonempty array. GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS. Prefer uppercase |
| `allowedRoutes` | 1–256 routes. Each `method` must be declared. First matching method and path wins. Put specific paths before broad prefixes |
| `route.path` | 1–512, canonical encoded path starting with a single `/`. No query, fragment or surrounding spaces. Put parameters in `query` |
| `route.pathPrefix` | Defaults to `false` for exact matching. If `true`, end the path with `/`. `/books/` matches `/books/42` but excludes `/books` |
| `route.contentType` | Optional valid media type, ≤ 4,096. Actual type and parameters must match if set. Multipart compares type and subtype |
| `allowedHeaders` | Defaults to `[]`, up to 64. Declare every custom header, case-insensitive, 1–128 valid header-name characters. Values ≤ 4,096, printable ASCII or tab |
| `maxRequestBytes` | Request body 1–2,097,152 bytes, default 524,288 |
| `maxResponseBytes` | Response body 1–8,388,608 bytes, default 2,097,152. Applies to transfer and decompression |
| `maxRedirects` | 0–10, default 0. Following also requires `redirect: "follow"` on the request |
| `allowedCryptoOperations` / `allowedCryptoAlgorithms` | Default to `[]`. Configure only for the corresponding crypto API, see section 11 |

**Origin boundaries**　HTTP route checks compare methods and paths. `allowedHosts`, `allowedOrigins` and per-route `origin` do not block other hosts. `allowedOrigins[0]` also supplies the illustration base. Build URLs from a fixed HTTPS origin and validated IDs. Avoid requesting arbitrary URLs taken from results, chapter text or cursors.

**Reserved headers**　Scripts may neither declare nor send `Host`, `Content-Length`, `Transfer-Encoding`, `Connection`, `Upgrade`, `Proxy-Authorization`, `Proxy-Connection`, `Trailer` or `TE`.

<a id="s08"></a>

## 08 · HTTP requests and responses

`await ctx.http.request(options) → Response`

These fragments match the policy in section 7. The `.invalid` domain has no live data. Replace the origin, fields and paths with your authorized API. When a site may send HTML errors, request text, verify status and media type, then parse JSON.

### GET, JSON POST and form requests

```js
const base = "https://library.example.invalid"
async function getSearchPage(ctx, input) {
  const r = await ctx.http.request({
    url: base + "/search", method: "GET",
    query: {q: input.query, page: input.page},
    headers: {Accept: "text/html"},
    responseType: "text", redirect: "error", timeoutMs: 6000
  })
  if (r.status !== 200 || !r.bodyText.trim()) throw new Error("Search HTTP " + r.status)
  return ctx.html.parse(r.bodyText, r.url)
}
async function postSearch(ctx, input) {
  const r = await ctx.http.request({
    url: base + "/api/search", method: "POST",
    json: {keyword: input.query, page: input.page},
    headers: {Accept: "application/json"}, responseType: "text"
  })
  if (r.status !== 200) throw new Error("Search HTTP " + r.status)
  const type = (r.headers["content-type"]?.[0] || "").toLowerCase()
  if (!type.includes("json")) throw new Error("Expected JSON")
  const data = JSON.parse(r.bodyText)
  if (!Array.isArray(data.rows)) throw new Error("Missing rows")
  return data
}
async function formSearch(ctx, input) {
  const r = await ctx.http.request({
    url: base + "/form/search", method: "POST",
    form: [["q", input.query], ["page", String(input.page)]],
    responseType: "text"
  })
  if (r.status !== 200) throw new Error("Form HTTP " + r.status)
  return r.bodyText
}
```

### options · Request fields

| Field | Usage and limits |
| --- | --- |
| `url` | Required absolute HTTP(S) URL, ≤ 16,384 after query expansion. No username, password or fragment |
| `method` | Defaults to `GET`. Must match policy |
| `query` | Parameter object or pair array, encoded by the host. Names 1–128, values ≤ 4,096. Arrays allow repeated keys. Avoid double encoding |
| `headers` | Object or pair array. Values must be non-null and pass the header policy |
| `contentType` | Body media type. Must agree with an explicit `Content-Type` header. Prefer defaults for `json` and `form` |
| `responseType` | `"text"` by default, `"bytes"` for binary only, `"json"` runs `JSON.parse`. Empty or malformed JSON throws before the caller can inspect the response |
| `responseDecoding` | `"auto"` by default, handles gzip and deflate among supported encodings, up to four layers. `"none"` keeps wire bytes and defaults to identity |
| `charset` | Explicit charset name, 1–64 characters. Takes precedence over the response charset, with UTF-8 fallback |
| `redirect` | `"manual"` by default. `"error"` rejects supported redirects with Location. `"follow"` follows within the limit |
| `timeoutMs` | Per request including redirects. Defaults to 15,000 ms, clamped to 1,000–15,000 |

Each of `query`, `headers` and `form` allows up to 64 expanded pairs. For example `{tag:["a","b"]}` is equivalent to `[["tag","a"],["tag","b"]]`. Use scalar values such as strings, numbers and Booleans. GET and HEAD reject bodies. For other methods select at most one body representation.

| Body | Shape |
| --- | --- |
| `body` / `bodyBytes` / `bodyBase64` | `body` takes text or `Uint8Array`. `bodyBytes` is a byte alias. `bodyBase64` takes standard Base64 text. Raw bodies default to `application/octet-stream` |
| `json` | A JSON value serialized by the host. Default `application/json` |
| `form` | Object or pair array with 1–128 character names. Uses `application/x-www-form-urlencoded` |
| `multipart` | 1–64 parts shaped like `{name, filename?, contentType?, body?}`. May use `bodyBase64` instead of `body`. Names ≤ 128, filenames ≤ 512. No line breaks. Host generates boundaries |

### Response · Result fields

| Field | Meaning |
| --- | --- |
| `status` / `url` | Numeric status and final URL. 4xx and 5xx can yield response objects. Check status first |
| `bodyBytes` | `Uint8Array` containing the response bytes |
| `bodyText` / `bodyJson` | Text exists in text and json modes. Parsed data exists only in json mode |
| `headers` / `headerEntries` | Lowercase names map to string arrays, e.g. `r.headers["content-type"]?.[0]`. The latter preserves ordered name-value pairs |
| `redirects` / `decoded` | Number of followed redirects and automatic decompression flag |

Every followed 301, 302, 303, 307 or 308 hop is checked. POST on 301/302 and non-HEAD on 303 become GET. Cross-origin redirects drop custom headers and reject retained bodies. Stop or defer according to site policy on 401, 403, 429 or a verification page. Bound all retries.

<a id="s09"></a>

## 09 · Writing HTML and JSON rules

### Inspect a sample before choosing selectors

Collect redacted samples you are allowed to use. Include a successful search, a confirmed empty search, page two, detail, the full catalog, a regular chapter and a split chapter. Track book IDs, chapter IDs, page numbers and next-page indicators. For script-rendered sites, verify what actually exists in the raw response.

`ctx.html.parse(html, baseUrl = "")` returns a call-scoped Jsoup document. Use `r.url` as the base. It parses static HTML. The novel runtime supplies no browser page or `document.querySelector`.

| Node API | Return value |
| --- | --- |
| `node.select(css)` | Array of nodes or `[]`. Supports `map` and `filter` |
| `node.selectFirst(css)` | First match or `null`. Use `?.` on optional fields |
| `node.text()` / `node.ownText()` | Normalized descendant text or only direct text |
| `node.attr(name)` | Attribute string, usually `""` if absent. `abs:href` and `abs:src` resolve relative references |
| `node.tagName()` / `node.children()` | Tag name or immediate element children |
| `node.parent()` / `previousSibling()` / `nextSibling()` | Parent, previous or next element sibling, or `null` |
| `ctx.text.stripHtml(html)` | Extract plain text. Select paragraph nodes first to preserve paragraph boundaries |

Node handles expire after the operation. Never save them to `state` or `storage` for later use. HTML is limited to 8 MiB. The serialized bridge request is also limited to 8,388,608 characters. Base URLs and selectors are limited to 4,096 each, with at most 100,000 retained handles.

### Map one search row to a Book

```html
<article data-id="42">
  <h2>港湾 · Harbor</h2><i>沈 / Shen</i>
  <img src="/cover/42.jpg"><span class="state">完结</span>
</article>
```

```js
function readRows(ctx, html, pageUrl) {
  const doc = ctx.html.parse(html, pageUrl)
  const rows = doc.select("article[data-id]")
  if (!rows.length && !doc.selectFirst(".empty")) throw new Error("Unknown layout")
  return rows.map(row => {
    const bookId = row.attr("data-id").trim()
    const title = row.selectFirst("h2")?.text().trim()
    if (!bookId || bookId.length > 128 || !title) throw new Error("Bad book row")
    return {
      sourceId: manifest.sourceId, bookId, title,
      author: row.selectFirst("i")?.text() || "",
      cover: row.selectFirst("img")?.attr("abs:src") || "",
      status: row.selectFirst(".state")?.text() || ""
    }
  })
}
```

Select each complete row before its title, author or cover. A missing author will then affect only that book. For prose, use `main.select("p").map(p => p.text().trim()).filter(Boolean)` to avoid merging chapter text with page navigation.

### Map an upstream JSON API to search results

Suppose `postSearch` in section 8 returns the following site payload. `rows`, `name`, `finished` and `more` are sample-specific names. Replace them and their types with verified site data.

```json
{"rows":[{"id":"0042","name":"Harbor","finished":true}],"more":false}
```

```js
async function search(ctx, input) {
  const data = await postSearch(ctx, input)
  const sourceId = manifest.sourceId
  if (typeof data.more !== "boolean") throw new Error("Unknown pagination")
  const items = data.rows.map(b => {
    if (typeof b.id !== "string" || !b.id.trim() || b.id.length > 128 ||
        typeof b.name !== "string" || !b.name.trim()) throw new Error("Invalid book")
    const status = b.finished === true ? "完结" : b.finished === false ? "连载" : ""
    return {sourceId, bookId: b.id, title: b.name.trim(), status}
  })
  if (!items.length && data.more) throw new Error("Inconsistent page")
  return {sourceId, query: input.query, page: input.page, items,
          hasMore: data.more && input.page < 10000}
}
```

Replace the existing `search` function to avoid duplicate declarations. Use this mapping only if the site explicitly defines false as ongoing. If the site uses strings `"0"` and `"1"`, map them explicitly. `Boolean("0")` is true.

### Adapting the complete HTML example

In [Harbor JS](examples/harbor.sparkle.js), keep `DEMO = true` first. Replace `fixture()` with sanitized HTML. Adjust selectors in `search`, `detail`, `catalog` and `chapter` and verify their outputs. Then align `ORIGIN`, policy, routes, parameters and ID checks with the authorized site. Turn off demo mode and increment the version only after adapting the parser. A domain change alone is insufficient.

<a id="s10"></a>

## 10 · Host capabilities, state and storage

`ctx.hostCapabilities` is a read-only array of host capability names. Check optional support with `ctx.hostCapabilities.includes(name)`. Keep the three declarations of `requiredHostCapabilities` aligned and deduplicated, up to 32 entries each. Unsupported requirements can fail validation. Request only what you use.

| Name | Purpose |
| --- | --- |
| `novel.contract.v1` | Four-operation novel contract |
| `http.generic.v1` / `html.generic.v1` | HTTP and static HTML parsing |
| `http.any-origin.v1` | Describes cross-origin support. Method, route and header policies still apply |
| `state.session.v1` | Retains transient state across a failed engine recreation within the same process, owner, source and version |
| `storage.secure.v1` | Persistent storage scoped to the owner and source. Must be declared on the module |
| `crypto.generic.v1` / `compression.generic.v1` / `protobuf.generic.v1` | Host crypto, compression and Protobuf helpers |
| `captcha.ocr.v1` | Depends on an installed host recognizer. Omit from ordinary sources. Respect site access requirements |

### Methods, return values and scope

| Call | Result and limits |
| --- | --- |
| `ctx.clock.nowMillis()` | Current Unix time in milliseconds |
| `await ctx.clock.sleep(ms)` | 0–5,000 ms, counts toward the operation budget, resolves to `true` |
| `ctx.state.get(key)` | Synchronous string lookup. Missing key returns `""` |
| `ctx.state.set(key, value)` / `remove(key)` | Synchronous. Returns `true` on success. Up to 128 keys, each value ≤ 65,536 UTF-16 units |
| `await ctx.storage.get(key)` | Asynchronous string lookup. Missing key returns `null` |
| `await ctx.storage.set(key, value)` / `await ctx.storage.remove(key)` | Asynchronous. Resolves to `true` on success. Up to 128 keys per owner and source. Each value ≤ 65,536 UTF-8 bytes |
| `ctx.credentials.get(manifest.sourceId)` | Synchronous string-to-string configuration map for this source only |

The optional `await ctx.captcha.recognize(image, mimeType?)` requires a supported host and a declared capability. It accepts a nonempty `Uint8Array` of up to 262,144 bytes and an image type (default `image/png`), and returns a string. The limit is three calls per operation. Use only with authorization.

Both stores take nonblank string keys up to 128 units and string values. Serialize objects with `JSON.stringify`. Handle missing and older formats on read. `ctx.state` survives calls in one runtime and normally disappears when the engine fails. A reset, disable, reinstall, account switch or process exit can clear transient state. Persistent keys are scoped to owner and source. Version your own storage keys when upgrading.

```js
async function rememberEdition(ctx, edition) {
  const key = "v1.edition"
  const previous = await ctx.storage.get(key)
  if (previous !== edition) await ctx.storage.set(key, String(edition))
  ctx.state.set("lastSeen", String(ctx.clock.nowMillis()))
  return previous
}
```

This snippet needs `storage.secure.v1`. The optional `credentials` map accepts up to 32 pairs. Keys are 1–128 units and values up to 131,072. The import file is readable in plain text. Distribute `{}` or public configuration. Keep credentials, account details, cookies, private keys and reading data out of shared sources, logs and AI prompts.

**Runtime**　Do not assume Node.js, browser DOM, `fetch`, `localStorage`, file access or npm packages. Novel sources have no usable `ctx.browser`. Await work inside the operation and avoid detached background tasks.

<a id="s11"></a>

## 11 · Encoding, compression and binary helpers

Ordinary HTML or JSON sites usually need only sections 7–10. These helpers are synchronous and use `Uint8Array` for binary values. Convert their outputs to model-compatible text or numbers before returning.

### ctx.codec

| Method | Input and output |
| --- | --- |
| `utf8Encode(text)` / `utf8Decode(bytes)` | UTF-8 text to bytes and back |
| `encodeText(text, charset)` / `decodeText(bytes, charset)` | Host-supported charset, UTF-8 by default. Rejects malformed or unmappable data |
| `base64Encode(bytes)` / `base64Decode(text)` | Standard Base64 with correct padding. Decode returns bytes |
| `hexEncode(bytes)` / `hexDecode(text)` | Encode emits lowercase hex. Decode accepts an even number of hex digits |

### ctx.compression

`compress(format, bytes, options?)` and `decompress(format, bytes, options?)` return bytes. `formats` lists `gzip`, `zlib` and `deflate`. Decompression also supports `auto`. Options include `maxOutputBytes` and byte `dictionary`. Compression adds `level` (−1 to 9) and `strategy` (`default`, `filtered`, `huffman`). Gzip takes no dictionary. Binary and compression outputs are limited to 8 MiB. Avoid decompressing an already decoded HTTP response.

```js
function roundTrip(ctx, text) {
  const bytes = ctx.codec.utf8Encode(text)
  const packed = ctx.compression.compress("gzip", bytes)
  const plain = ctx.compression.decompress("gzip", packed, {maxOutputBytes: 65536})
  return ctx.codec.utf8Decode(plain)
}
```

### ctx.protobuf

Call `create({messages, enums?})` for `encode(name, value)` and `decode(name, bytes)`. Each field needs `id` and `type`. Options include `repeated`, `packed`, `required`, `oneof`, `keyType` and `group` where applicable. Limit the schema to 256 messages, 256 enums and 4,096 fields. Preserve 64-bit values and convert book IDs to decimal strings.

```js
function exampleMessage(ctx) {
  const schema = ctx.protobuf.create({messages: {
    Book: {fields: {id: {id: 1, type: "string"}, title: {id: 2, type: "string"}}}
  }})
  const encoded = schema.encode("Book", {id: "0042", title: "Harbor"})
  return schema.decode("Book", encoded).id
}
```

Low-level `encodeFields(fields)` and `decodeFields(bytes)` work with arrays of `{number, wireType, value}`. Wire types 0, 1, 2, 3 and 5 represent varints, fixed64, length-delimited bytes, groups and fixed32. Maximum 65,536 fields and nesting depth 64.

### ctx.crypto

Use only as specified by an authorized integration. List operation names in `allowedCryptoOperations`. Operations that take algorithms also require the relevant `allowedCryptoAlgorithms` entries, up to 512 names of length 1–96. Actual availability depends on the host. Most sources need none of these operations.

| Signature | Purpose |
| --- | --- |
| `digest(algorithm, data)` / `mac(algorithm, key, data)` | Digest or message authentication code, returns bytes |
| `encrypt(algorithm, key, iv, data, aad?)` / `decrypt(algorithm, key, iv, data, aad?)` | Host-provided cipher operations returning bytes |
| `deriveKey(algorithm, key, salt, outputSize, options?)` | Returns 1–16,320 derived bytes. Options include `info`, `iterations`, `memoryKiB`, `parallelism` and `version` |
| `randomBytes(length)` / `constantTimeEquals(left, right)` | Random bytes or Boolean comparison. Byte inputs and outputs are generally limited to 1 MiB |
| `execute(operation, algorithm, parameters)` | Advanced host operations. Up to 64 named `{type, value}` entries using `bytes`, `bigint`, `utf8`, `int`, `uint` or `real`. Returns an object of fields |

The packaging step computes `module.sourceCodeSha256`. An ordinary JS source needs no runtime crypto permission for packaging.

<a id="s12"></a>

## 12 · JSON packages and a local packer

Open the [complete Lantern JSON](examples/lantern.sparkle.json) to see the same script as section 1. The root contains `formatVersion: 1`, `source` and `module`. Write `source` as described in section 2. These are the fields of `module`.

| Field | Value and validation |
| --- | --- |
| `sourceId` / `label` | Required strings. Match `source.id` and preferably `source.label` |
| `version` / `enabled` | Same positive integer as `source.version` / fixed `true` |
| `domain` / `protocolVersion` / `resultProtocolVersion` | `"novel"` / `2` / `1` |
| `engine` / `engineVersion` | This build requires `"quickjs-kt"` / `"1.0.15"`. Recheck for other builds |
| `capabilities` | Exactly four entries `["search","detail","catalog","chapter-text"]` |
| `requiredHostCapabilities` | Same set as `source.requiredHostCapabilities`. Keep ordering stable too |
| `networkPolicy` | Valid section 7 policy. A top-level field cannot substitute for this nested one |
| `credentials` | Optional string map, defaults to `{}`. Remove private values before distribution |
| `sourceCode` | Complete JS string with manifest and four functions. Use a serializer for escaping |
| `sourceCodeSha256` | SHA-256 of the decoded script string encoded in UTF-8. Use 64 lowercase hex digits |

### Build JSON from the same JS source

This standalone packer targets Node.js 22. Save the block as `pack.mjs` next to `lantern.sparkle.js` on your computer. Choose an unused output filename. The packer reads the source without executing it. The client performs the remaining format and runtime checks.

```text
node pack.mjs lantern.sparkle.js lantern-copy.sparkle.json
```

```js
// node pack.mjs lantern.sparkle.js lantern.sparkle.json
import {readFileSync, writeFileSync} from "node:fs"
import {createHash} from "node:crypto"

const [src, dest] = process.argv.slice(2)
if (!src || !dest || !/\.js$/i.test(src) || !/\.json$/i.test(dest))
  throw new Error("Usage: node pack.mjs source.js new.json")
const raw = readFileSync(src)
if (!raw.length || raw.length > 1048576) throw new Error("File size")
const text = new TextDecoder("utf-8", {fatal: true}).decode(raw).trimStart()
const marker = "/* @sparkle-novel-source"
const end = text.indexOf("*/", marker.length)
if (!text.startsWith(marker) || end < marker.length || end > 65536)
  throw new Error("Invalid Sparkle header")
const h = JSON.parse(text.slice(marker.length, end))
const s = h.source
const code = text.slice(end + 2).replace(/^[\r\n]+/, "")
if (h.formatVersion !== 1 || !Number.isSafeInteger(s.version) || s.version < 1 ||
    !h.networkPolicy || !code || Buffer.byteLength(code, "utf8") > 524288)
  throw new Error("Check format, version, policy and script size")
const moduleData = {
  sourceId: s.id, label: s.label, domain: "novel", resultProtocolVersion: 1,
  sourceCodeSha256: createHash("sha256").update(code, "utf8").digest("hex"),
  version: s.version, enabled: true, protocolVersion: 2,
  engine: "quickjs-kt", engineVersion: "1.0.15",
  capabilities: ["search", "detail", "catalog", "chapter-text"],
  requiredHostCapabilities: s.requiredHostCapabilities ?? [],
  networkPolicy: h.networkPolicy, credentials: h.credentials ?? {}, sourceCode: code
}
const out = JSON.stringify({formatVersion: 1, source: s, module: moduleData}, null, 2) + "\n"
if (Buffer.byteLength(out, "utf8") > 1048576) throw new Error("JSON exceeds 1 MiB")
writeFileSync(dest, out, {encoding: "utf8", flag: "wx"})
```

**Checksum debugging**　When converting JS, discard the header through `*/` and only the consecutive CR and LF characters immediately after it. Preserve all other whitespace, internal line endings and the final newline. Avoid `trim()` on the script. Reformatting the outer JSON leaves the decoded script intact, while CRLF/LF conversion or changing a final newline changes the digest. For a direct JSON edit, hash `JSON.parse(text).module.sourceCode`.

A matching digest checks consistency. Review the script and its destinations before importing a shared file.

<a id="s13"></a>

## 13 · Updates, caching and troubleshooting

### What updates and removal change

- Each account can hold up to 64 local sources on the device. IDs already present in the server catalog are rejected. Local sources survive catalog sync and their scripts stay out of the sync payload. A different ID creates another source. Existing reading records stay on the old one.
- Reimporting the same ID, version and module is supported. Increment `source.version` for code, route, configuration, capability or dependency changes. For JSON update `module.version` and regenerate the digest. Downgrades fail. A version and fingerprint remain after deletion, so changing code and reinstalling the same version still fails.
- Disabling stops in-flight operations. An existing disabled preference may persist. Long-press source cards to select and delete. Removal clears the module, private storage and source preferences while retaining favorites, bookmarks, progress and cached chapters.
- Ordinary detail and catalog reads can reuse current-version data for one hour. A failed non-forced load may fall back to older metadata. **Valid chapter text is looked up by owner, source, book and chapter. A version bump may still reuse it.** Test a previously unread chapter when debugging prose.
- Calls for a source run serially. Waiting interactive calls outrank preload, then download. Validation has a 20-second budget. QuickJS has a 20-second evaluation limit and an operation has a separate 35-second outer timeout. HTTP also has a 15-second cap. These limits do not add together.

### Diagnose by symptom

The UI may show only a general import failure. These names identify underlying checks and may appear in local test output instead of the UI.

| Symptom or error | First check |
| --- | --- |
| File missing or import fails | Sign in and open the source picker. Try one file. Check suffix, UTF-8, 1 MiB file, 512 KiB script, header and policy |
| `dynamic_module_manifest_invalid` | Check top-level `manifest` and exact ID spelling |
| `dynamic_module_manifest_contract_invalid` | Nonempty label, protocol 2 and four distinct core entries including `chapter-text` |
| `dynamic_module_domain_invalid` / `dynamic_module_exports_invalid` | Check `domain: "novel"`, result protocol 1 and all four named functions, including `chapter` |
| `module_host_capabilities_unsupported` | Check app build, platform and requirements. Report a missing dependency. Removing its declaration alone cannot make a feature work |
| JS imports, JSON fails | Check nesting, engine version, `enabled`, checksum and four module capabilities. Rebuild using section 12 |
| Route or header denied | Compare encoded path, trailing slash, prefix switch, redirect destination, header names and media type |
| Page two repeats or disappears | Check echoed `page` and `query`, `hasMore`, `nextCursor` and stable book IDs |
| Search works, detail or history fails | Call detail with only `bookId` and chapter with its documented input. Remove dependence on prior searches. Check string IDs |
| Catalog or chapter fails | Look for duplicate IDs, blank titles, access restrictions, empty text, invalid images, missing parts, private-use characters or placeholders |
| `html_handle_expired` | Keep nodes within one operation. Carry only serializable values across calls |
| Download unavailable | Check `source.capabilities` for `download`, source enablement and permission to download |

### Before sharing

1. Import with a fresh test ID, reimport, then change code and increase the version. Verify label, enablement and account scope.
2. Test a hit, no matches, page two, final page, special characters, duplicates and error pages. Distinguish a network failure from zero matches.
3. Open from history. Check detail, volumes, order, split chapters, the last chapter, preload, images and restrictions. Test offline download if enabled.
4. Remove private data. Document platform, version, test query and limitations. Report fixture, client and live-site checks separately.

<a id="s14"></a>

## 14 · A brief for an AI source author

Send the Markdown handbook with the brief below. Replace the bracketed values and mark missing samples as pending. Supply redacted requests and responses with personal data, account details and authorization material removed.

```text
Use the attached Sparkle source handbook to write a local source for a site I am authorized to read.
Output [JS or JS plus equivalent JSON]
Display name [name]    Stable ID [local.author.site]    Version [1]
Platform and version [Android / Windows, app version]
Site and access [HTTPS origin, permitted public content, download permission]
Search [method, path, parameters, hit, no results, last page, cursor rules]
Detail [book ID source, sample request, fields, status mapping, word-count units]
Catalog [full sample, volume and chapter IDs, order, pagination, restriction markers]
Chapter [normal, split, final part, images, failure or restricted pages]
Acceptance [test query, expected title, first two chapters, short sample to verify]

List verified field mappings and missing evidence first. Ask for the fewest missing samples needed.
Do not invent endpoints, selectors, parameters, keys or live results. Respect access restrictions.
Use the handbook header, manifest, four named async functions and a narrow network policy.
Use stable string IDs. Support direct detail and chapter calls. Echo query and page exactly.
Preserve real empty searches. Throw sanitized errors. Detect repeated cursors and incomplete chapters.
Deliver complete files without ellipses, pseudocode or undocumented dependencies.
For JSON compute the actual digest from the script. If unavailable, provide JS and local packing steps.
End with the import path, test steps, actual checks and anything unverified.
```

### Implementation index

For maintainers, recheck protocols, engine version, network policy and result models after client upgrades.

| Area | Files to locate in the client |
| --- | --- |
| Selection and import | `NovelImportFile.kt` · `NovelSourceDocument.kt` · `NovelFileImports.kt` · `NovelSourcePackageCodec.kt` |
| Installation and lifecycle | `NovelSourceManager.kt` · `NovelSourceRemoval.kt` · `NovelDatabase.kt` |
| Inputs, outputs and caching | `NovelModels.kt` · `NovelRemoteDataSource.kt` · `NovelRepositoryImpl.kt` · `NovelIllustrations.kt` · `NovelChapterIntegrity.kt` |
| Script and host | `SourceRuntimeModels.kt` · `SourceRuntime.kt` · `DynamicModuleScriptCode.kt` · `DynamicModuleSecureStorage.kt` |
| Requests and parsing | `DynamicModuleHttpPolicy.kt` · `DynamicModuleHttpBridge.kt` · `DynamicModuleHtmlBridge.kt` · `DynamicModuleBinaryCodec.kt` |
