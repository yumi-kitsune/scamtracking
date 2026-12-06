import {loadListingFeed} from "./listing-feed.js";

(() => {
  const form = document.getElementById("account-check");
  const input = document.getElementById("account-query");
  const result = document.getElementById("lookup-result");
  if (!form || !input || !result) return;

  const botUrl = "https://t.me/ScamTrackingBot";
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    year: "numeric", month: "short", day: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "short"
  });
  let submitted = null;
  let request = null;
  let rendered = "";
  let newestFeedTime = 0;

  function parseInput(text) {
    const value = text.trim();
    if (/^\d+$/.test(value)) {
      const id = value.replace(/^0+/, "");
      return id && Number.isSafeInteger(Number(id)) ? {type: "id", value: id} : null;
    }
    const profile = /^(?:https?:\/\/)?t\.me\/([a-z0-9_]{1,32})\/?$/i.exec(value);
    const handle = profile ? profile[1] : value.replace(/^@/, "");
    return /^[a-z0-9_]{1,32}$/i.test(handle)
      ? {type: "handle", value: handle.toLowerCase()}
      : null;
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function link(text, url) {
    const anchor = element("a", text);
    anchor.href = url;
    return anchor;
  }

  function show(state, title, contents = []) {
    result.dataset.state = state;
    result.hidden = false;
    result.replaceChildren(element("h3", title), ...contents);
  }

  function topic(account, label) {
    if (!Number.isSafeInteger(account.topic) || account.topic <= 0) return null;
    return link(label, "https://t.me/scamtrackinglist/" + account.topic);
  }

  function showMatch(query, matches) {
    if (!matches.length) {
      const explanation = query.type === "id"
        ? "The published feed has no record for account ID " + query.value + "."
        : "The published feed has no record under @" + query.value + ". A Telegram account can change or remove its username.";
      show("unlisted", "No match in the published list", [
        element("p", explanation), link("Assess an unlisted account", "../unlisted/")
      ]);
      return;
    }
    if (query.type === "id") {
      const account = matches[0];
      const description = account.deleted
        ? "The feed marks Telegram account ID " + account.id + " as deleted. Its listing is a historical record for that ID."
        : "Telegram account ID " + account.id + " appears on the published list.";
      const reference = topic(account, "Read the listing in Telegram") || link("Check with the Telegram bot", botUrl);
      show(account.deleted ? "deleted" : "listed", account.deleted ? "Listing for a deleted account" : "Account ID listed", [
        element("p", description), reference
      ]);
      return;
    }
    const list = document.createElement("ul");
    for (const account of matches) {
      const label = "Account ID " + account.id;
      const item = document.createElement("li");
      item.append(topic(account, label) || label);
      if (account.deleted) item.append(" · Marked deleted");
      list.append(item);
    }
    const heading = matches.length === 1 ? "Recorded username match" : "Multiple recorded username matches";
    show("username", heading, [
      element("p", "The list records @" + query.value + " against the ID" + (matches.length === 1 ? "" : "s") + " below. Handles can change owners. Confirm the numeric ID or forward an original message to the bot before acting."),
      list, link("Check the sender in Telegram", botUrl)
    ]);
  }

  function showFeed(query, feed) {
    if (!feed.accounts.length || feed.generatedAt < newestFeedTime) throw new Error("Invalid lookup snapshot");
    const asOf = new Date(feed.generatedAt * 1000);
    const matches = feed.accounts.filter(account => query.type === "id"
      ? query.value === account.id
      : query.value === account.username);
    newestFeedTime = feed.generatedAt;
    const signature = JSON.stringify([query, matches]);
    if (signature !== rendered) {
      showMatch(query, matches);
      const meta = document.createElement("p");
      meta.className = "lookup-meta";
      meta.append("List updated ", document.createElement("time"));
      result.append(meta);
      rendered = signature;
    }
    const time = result.querySelector("time");
    const stamp = asOf.toISOString();
    if (time.dateTime !== stamp) {
      time.dateTime = stamp;
      time.textContent = dateFormat.format(asOf);
    }
  }

  async function refresh() {
    if (!submitted || request || document.hidden) return;
    const query = submitted;
    const controller = new AbortController();
    request = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const feed = await loadListingFeed(controller.signal);
      if (request === controller) showFeed(query, feed);
    } catch {
      if (request !== controller || rendered === "error") return;
      const retry = element("button", "Try again");
      retry.type = "button";
      retry.addEventListener("click", refresh);
      show("error", "The list is unavailable", [
        element("p", "We couldn’t check this account. Try again or look it up with the Telegram bot."),
        retry, document.createTextNode(" "), link("Open the Telegram bot", botUrl)
      ]);
      rendered = "error";
    } finally {
      window.clearTimeout(timeout);
      if (request === controller) request = null;
    }
  }

  function clearQuery() {
    request?.abort();
    request = null;
    submitted = null;
    rendered = "";
    input.removeAttribute("aria-invalid");
    result.replaceChildren();
  }

  input.addEventListener("input", clearQuery);
  form.addEventListener("submit", event => {
    event.preventDefault();
    clearQuery();
    submitted = parseInput(input.value);
    if (!submitted) {
      input.setAttribute("aria-invalid", "true");
      show("invalid", "Enter an account to check", [
        element("p", "Use a numeric Telegram user ID, an @username, or a t.me profile link.")
      ]);
      input.focus();
      return;
    }
    show("loading", "Checking the published list…");
    refresh();
  });
  window.setInterval(refresh, 60000);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  form.hidden = false;
})();
