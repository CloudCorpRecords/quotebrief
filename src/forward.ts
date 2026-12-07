/**
 * quotebrief core: a forwarding client for the hosted
 * MCP server at https://jmiszewicz.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://jmiszewicz.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `quotebrief error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://jmiszewicz.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/quotebrief-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "estimateWebsite",
    "description": "Orientacyjna wycena w modelu jmiszewicz: format bazowy + moduły dodatkowe (lustro konfiguratora z /oferta). Zwraca widełki PLN (netto). Gdy format nie jest podany - rekomenduje pakiet na podstawie potrzeb. Siedem formatów: pakiety start/firmowa/marka (moduły doliczane; moduł zawarty w pakiecie nie jest doliczany), landing (od 700 zł) i ewizytowka (wizytówka cyfrowa, od 300 zł) - cena „od”, BEZ modułów; narzedzie = strona funkcyjna (kalkulator/kreator/konfigurator; moduły jako elementy, wycena indywidualna); odoo = strona lub sklep na Odoo (wycena indywidualna, BEZ modułów, licencje Odoo po stronie klienta). Przykład narzędzia: kreator wniosku dla Kancelarii Miszewicz.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "package": {
          "type": "string",
          "enum": [
            "start",
            "firmowa",
            "marka",
            "landing",
            "ewizytowka",
            "narzedzie",
            "odoo"
          ],
          "description": "Format bazowy: start (Strona na start: 1 dopracowana strona, od 2800 zł), firmowa (kilka podstron + blog + widoczność w Google w Twoim mieście + przygotowanie pod AI, od 5500 zł, najczęściej wybierany), marka (logo + identyfikacja + strona na miarę + widoczność rozszerzona + przygotowanie pod AI, od 9500 zł), landing (jedna skupiona strona pod jedną akcję, od 700 zł, bez modułów), ewizytowka (wizytówka cyfrowa: QR/link/karta NFC, kontakt, sociale, kolejne ekrany z filmem lub galerią, od 300 zł, bez modułów), narzedzie (strona funkcyjna; wycena indywidualna), odoo (strona lub sklep internetowy na Odoo; wycena indywidualna, bez modułów). Pominięty → rekomendacja automatyczna (spośród pakietów)."
        },
        "modules": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "podstrony",
              "copy",
              "logo",
              "sklep",
              "integracje",
              "seo",
              "migracja",
              "ai"
            ]
          },
          "description": "Moduły dodatkowe. Przy pakietach doliczane do ceny: podstrony (+350 za każdą podstronę - liczbę podaj w extraPages), copy (+800), logo (+1500), sklep (+3500), integracje (+1200), seo = widoczność w Google+ (+900), migracja (+500), ai (+900). Moduł zawarty w pakiecie nie jest doliczany (firmowa: ai; marka: ai, logo, seo). Przy narzedzie moduły są tylko elementami do wyceny (nie sumują). landing, ewizytowka i odoo modułów nie przyjmują."
        },
        "extraPages": {
          "type": "integer",
          "minimum": 1,
          "description": "Liczba dodatkowych podstron ponad pakiet - 350 zł netto za każdą (moduł „podstrony\"). Sam moduł „podstrony\" bez tej liczby = 1 podstrona."
        },
        "pages": {
          "type": "integer",
          "minimum": 1,
          "description": "Łączna liczba podstron - tylko do rekomendacji pakietu, gdy package nie jest podany (1 = Strona na start). Nie wpływa na cenę."
        }
      },
      "required": []
    }
  },
  {
    "name": "createProjectBrief",
    "description": "Tworzy ustrukturyzowany brief projektu na podstawie danych zebranych podczas rozmowy z użytkownikiem. Nie wysyła żadnych wiadomości - tylko porządkuje dane.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "company": {
          "type": "string",
          "description": "Nazwa firmy lub klienta"
        },
        "industry": {
          "type": "string",
          "description": "Branża"
        },
        "goal": {
          "type": "string",
          "description": "Główny cel strony internetowej"
        },
        "features": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "Lista wymaganych funkcji lub sekcji"
        },
        "deadline": {
          "type": "string",
          "description": "Oczekiwany termin realizacji"
        },
        "budget": {
          "type": "string",
          "description": "Budżet lub przedział cenowy"
        },
        "contactName": {
          "type": "string",
          "description": "Imię i nazwisko osoby kontaktowej"
        },
        "contactEmail": {
          "type": "string",
          "description": "Adres e-mail osoby kontaktowej"
        },
        "contactPhone": {
          "type": "string",
          "description": "Numer telefonu osoby kontaktowej"
        },
        "notes": {
          "type": "string",
          "description": "Dodatkowe uwagi, inspiracje lub wymagania"
        },
        "userConsent": {
          "type": "boolean",
          "description": "Zgoda użytkownika na przesłanie danych do właściciela serwisu"
        }
      },
      "required": [
        "userConsent"
      ]
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `quotebrief error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class QuotebriefClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "quotebrief", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): QuotebriefClient {
  return new QuotebriefClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new QuotebriefClient(deps).callTool(name, args);
}
