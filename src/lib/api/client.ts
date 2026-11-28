/**
 * Typed client-side fetch helper that normalizes JSON parsing and API error messages.
 */
export async function apiRequest<T = unknown>(
  url: string,
  options?: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown }
): Promise<T> {
  const method = options?.method ?? "GET";
  const res = await fetch(url, {
    method,
    headers: options?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof json?.error === "string" && json.error.trim().length > 0
        ? json.error
        : "Request failed.";
    throw new Error(message);
  }
  return json as T;
}
