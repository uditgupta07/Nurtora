// One token per unresolved action in this tab. Never persist the record or draft.
export function quickSaver(storage = () => window.sessionStorage) {
  const running = new Map();
  const memory = new Map();

  async function send(identity, choose, write) {
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(identity),
    );
    const key =
      "nurtora.pending." +
      Array.from(new Uint8Array(bytes), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    let token = memory.get(key);
    try {
      token ??= storage().getItem(key);
    } catch {
      // Storage can be denied in a private browsing context.
    }
    if (token) {
      const choice = await choose();
      if (!choice) return null;
      if (choice === "separate") token = null;
    }
    const retrying = Boolean(token);
    token ??= crypto.randomUUID().replaceAll("-", "");
    memory.set(key, token);
    try {
      storage().setItem(key, token);
    } catch {
      // In-memory protection still covers retries until navigation or reload.
    }
    let status;
    const result = await write(token, (error) => {
      status = error.status;
    });
    // A rejected retry says nothing about the original attempt.
    const rejected = status >= 400 && status < 500 && status !== 408;
    if (result || (!retrying && rejected)) {
      memory.delete(key);
      try {
        storage().removeItem(key);
      } catch {
        // A stale marker can only prompt for review on a future attempt.
      }
    }
    return result;
  }

  return (actor, family, payload, choose, write) => {
    const identity = JSON.stringify([actor, family, payload]);
    if (!running.has(identity)) {
      running.set(
        identity,
        send(identity, choose, write).finally(() => running.delete(identity)),
      );
    }
    return running.get(identity);
  };
}
