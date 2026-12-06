const feedUrl = "https://countersign.chat/api/scammer_ids_v2.json";

export async function loadListingFeed(signal) {
  const response = await fetch(feedUrl, {
    cache: "no-cache", mode: "cors", credentials: "omit", signal
  });
  if (!response.ok) throw new Error("Unavailable listing feed");
  const feed = await response.json();
  if (!feed || !Number.isSafeInteger(feed.generated_at) || feed.generated_at <= 0 ||
      !Number.isFinite(new Date(feed.generated_at * 1000).getTime()) ||
      !Number.isSafeInteger(feed.count) || feed.count < 0 ||
      !feed.data || typeof feed.data !== "object" || Array.isArray(feed.data)) {
    throw new Error("Invalid listing feed");
  }
  const rows = Object.entries(feed.data);
  if (rows.length !== feed.count) throw new Error("Incomplete listing feed");
  const accounts = rows.map(([id, record]) => {
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) ||
        !record || typeof record.deleted !== "boolean" ||
        (record.username !== null && typeof record.username !== "string") ||
        (record.topic_id !== null && (!Number.isSafeInteger(record.topic_id) || record.topic_id <= 0))) {
      throw new Error("Invalid listing record");
    }
    let username = (record.username || "").trim().replace(/^@/, "").toLowerCase();
    if (username === "none" || username === "deleted") username = "";
    if (username && !/^[a-z0-9_]{1,32}$/.test(username)) throw new Error("Invalid recorded username");
    return {id, username, topic: record.topic_id, deleted: record.deleted};
  });
  return {generatedAt: feed.generated_at, accounts};
}
