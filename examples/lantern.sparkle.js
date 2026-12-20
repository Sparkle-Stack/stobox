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
