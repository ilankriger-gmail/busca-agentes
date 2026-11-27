export function apiUrl(): string {
  return (process.env.BUSCA_AGENTES_API_URL ?? "https://api.busca-agentes.com").replace(
    /\/$/,
    "",
  );
}

export function formatApiError(
  status: number,
  parsed: unknown,
  raw: string,
): string {
  const envelope =
    parsed && typeof parsed === "object"
      ? (parsed as { error?: unknown }).error
      : undefined;
  if (envelope && typeof envelope === "object") {
    const err = envelope as {
      code?: string;
      message?: string;
      how_to_fix?: string;
    };
    const lines = [
      err.message ?? err.code ?? `API ${status}`,
      err.code ? `code: ${err.code}` : null,
      err.how_to_fix ? `how_to_fix: ${err.how_to_fix}` : null,
    ].filter((line): line is string => Boolean(line));
    return lines.join("\n");
  }
  if (typeof envelope === "string") {
    return envelope;
  }
  return `API ${status}: ${raw}`;
}

export async function api(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    key?: string;
  } = {},
): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const key =
    options.key ??
    process.env.BUSCA_AGENTES_ADMIN_KEY ??
    process.env.BUSCA_AGENTES_API_KEY;
  if (key) headers.Authorization = `Bearer ${key}`;

  const res = await fetch(`${apiUrl()}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await res.text();
  let json: unknown = text;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text, status: res.status };
  }
  if (!res.ok) {
    throw new Error(formatApiError(res.status, json, text));
  }
  return json;
}

export function asText(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}
