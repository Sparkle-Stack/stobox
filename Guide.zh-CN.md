# Sparkle 小说书源编写手册

[English](Guide.en.md) · [离线双语阅读页](index.html)

**本地导入与接口参考** · 2026-12-19 · 客户端快照 `26717469` · 格式 1 · 模块 2 · 结果 1

你可以用一份 JS 文件，把获准读取的站点数据转换为 Sparkle 能搜索、浏览和阅读的小说。这里给出可运行的书源、准确的接口签名、字段限制、解析示例和打包方法。

> 入门路线　先读 01–02，再按 03–06 完成四个函数。网页源重点看 07–09，生成 JSON 看 12，排错看 13，AI 任务单在 14。

| 编写与模型 | 请求与工具 |
| --- | --- |
| [01 · 从导入到读完第一章](#s01) | [08 · HTTP 请求和响应 ctx.http](#s08) |
| [02 · 两种文件与三层声明](#s02) | [09 · HTML 与 JSON 规则实战](#s09) |
| [03 · 搜索与翻页 search](#s03) | [10 · 宿主能力、状态与存储](#s10) |
| [04 · 书籍字段与详情 detail](#s04) | [11 · 编码、压缩与二进制接口](#s11) |
| [05 · 分卷与完整目录 catalog](#s05) | [12 · JSON 书源包与自动打包](#s12) |
| [06 · 正文、预读、下载与插图 chapter](#s06) | [13 · 更新、缓存与故障排查](#s13) |
| [07 · 网络策略 networkPolicy](#s07) | [14 · 交给 AI 的编写任务](#s14) |

<a id="s01"></a>

## 01 · 从导入到读完第一章

**想先试用**，从下面选一个文件保存。**想编写书源**，先跑通「纸灯」，再用「港湾」替换页面规则。**让 AI 编写**，把本文件和第 14 节的任务模板一起发给它。

| 示例文件 | 适合验证 | 搜索词与预期 |
| --- | --- | --- |
| [纸灯 JS](examples/lantern.sparkle.js) | 最小可用脚本、游标、分卷、下载声明 | 搜 `Lantern` 或 `纸灯`。每页一本，第二页结束 |
| [纸灯 JSON](examples/lantern.sparkle.json) | 查看完整模块和摘要 | 与 JS 为同一个 ID、同一版本，任选其一 |
| [港湾 JS](examples/harbor.sparkle.js) | HTML 选择器、字段映射、同章多页 | 搜 `Harbor` 或 `港湾`。一本、两卷，第一章合并两页 |

1. 解压资料包，登录 Sparkle。打开 **小说 → 设置 → 导入书源 → 书源管理 → 右上角 +**。选择 `.js` 或 `.json` 文件。请勿把整个 ZIP、网页或本手册当作书源。
2. 确认列表中的书源已启用。回到小说搜索，选择相应来源，输入上表的词。点开详情，查看目录，进入第一章，再切换到第二章。
3. 「纸灯」第一章会出现“船靠岸了。”。「港湾」第一章依次出现“雾来了。”和“钟响了。”。用 `no-match` 搜索，两个示例均应正常返回空页。
4. 这些示例的书和页面都随文件提供。示例脚本不会访问真实网站，实际应用仍可能执行账号同步。只导入信任的文件，JS 和 JSON 书源都能执行脚本。

**文件选择**　Android 和 Windows 可在应用内多选。按选择顺序逐个处理，个别文件失败不撤销其他成功项。系统“打开方式”导入书源以 `.js` 为入口，通用 `.json` 请从应用内选择。收藏页导入的 EPUB、TXT、CBZ 属于本地书籍。

### 一份可以直接保存的 JS

复制整个代码块，不含 Markdown 围栏，保存为 UTF-8 的 `lantern.sparkle.js`。本例用两本虚构小说演示接口。真实站点的游标必须按站点协议取得，不能套用这个数组下标。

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

### 如何改成自己的源

先复制到新文件，将头部的 `source.id` 和脚本的 `manifest.sourceId` 同时换成自己的稳定 ID，同步修改名称。保留四个函数及其返回结构，把示例的内置数据替换为站点请求和解析。先完成搜索与详情，再接目录与正文。每个函数都要能独立使用，用户可能从历史记录直接进章节。

<a id="s02"></a>

## 02 · 两种文件与三层声明

JS 书源把声明放在首段注释，后面直接写 JavaScript。JSON 书源把同一段脚本存在 `module.sourceCode` 字符串。两种格式都进入 QuickJS。当前导入器读取每文件一个 Sparkle 对象，无法直接读取“阅读”类的 `ruleSearch`、XPath 规则表、书源数组或在线订阅地址。

| 位置 | JS 文件 | JSON 文件 |
| --- | --- | --- |
| 文件根 | 注释内有 `formatVersion: 1`、`source`、`networkPolicy`、可选 `credentials` | 根对象有 `formatVersion: 1`、`source`、`module` |
| 显示与开关 | `source` | `source` |
| 可执行模块 | 导入时自动组装和计算摘要 | 自带 `module`，策略和配置也在其中，详见第 12 节 |
| 运行时声明 | 脚本内 `const manifest = …` | `module.sourceCode` 内仍需 `manifest` |

**文件边界**　文件名末尾为 `.js` 或 `.json`，扩展名前有非空名称，大小 1 至 1,048,576 字节，严格 UTF-8。可有开头 BOM 和空白。JS 的第一个有效内容必须是 `/* @sparkle-novel-source`，第一个结束符 `*/` 的起始索引不得超过 65,536。注释内用标准 JSON，双引号，无尾逗号、注释或内嵌结束符。脚本本体 1 至 524,288 个 UTF-8 字节。

### source · 管理页元数据

| 字段 | 类型与默认值 | 写法 |
| --- | --- | --- |
| `id` | string · 必填 | `^[a-z0-9][a-z0-9._-]{0,63}$`，建议以 `local.` 开头，作者和站名使用小写拼音或英文，如 `local.mai.library` |
| `label` | string · 必填 | 非空白，最多 80 个 UTF-16 单元。显示名可用中文 |
| `version` | integer · 必填 | 大于 0 的 Long，初版建议 1，后续递增。不要写 `"1.0"` |
| `description` / `icon` | string · `""` | 长度分别 ≤ 500 / 2,048。说明可写来源、可测关键词，图标为兼容字段 |
| `executionMode` / `protocolVersion` | `"client-js"` / `1` | 省略沿用默认值，显式填写时固定为这两个值 |
| `capabilities` | string[] · `[]` | 建议写全基础四项，允许离线下载时加 `download` |
| `requiredHostCapabilities` | string[] · `[]` | 声明实际依赖，建议含 `novel.contract.v1`。与模块的集合必须相等 |
| `sortOrder` | Int · `0` | 用户排序优先 |
| `enabled` / `available` / `hidden` / `isLocal` | boolean | 由导入器和账号偏好管理，作者可省略 |

### manifest · 脚本契约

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

- `source.id`、`module.sourceId`、`manifest.sourceId`、每次返回的 `sourceId` 必须完全一致。建议显示名、宿主能力也同步写齐。`manifest.label` 是非空字符串。
- `source.protocolVersion` 为 **1**，`manifest` 和 `module` 的 `protocolVersion` 为 **2**，结果协议为 **1**。自定义版本只改 `version`。
- `module.capabilities` 必须恰好包含基础四项且无重复。`manifest.capabilities` 要包含这四项，只可额外声明 `download`。下载授权实际读取 `source.capabilities`。客户端仍调用 `chapter`，没有专门的 `download()`。
- 在脚本顶层声明 `async function search(ctx, input)`、`detail`、`catalog`、`chapter`。校验器按名称检查函数，普通顶层声明即可，无需 `module.exports`。顶层只做声明和纯计算，校验时尚无 `ctx`。
- 推荐、榜单、热搜和发现页有自己的宿主入口。本地书源只需四个函数。添加 `recommendations` 到模块能力会使校验失败，也无法接管推荐页。

<a id="s03"></a>

## 03 · 搜索与翻页 search

`async function search(ctx, input) → Promise<SearchResult>`

**四个接口的共同规则**　宿主传入上下文 `ctx` 和普通对象 `input`。返回可用 `JSON.stringify` 序列化的对象，直接 `return {…}`。返回已序列化的字符串、裸数组、`undefined`、含循环引用或 `BigInt` 的对象都会出问题。一次结果序列化后最多 8 MiB。字符串长度按 UTF-16 单元计，另注明字节的除外。

### 首次请求与结果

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

| 方向与字段 | 类型 | 规则 |
| --- | --- | --- |
| `input.query` | string | 客户端先去首尾空白。非空，最多 200。可在请求站点时变换，但响应原样回传 |
| `input.page` | Int | 从 1 开始，最大 10,000。上游从零开始时只转换上游参数 |
| `input.cursor` | string? | 上一页给出的游标。没有时通常省略该属性 |
| `sourceId` / `query` / `page` | string / string / Int | 显式返回源 ID、输入原词和原页码。`page` 缺省为 1，后续页省略会失败 |
| `items` | Book[] · `[]` | 返回 0 至 1,000 本，去重前就检查数量。每本都含 `sourceId`，见第 4 节 |
| `hasMore` | boolean · `false` | 仅在能取得下一页时为 `true`，不用字符串或 0/1 |
| `nextCursor` | string? · `null` | 有游标时透传下一页值。页码分页可省略 |
| `totalCount` | Int? · `null` | 同一搜索的总条数。未知时省略，避免把单页数量当总数 |

### 第二页与结束条件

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

1. 页码模式看站点的下一页标志或可靠总数。游标模式把站点返回的下一页标识交给客户端。每次只取请求页，防止重复游标和死循环。
2. 客户端在单页和追加时都按 `sourceId + ":" + bookId` 去重。稳定 ID 是分页、收藏与历史的基础。页码、列表位置和标题不适合作为书 ID。
3. 站点明确无命中才返回 `{sourceId, query, page, items: [], hasMore: false}`。超时、限流、登录页、意外布局或缺失必填字段应抛出可理解的异常。不要将失败伪装成无命中。

<a id="s04"></a>

## 04 · 书籍字段与详情 detail

`async function detail(ctx, input) → Promise<Book>`

搜索的 `items[]` 和详情共用同一个 Book 模型。搜索只填已有信息即可。详情必须能单靠 `bookId` 工作，宿主不会自动传入上次搜索的标题、URL 或整个对象。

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

| 字段 | 类型与默认值 | 内容 |
| --- | --- | --- |
| `sourceId` | string · 必填 | 等于 `manifest.sourceId` |
| `bookId` | string · 必填 | 非空白，最多 128。详情返回值必须等于输入。保留前导零，大整数请从文本提取 |
| `title` | string · 必填 | 非空白书名 |
| `author` | string · `""` | 作者显示名 |
| `cover` | string · `""` | 建议完整 HTTPS 图片地址。HTML 可用 `img.attr("abs:src")` |
| `description` | string · `""` | 纯文本简介，保留有意义的换行 |
| `status` | string · `""` | 显示文案，如 `连载`、`完结`。依上游字段映射，未知留空 |
| `categories` | string[] · `[]` | 分类或标签数组，如 `["奇幻","冒险"]`。字段名为 `categories` |
| `wordCount` | Long? · `null` | 整数。`12.5 万` 换算为 `125000`，无法可靠换算就省略 |
| `latestChapterTitle` | string · `""` | 最新章节标题，与连载状态分开 |

`score` 在普通书籍模型中是临时字段，本地搜索与详情没有评分显示契约。可选的非空类型字段缺值时请省略或给出正确默认值，避免给字符串传 `null`。

<a id="s05"></a>

## 05 · 分卷与完整目录 catalog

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

| 字段 | 类型与默认值 | 规则 |
| --- | --- | --- |
| `sourceId` / `bookId` | string · 必填 | 当前源和输入书 ID |
| `chapters` | Chapter[] · 必填 | 1 至 100,000 章，仍受 8 MiB 结果限制。扁平数组，按阅读顺序返回 |
| `chapterId` | string · 必填 | 非空白，同一本书内唯一且稳定。不要用标题去重 |
| `title` | string · 必填 | 非空白章节名。卷标题无需单列为章节 |
| `volume` | string · `""` | 每章附所属卷名。无分卷时省略 |
| `order` | Int · `0` | 建议去重后全书按 0、1、2… 连续赋值，跨卷不重置，数组顺序也需正确 |
| `locked` | boolean · `false` | 标记需授权的章节。脚本仍需尊重访问权限 |
| `wordCount` / `publishedAt` | Int? / string? · `null` | 本章字数和发布时间。没有可信数据可省略 |

**上游目录分页**　宿主只传 `bookId`。在一次调用内按站点规则合并目录页，校验每页属于该书，记录访问过的游标，按 `chapterId` 保留首次出现的条目。若原站倒序，合并后先恢复阅读顺序，再设置 `order`。发现循环、缺页或耗尽预算时抛错，防止把半份目录写入缓存。

如果站点的章节编号每卷都从 1 开始，请用稳定的卷 ID 和章 ID 组合成字符串，例如 `v2-c1`。在 `chapter` 里按相同规则拆开。

<a id="s06"></a>

## 06 · 正文、预读、下载与插图 chapter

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

| 字段 | 类型 | 规则 |
| --- | --- | --- |
| `input.bookId` / `input.chapterId` / `input.title` | string | 书 ID、章节 ID、目录中的章名。不会附带 `volume` 或任意自定义字段 |
| `input.purpose` | string | `read` 正常阅读，`preload` 后台预读，`download` 下载。三者用同一返回结构 |
| `sourceId` / `bookId` / `chapterId` | string · 必填 | 当前源与请求的两个 ID，逐一严格相等 |
| `title` | string · 必填 | 正文页标题缺失可沿用 `input.title` |
| `paragraphs` | string[] · `[]` | 每段一个纯文本元素，按阅读顺序。先清理空白、广告、站点提示与导航 |
| `images` | string[] · `[]` | 最多 4,096 个 HTTP(S) 地址。纯图片章可只传图片 |

插图归一化后段落非空，段落总长度为 1 至 2,000,000。正文不能包含 U+E000 至 U+F8FF 私用区字符。检测到“（内容加载失败，请刷新或更换浏览器）”一类提示会拒收。`contentHash` 和 `ruleVersion` 由宿主计算，`imageReferer` 和 `imageRatios` 留给客户端处理。

### 图文混排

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

- 图片占位符必须独立成段，使用准确的 `【插图 1】`，含一个半角空格，编号从 1 开始。未标位置的有效图片依次追加到文末。此例第二张图会追加。
- `networkPolicy.allowedOrigins[0]` 是图片相对路径的解析基准，取该站根地址作为 Referer。示例配置见第 7 节。无基准时使用绝对地址。无效地址会跳过，清理后仍须存在正文或有效图片。缓存地址不保证图片文件已离线保存。
- 合并多页时确认“下一页”仍属于当前章，校验页码递增，设置上限。若还有下一页但读取失败，整章报错。见 `harbor.sparkle.js` 的 `chapter`。其中 4 页上限是示例选择，可按站点调整。

<a id="s07"></a>

## 07 · 网络策略 networkPolicy

JS 把策略放到文件头根对象的 `networkPolicy`，JSON 放到 `module.networkPolicy`。**即使不联网也必须有合法的方法和路由**，否则导入就会失败。下面是完整的策略对象，使用保留的演示域名。按授权站点实际用到的路径缩小范围。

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

| 字段 | 约束 |
| --- | --- |
| `allowedMethods` | 非空数组。支持 GET、POST、PUT、PATCH、DELETE、HEAD、OPTIONS，建议大写 |
| `allowedRoutes` | 1–256 条。每条 `method` 必须已声明，按数组顺序匹配首条方法和路径，具体规则放在宽泛前缀之前 |
| `route.path` | 1–512，规范化编码路径，以单个 `/` 开头，无查询、片段、首尾空白。参数写在 `query` |
| `route.pathPrefix` | 默认 `false`，完全匹配。为 `true` 时路径必须以 `/` 结尾，`/books/` 可匹配 `/books/42`，不匹配 `/books` |
| `route.contentType` | 可选，合法媒体类型，最长 4,096。声明后需匹配实际类型及参数。multipart 按媒体主类型与子类型匹配 |
| `allowedHeaders` | 默认 `[]`，最多 64 个。每个自定义头名须显式声明，大小写不敏感，1–128 个合法头名字符。值最长 4,096，仅可见 ASCII、空格和水平制表符 |
| `maxRequestBytes` | 请求体 1–2,097,152 字节，默认 524,288 |
| `maxResponseBytes` | 响应体 1–8,388,608 字节，默认 2,097,152。传输和解压均受限 |
| `maxRedirects` | 0–10，默认 0。自动跟随还需请求设置 `redirect: "follow"` |
| `allowedCryptoOperations` / `allowedCryptoAlgorithms` | 默认各为 `[]`，只在使用对应加密接口时配置，见第 11 节 |

**域名边界**　当前 HTTP 路由校验只比较方法和路径。`allowedHosts`、`allowedOrigins` 和单条路由的 `origin` 不会拦截其他域名。`allowedOrigins[0]` 另用于插图。用作者固定的 HTTPS 根地址拼接已验证的 ID，避免向搜索结果、正文或游标提供的任意 URL 发请求。

**保留头**　脚本不能声明或设置 `Host`、`Content-Length`、`Transfer-Encoding`、`Connection`、`Upgrade`、`Proxy-Authorization`、`Proxy-Connection`、`Trailer`、`TE`。

<a id="s08"></a>

## 08 · HTTP 请求和响应 ctx.http

`await ctx.http.request(options) → Response`

下列片段对应第 7 节的策略。`.invalid` 不会提供真实数据，使用前按授权接口替换域名、字段和路径。若出错时站点可能返回 HTML，先取文本、检查状态和内容类型，再解析 JSON，便于定位失败原因。

### GET、JSON POST 与表单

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

### options · 请求参数

| 字段 | 写法与限制 |
| --- | --- |
| `url` | 必填，绝对 HTTP(S) URL，拼接参数后最长 16,384，不含用户名、密码或 `#` 片段 |
| `method` | 默认 `GET`，必须命中策略 |
| `query` | 参数对象或成对数组，宿主执行编码。名字 1–128，值最多 4,096。重复键用数组，避免二次编码 |
| `headers` | 对象或成对数组。值不能是 `null`，需通过头部策略 |
| `contentType` | 请求体媒体类型。与显式 `Content-Type` 头同时出现时必须一致。优先用 `json` 或 `form` 的默认类型 |
| `responseType` | `"text"` 默认，`"bytes"` 仅二进制，`"json"` 自动执行 `JSON.parse`。空体或非 JSON 会使自动解析抛错 |
| `responseDecoding` | `"auto"` 默认，处理 gzip、deflate 等，最多 4 层。`"none"` 保留传输字节，默认发送 identity |
| `charset` | 显式字符集名 1–64 个字符，优先于响应头，再回退到 UTF-8。乱码先查站点编码 |
| `redirect` | `"manual"` 默认，`"error"` 拒绝带 Location 的受支持跳转，`"follow"` 在上限内跟随 |
| `timeoutMs` | 单次请求含跳转，默认 15,000 毫秒，限制到 1,000–15,000 |

`query`、`headers`、`form` 各自展开后最多 64 对。例如 `{tag:["a","b"]}` 等价于 `[["tag","a"],["tag","b"]]`。值为字符串、数字或布尔等标量。`GET` 和 `HEAD` 不允许请求体，其他方法每次最多选以下一种。

| 请求体 | 数据形状 |
| --- | --- |
| `body` / `bodyBytes` / `bodyBase64` | `body` 接受字符串或 `Uint8Array`，`bodyBytes` 为字节别名，`bodyBase64` 为标准 Base64 字符串。原始体默认 `application/octet-stream` |
| `json` | 原生 JSON 值，宿主序列化，默认 `application/json` |
| `form` | 对象或成对数组，字段名 1–128，`application/x-www-form-urlencoded` |
| `multipart` | 1–64 个 `{name, filename?, contentType?, body?}` 部件，`body` 可改为 `bodyBase64`。名字 ≤ 128、文件名 ≤ 512，不能含换行。边界由宿主生成 |

### Response · 结果字段

| 字段 | 读取方式 |
| --- | --- |
| `status` / `url` | 数字状态码与最终 URL。4xx、5xx 也可能正常返回响应对象，先检查状态 |
| `bodyBytes` | `Uint8Array`。响应对脚本提供字节数组 |
| `bodyText` / `bodyJson` | text、json 模式有文本。仅 json 模式额外有解析结果 |
| `headers` / `headerEntries` | 小写头名映射到字符串数组，如 `r.headers["content-type"]?.[0]`。后者为保留原始顺序的成对数组 |
| `redirects` / `decoded` | 已跟随次数、是否自动解压 |

跟随 301、302、303、307、308 时逐跳校验。301/302 的 POST 和 303 的非 HEAD 请求转为 GET。跨域时会清除自定义头，仍带请求体的跨域跳转会失败。遇到 401、403、429 或验证页面请按站点要求停止或稍后重试，禁止无界循环。

<a id="s09"></a>

## 09 · HTML 与 JSON 规则实战

### 先采样，再写选择器

准备有权使用的脱敏样本。至少包括一次搜索成功、一次空搜索、第二页、详情页、完整目录、正常章和跨页章。分别标出书 ID、章 ID、页码与上下页的对应关系。展示内容依赖网页脚本时，要确认原始响应中是否真的存在这些数据。

`ctx.html.parse(html, baseUrl = "")` 返回本次调用内的 Jsoup 文档。建议传 `r.url` 为基准。它解析静态 HTML，小说运行时没有浏览器页面和 `document.querySelector`。

| 节点 API | 返回 |
| --- | --- |
| `node.select(css)` | 节点数组。没有匹配返回 `[]`，可用 `map`、`filter` |
| `node.selectFirst(css)` | 第一个节点或 `null`，可选字段用 `?.` |
| `node.text()` / `node.ownText()` | 含子节点的文本 / 仅直接文本，空白会规范化 |
| `node.attr(name)` | 属性字符串，缺失通常为 `""`。`abs:href`、`abs:src` 可解析相对地址 |
| `node.tagName()` / `node.children()` | 标签名 / 直接子元素数组 |
| `node.parent()` / `previousSibling()` / `nextSibling()` | 父元素、上一个或下一个兄弟元素，缺失为 `null` |
| `ctx.text.stripHtml(html)` | 转为普通文本。需要逐段排版时先选段落节点 |

每次调用结束节点失效。不能把节点存入 `state` 或 `storage` 下次复用。HTML 最多 8 MiB，桥接请求序列化后还受 8,388,608 字符限制，基准 URL 和选择器等单项最多 4,096，最多持有 100,000 个节点句柄。

### 把一行搜索结果映射为 Book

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

先选中一整行，再从行节点找书名、作者和封面。这样某本书缺作者时，下一本书的作者不会错位。正文同理，优先 `main.select("p").map(p => p.text().trim()).filter(Boolean)`，避免对整页调用 `text()` 造成正文和导航混在一起。

### 把上游 JSON 映射到搜索结果

假设第 8 节的 `postSearch` 拿到了下面这种站点响应。`rows`、`name`、`finished` 和 `more` 均为演示字段，请替换为实际站点的字段和类型。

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

将上面的函数替换进脚本，避免同一作用域重复定义 `search`。只在站点明确规定“false 表示连载”时使用该映射。若站点使用字符串 `"0"`、`"1"`，应按文档逐值映射，避免 `Boolean("0")` 得到 `true`。

### 完整 HTML 示例的改造顺序

在 [港湾 JS](examples/harbor.sparkle.js) 中，先保持 `DEMO = true`。用脱敏 HTML 替换 `fixture()`，逐个修改 `search`、`detail`、`catalog`、`chapter` 的选择器，验证返回模型。随后将 `ORIGIN`、策略、路由、请求参数和 ID 校验同时调整为授权站点规则。确认无误后再关闭演示模式并更新版本。只改域名无法适配实际网站。

<a id="s10"></a>

## 10 · 宿主能力、状态与存储

`ctx.hostCapabilities` 是宿主提供的只读字符串数组。用 `ctx.hostCapabilities.includes(name)` 检测可选能力。声明 `requiredHostCapabilities` 时每份最多 32 项，建议三处一致并去重。声明不可用的能力会导致校验失败。只使用脚本需要的部分。

| 标识 | 用途 |
| --- | --- |
| `novel.contract.v1` | 小说四接口契约 |
| `http.generic.v1` / `html.generic.v1` | HTTP 请求和静态 HTML 解析 |
| `http.any-origin.v1` | 当前宿主跨来源请求能力标识。方法、路由和头部策略仍然生效 |
| `state.session.v1` | 同一进程、账号、源和版本内，运行引擎因异常被重建时可保留临时状态 |
| `storage.secure.v1` | 按账号与源隔离的持久存储，调用前模块必须声明 |
| `crypto.generic.v1` / `compression.generic.v1` / `protobuf.generic.v1` | 现有加密、压缩、Protobuf 工具 |
| `captcha.ocr.v1` | 取决于宿主识别组件。普通源可省略。遇到受限页面应遵守站点要求 |

### 方法、返回值与作用域

| 调用 | 返回与限制 |
| --- | --- |
| `ctx.clock.nowMillis()` | 当前 Unix 时间戳，毫秒 |
| `await ctx.clock.sleep(ms)` | 0–5,000 毫秒，计入本次操作时间，成功返回 `true` |
| `ctx.state.get(key)` | 同步读字符串，未命中为 `""` |
| `ctx.state.set(key, value)` / `remove(key)` | 同步，成功为 `true`。最多 128 键，每值最多 65,536 个 UTF-16 单元 |
| `await ctx.storage.get(key)` | 异步读取字符串，未命中为 `null` |
| `await ctx.storage.set(key, value)` / `await ctx.storage.remove(key)` | 异步，成功为 `true`。每账号每源最多 128 键，每值最多 65,536 个 UTF-8 字节 |
| `ctx.credentials.get(manifest.sourceId)` | 同步返回本模块配置字典，键值均为字符串，只能读当前源 |

可选宿主接口 `await ctx.captcha.recognize(image, mimeType?)` 仅在对应能力可用并已声明时可用。参数为非空 `Uint8Array`（最多 262,144 字节）和图片类型（默认 `image/png`），返回字符串。每次脚本操作最多 3 次调用。只在获授权的场景使用。

两种存储的键均为非空白字符串，最长 128。值均为字符串。存对象先 `JSON.stringify`，读回时先处理空值和旧格式。`ctx.state` 在同一运行实例中可复用，异常后默认会丢失。显式清理、停用、重新安装、切换账号或进程退出都可能清空临时状态。持久存储按账号与源隔离，升级时应用自己的键版本。

```js
async function rememberEdition(ctx, edition) {
  const key = "v1.edition"
  const previous = await ctx.storage.get(key)
  if (previous !== edition) await ctx.storage.set(key, String(edition))
  ctx.state.set("lastSeen", String(ctx.clock.nowMillis()))
  return previous
}
```

这段代码需要 `storage.secure.v1`。上面的 `credentials` 最多 32 对，键长 1–128，值长度最多 131,072。导入包本身是明文，分享时保留 `{}` 或公开配置。不要把真实令牌、账号、Cookie、私钥或用户阅读数据写进书源、日志和 AI 提示词。

**运行环境**　不要假设存在 Node.js、浏览器 DOM、`fetch`、`localStorage`、文件系统或 npm 包。小说源没有可操作的 `ctx.browser`。耗时任务在函数内用 `await` 完成，避免启动未等待的后台任务。

<a id="s11"></a>

## 11 · 编码、压缩与二进制接口

普通 HTML 或 JSON 站点通常只用第 7–10 节。以下接口为同步工具。二进制值使用 `Uint8Array`，如需进入最终结果请转换成模型要求的文本或数值。

### ctx.codec

| 方法 | 输入与输出 |
| --- | --- |
| `utf8Encode(text)` / `utf8Decode(bytes)` | UTF-8 字符串与字节数组互转 |
| `encodeText(text, charset)` / `decodeText(bytes, charset)` | 使用宿主支持的字符集，默认 UTF-8。无效字节或不可表示字符会报错 |
| `base64Encode(bytes)` / `base64Decode(text)` | 标准 Base64，按需带正确填充。解码返回字节数组 |
| `hexEncode(bytes)` / `hexDecode(text)` | 编码输出小写十六进制。解码接受偶数长度的十六进制 |

### ctx.compression

`compress(format, bytes, options?)` 与 `decompress(format, bytes, options?)` 返回字节数组。`formats` 列出 `gzip`、`zlib`、`deflate`，解压额外支持 `auto`。`options` 可指定 `maxOutputBytes`、字节字典 `dictionary`，压缩可选 `level`（−1 至 9）与 `strategy`（`default`、`filtered`、`huffman`）。gzip 不使用字典。二进制和压缩结果上限 8 MiB。已由 HTTP 自动解压的正文请勿二次解压。

```js
function roundTrip(ctx, text) {
  const bytes = ctx.codec.utf8Encode(text)
  const packed = ctx.compression.compress("gzip", bytes)
  const plain = ctx.compression.decompress("gzip", packed, {maxOutputBytes: 65536})
  return ctx.codec.utf8Decode(plain)
}
```

### ctx.protobuf

调用 `create({messages, enums?})` 获得 `encode(name, value)` 和 `decode(name, bytes)`。消息字段至少包含 `id` 和 `type`，可按实际模型配置 `repeated`、`packed`、`required`、`oneof`、`keyType` 或 `group`。最多 256 个消息类型、256 个枚举和 4,096 个模式字段。按真实定义处理 64 位整数，书籍 ID 应转为十进制字符串。

```js
function exampleMessage(ctx) {
  const schema = ctx.protobuf.create({messages: {
    Book: {fields: {id: {id: 1, type: "string"}, title: {id: 2, type: "string"}}}
  }})
  const encoded = schema.encode("Book", {id: "0042", title: "Harbor"})
  return schema.decode("Book", encoded).id
}
```

底层 `encodeFields(fields)` 和 `decodeFields(bytes)` 读写 `{number, wireType, value}` 数组。线型 0、1、2、3、5 分别表示变长整数、固定 64 位、长度前缀字节、分组、固定 32 位。最多 65,536 个字段，嵌套深度上限 64。

### ctx.crypto

仅按有权对接的接口规范使用。`allowedCryptoOperations` 中逐项列操作名。需要算法的操作还要在 `allowedCryptoAlgorithms` 中列出实际算法，最多 512 项，名称长 1–96。宿主实现决定可用性。大多数书源无需启用这些操作。

| 签名 | 用途 |
| --- | --- |
| `digest(algorithm, data)` / `mac(algorithm, key, data)` | 摘要或消息认证码，返回字节 |
| `encrypt(algorithm, key, iv, data, aad?)` / `decrypt(algorithm, key, iv, data, aad?)` | 宿主提供的加解密，返回字节 |
| `deriveKey(algorithm, key, salt, outputSize, options?)` | 返回派生字节，输出 1–16,320 字节。选项可含 `info`、`iterations`、`memoryKiB`、`parallelism`、`version` |
| `randomBytes(length)` / `constantTimeEquals(left, right)` | 随机字节 / 布尔比较。字节参数及结果通常最多 1 MiB |
| `execute(operation, algorithm, parameters)` | 高级宿主操作。最多 64 个命名参数，每项为 `{type, value}`，类型为 `bytes`、`bigint`、`utf8`、`int`、`uint` 或 `real`。结果为字段对象 |

`module.sourceCodeSha256` 在打包时计算，普通 JS 书源无需为此申请任何运行时加密权限。

<a id="s12"></a>

## 12 · JSON 书源包与自动打包

打开 [纸灯的完整 JSON](examples/lantern.sparkle.json) 可以看到与第 1 节相同的脚本。根对象含 `formatVersion: 1`、`source` 和 `module`。`source` 按第 2 节填写。以下是 `module` 的完整字段表。

| 字段 | 值与校验 |
| --- | --- |
| `sourceId` / `label` | 必填字符串。ID 与 `source.id` 一致，名称建议与 `source.label` 一致 |
| `version` / `enabled` | 与 `source.version` 相同的正整数 / 固定 `true` |
| `domain` / `protocolVersion` / `resultProtocolVersion` | `"novel"` / `2` / `1` |
| `engine` / `engineVersion` | 当前客户端固定 `"quickjs-kt"` / `"1.0.15"`。其他版本以目标客户端为准 |
| `capabilities` | 正好 4 项 `["search","detail","catalog","chapter-text"]` |
| `requiredHostCapabilities` | 与 `source.requiredHostCapabilities` 集合相等，建议顺序也一致 |
| `networkPolicy` | 第 7 节的合法策略。JSON 文件根部的同名字段不替代这里的策略 |
| `credentials` | 可选字符串字典，默认 `{}`。公开分享前移除私有值 |
| `sourceCode` | 含 `manifest` 和四个函数的完整 JS 字符串，用序列化器转义 |
| `sourceCodeSha256` | `sourceCode` 解码后的原始字符串按 UTF-8 计算 SHA-256，输出 64 位小写十六进制 |

### 从同一份 JS 生成 JSON

以下为独立的 Node.js 22 打包示例。在电脑上将代码块保存为 `pack.mjs`，和 `lantern.sparkle.js` 放在同一目录。已有目标文件时请另选新名字。脚本只读取输入文件，不执行其中的书源代码。它用于打包，剩余格式和运行时校验由客户端完成。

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

**摘要排错**　从 JS 转换时去掉文件头直到 `*/`，只移除紧接其后的连续 CR 和 LF。保留其余空格、内部换行和文件末尾换行。不要对脚本调用 `trim()`。JSON 美化不影响解码后的脚本，但 CRLF 和 LF 互换、末尾换行变化都会改变摘要。直接改 JSON 时，应对 `JSON.parse(text).module.sourceCode` 求摘要。

摘要只能核对内容一致性。导入他人分享的文件时仍需检查脚本实际会访问哪些站点。

<a id="s13"></a>

## 13 · 更新、缓存与故障排查

### 发布和删除的影响

- 一个账号在本机最多保留 64 个本地源。与现有服务端目录 ID 冲突会拒绝安装。独立本地源保存在当前账号的本地目录里，服务端同步时保留，本地脚本不会作为同步模块上传。换 ID 会建立另一份书源，原阅读记录不会随之迁移。
- 同 ID、同版本、相同模块可重复导入。改代码、路由、配置、能力或依赖时提高 `source.version`，JSON 同时提高 `module.version` 并重算脚本摘要。禁止降级。删除后仍保留版本和模块指纹，同版本改代码后重新安装也会失败。
- 关闭开关会停止正在进行的调用，账号已有的停用偏好可能继续有效。长按书源卡片可多选删除。删除会清理模块、私有存储和开关等偏好，保留收藏、书签、阅读进度和缓存章节。
- 普通加载详情和目录时，同版本缓存一小时内可直接命中。非强制刷新失败时可能回退到较旧数据。**有效章节缓存按账号、源、书、章查找，升级版本未必重抓旧章节。** 调试正文时优先选没读过的章节，避免误以为新规则没生效。
- 同源执行会串行调度，等候中的普通阅读优先于预读，预读优先于下载。导入校验约 20 秒，QuickJS 求值上限设为 20 秒，调用外层另有 35 秒超时。HTTP 还有独立的 15 秒上限。各限制分别生效，不可相加。

### 按症状定位

管理页可能只显示“导入失败，请检查 Sparkle 书源格式、接口和版本号”。以下名称来自底层校验，便于阅读本地测试输出，界面不一定原样展示。

| 现象或错误 | 先检查什么 |
| --- | --- |
| 选不到、导入失败 | 是否登录、是否从导入书源入口打开。换成单文件检查文件名、UTF-8、1 MiB、脚本 512 KiB、声明和策略 |
| `dynamic_module_manifest_invalid` | 顶层有 `manifest`，ID 拼写完全一致 |
| `dynamic_module_manifest_contract_invalid` | 名称非空，协议为 2，四项能力齐全无重复，能力写 `chapter-text` |
| `dynamic_module_domain_invalid` / `dynamic_module_exports_invalid` | `domain: "novel"`、结果协议 1、四个顶层函数。函数名是 `chapter` |
| `module_host_capabilities_unsupported` | 核对宿主版本、平台与声明。必需能力缺失时应明确告知用户，避免删掉声明后仍调用 |
| JS 可导入而 JSON 失败 | 检查 `module` 位置、引擎版本、`enabled`、摘要和四项能力。用第 12 节重新打包比较 |
| 路由、请求头被拒绝 | 比较最终编码路径、尾斜杠、前缀开关、重定向目标、头名与媒体类型 |
| 首屏正常，翻页重复或消失 | 核对回传 `page`、`query`、`hasMore`、`nextCursor` 和每本书的稳定 ID |
| 搜索正常，详情或历史阅读失败 | 分别仅用 `bookId` 和完整章节输入调用，去掉对上次搜索状态的依赖，核对字符串 ID |
| 目录或正文失败 | 检查重复章 ID、空标题、权限、空段、图片地址、缺页、私用区字符和占位提示 |
| `html_handle_expired` | 只在本次操作内用节点，跨调用只保存可序列化数据 |
| 不可下载 | 查看 `source.capabilities` 是否包含 `download`，检查源是否启用和内容是否允许下载 |

### 发布前验收

1. 用干净的测试 ID 导入，重复导入，修改代码后提高版本再导入。检查源名称、启用状态与账号作用域。
2. 测试有结果、无结果、第二页、末页、特殊字符、重复书籍和错误页面。确认没有把网络失败当空结果。
3. 从历史直接进入，核对详情、卷、目录顺序、跨页章、末章、预读、插图与授权限制。仅在声明下载时验证离线下载。
4. 发给他人前移除私有数据，说明支持的平台、版本、测试词和已知限制。将“离线样本通过”“客户端通过”“站点在线通过”分开记录。

<a id="s14"></a>

## 14 · 交给 AI 的编写任务

把本手册的 Markdown 原文和下面的任务单一起发送。先替换方括号，缺少的样本可写“待提供”。请用脱敏后的请求与响应，去除个人身份数据、账号信息和鉴权材料。

```text
请以随附的 Sparkle 小说书源手册为准，为我有权访问的站点写可本地导入的书源。
输出格式 [JS，或 JS + 等价的 JSON]
名称 [书源显示名]    稳定 ID [local.author.site]    版本 [1]
目标平台与版本 [Android / Windows，应用版本]
站点与权限 [HTTPS 根地址，允许读取的公开内容，是否允许下载]
搜索 [方法、路径、参数、真实成功页、无结果页、末页、游标规则]
详情 [书 ID 的来源、请求样本、字段含义、状态映射、字数单位]
目录 [完整样本、卷和章 ID、顺序、分页、受限标记]
正文 [正常样本、跨页、最后一页、图片、失败或受限页面]
验收 [一个测试关键词、预期书名、目录前两章、正文可核对片段]

请先列出已确认的字段映射与缺失证据。关键接口缺少样本时，列出需要补充的最少材料。
不要臆造上线地址、选择器、请求参数、密钥或站点返回值。不要绕过权限或风控。
沿用手册的头部、manifest、四个顶层异步函数和最小网络策略。
ID 使用稳定字符串。详情和正文可以独立调用。搜索原样返回 query 和 page。
保留合法空结果，失败时抛出脱敏异常，检测重复游标和缺页。
请交付完整可保存的文件，不留省略号、伪代码或未说明的外部依赖。
如需 JSON，用实际脚本生成模块和真实摘要。不能计算时给出 JS 和本地打包步骤。
最后列出导入路径、测试步骤、实测范围和未验证项。
```

### 实现核对索引

给维护者的定位依据。升级 Sparkle 后，优先核对协议、引擎版本、网络策略和结果模型。

| 范围 | 可在客户端工程中搜索的文件 |
| --- | --- |
| 选择与导入 | `NovelImportFile.kt` · `NovelSourceDocument.kt` · `NovelFileImports.kt` · `NovelSourcePackageCodec.kt` |
| 模块与生命周期 | `NovelSourceManager.kt` · `NovelSourceRemoval.kt` · `NovelDatabase.kt` |
| 输入、结果与缓存 | `NovelModels.kt` · `NovelRemoteDataSource.kt` · `NovelRepositoryImpl.kt` · `NovelIllustrations.kt` · `NovelChapterIntegrity.kt` |
| 脚本和宿主 | `SourceRuntimeModels.kt` · `SourceRuntime.kt` · `DynamicModuleScriptCode.kt` · `DynamicModuleSecureStorage.kt` |
| 网络与解析 | `DynamicModuleHttpPolicy.kt` · `DynamicModuleHttpBridge.kt` · `DynamicModuleHtmlBridge.kt` · `DynamicModuleBinaryCodec.kt` |
