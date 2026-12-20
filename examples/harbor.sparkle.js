/* @sparkle-novel-source
{
  "formatVersion": 1,
  "source": {
    "id": "local.guide.harbor",
    "label": "港湾 · Harbor",
    "description": "HTML 解析示例 / HTML demo · Search: Harbor",
    "version": 1,
    "capabilities": ["search", "detail", "catalog", "chapter-text"],
    "requiredHostCapabilities": ["novel.contract.v1", "http.generic.v1", "html.generic.v1"]
  },
  "networkPolicy": {
    "allowedMethods": ["GET"],
    "allowedOrigins": ["https://library.example.invalid"],
    "allowedRoutes": [
      {"method": "GET", "path": "/search"},
      {"method": "GET", "path": "/books/", "pathPrefix": true}
    ],
    "allowedHeaders": ["Accept"],
    "maxResponseBytes": 1048576,
    "maxRedirects": 0
  }
}
*/
const manifest = {
  sourceId: "local.guide.harbor", label: "港湾 · Harbor",
  domain: "novel", protocolVersion: 2, resultProtocolVersion: 1,
  capabilities: ["search", "detail", "catalog", "chapter-text"],
  requiredHostCapabilities: ["novel.contract.v1", "http.generic.v1", "html.generic.v1"]
}
const sourceId = manifest.sourceId
const ORIGIN = "https://library.example.invalid"
const DEMO = true

// 本地样本 / Local fixtures. The example does not contact a website.
function fixture(path, q) {
  if (path === "/search") {
    if (q.page !== 1 || !"港湾 harbor".includes(q.q.toLowerCase()))
      return '<b class="empty">No books</b>'
    return '<article data-id="42"><h2>港湾 · Harbor</h2><i>沈 / Shen</i></article>'
  }
  if (path === "/books/42")
    return '<main data-id="42"><h1>港湾 · Harbor</h1><i>沈 / Shen</i>' +
           '<p class="info">一封远信。 / A letter from afar.</p><b>完结</b></main>'
  if (path === "/books/42/contents")
    return '<section><h2>Vol. I</h2><a data-cid="a">雾 / Fog</a></section>' +
           '<section><h2>Vol. II</h2><a data-cid="b">潮 / Tide</a></section>'
  if (path === "/books/42/read/a" && q.part === 1)
    return '<main data-cid="a"><p>雾来了。 / Fog rolled in.</p><a data-next="2">Next</a></main>'
  if (path === "/books/42/read/a" && q.part === 2)
    return '<main data-cid="a"><p>钟响了。 / A bell rang.</p></main>'
  if (path === "/books/42/read/b" && q.part === 1)
    return '<main data-cid="b"><p>潮水送来了信。 / The tide brought a letter.</p></main>'
  throw new Error("Unknown fixture")
}

function validId(id) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id))
    throw new Error("Invalid site ID")
  return id
}
function text(node, selector) {
  const value = node.selectFirst(selector)?.text().trim()
  if (!value) throw new Error("Missing field: " + selector)
  return value
}
async function pageDoc(ctx, path, query = {}) {
  const url = ORIGIN + path
  if (DEMO) return ctx.html.parse(fixture(path, query), url)
  if (ORIGIN.endsWith(".invalid")) throw new Error("Set an authorized site first")
  const r = await ctx.http.request({
    url, query, method: "GET", headers: {Accept: "text/html"},
    responseType: "text", redirect: "error", timeoutMs: 6000
  })
  if (r.status !== 200 || !r.bodyText.trim()) throw new Error("Page unavailable: " + r.status)
  return ctx.html.parse(r.bodyText, r.url)
}
async function search(ctx, {query, page}) {
  const doc = await pageDoc(ctx, "/search", {q: query, page})
  const rows = doc.select("article[data-id]")
  if (!rows.length && !doc.selectFirst(".empty")) throw new Error("Unknown search layout")
  const items = rows.map(row => ({
    sourceId, bookId: validId(row.attr("data-id")), title: text(row, "h2"),
    author: row.selectFirst("i")?.text() || ""
  }))
  const hasMore = items.length > 0 && !!doc.selectFirst("a[rel=next]") && page < 10000
  return {sourceId, query, page, items, hasMore}
}
async function detail(ctx, {bookId}) {
  const doc = await pageDoc(ctx, "/books/" + validId(bookId))
  const main = doc.selectFirst("main[data-id]")
  if (!main || main.attr("data-id") !== bookId) throw new Error("Detail mismatch")
  return {sourceId, bookId, title: text(main, "h1"),
          author: main.selectFirst("i")?.text() || "",
          description: main.selectFirst(".info")?.text() || "",
          status: main.selectFirst("b")?.text() || ""}
}
async function catalog(ctx, {bookId}) {
  const doc = await pageDoc(ctx, "/books/" + validId(bookId) + "/contents")
  const chapters = []
  const seen = new Set()
  for (const section of doc.select("section")) {
    const volume = section.selectFirst("h2")?.text() || ""
    for (const link of section.select("a[data-cid]")) {
      const chapterId = validId(link.attr("data-cid"))
      if (seen.has(chapterId)) continue
      const title = link.text().trim()
      if (!title) throw new Error("Blank chapter title")
      seen.add(chapterId)
      chapters.push({chapterId, title, volume, order: chapters.length})
    }
  }
  if (!chapters.length || chapters.length > 100000) throw new Error("Invalid catalog")
  return {sourceId, bookId, chapters}
}
async function chapter(ctx, {bookId, chapterId, title}) {
  const path = "/books/" + validId(bookId) + "/read/" + validId(chapterId)
  const paragraphs = []
  for (let part = 1; part <= 4; part++) {
    const doc = await pageDoc(ctx, path, {part})
    const main = doc.selectFirst("main[data-cid]")
    if (!main || main.attr("data-cid") !== chapterId) throw new Error("Wrong chapter")
    const lines = main.select("p").map(p => p.text().trim()).filter(Boolean)
    if (!lines.length) throw new Error("Empty chapter part")
    paragraphs.push(...lines)
    const next = main.selectFirst("a[data-next]")
    if (!next) return {sourceId, bookId, chapterId, title, paragraphs, images: []}
    if (next.attr("data-next") !== String(part + 1)) throw new Error("Broken page sequence")
  }
  throw new Error("Chapter incomplete: part limit reached")
}
