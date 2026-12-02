// The calls this app makes to the BUSY Bar's own HTTP API, made with plain fetch.
//
// Why not busy-lib's BusyBar client, as the app template does: it covers the whole API, and its script alone takes
// a large part of the 128 KiB heap. These are the bar's documented endpoints, the same ones busy-lib calls.
// __BUSY_ADDR__ is the bar's address that busy-cli builds in (localhost on the bar itself).
import type { DisplayDrawParams } from "@busy-app/busy-lib";

export type Element = NonNullable<DisplayDrawParams["elements"]>[number];

/** Read when the app calls the bar, not when the file loads: the tests load this file without a bar. */
const api = (): string => `http://${__BUSY_ADDR__}/api`;

async function request(method: string, path: string, body?: unknown): Promise<unknown> {
  const init: RequestInit =
    body === undefined ? { method } : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const res = await fetch(`${api()}${path}`, init);
  const text = await res.text();
  if (!res.ok) {
    // The status goes with the error: a 409 is the bar saying something of higher priority holds the displays.
    const err = new Error(`${method} ${path} answered ${res.status}: ${text.slice(0, 120)}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return text === "" ? null : (JSON.parse(text) as unknown);
}

/** Draws or redraws elements; with `led`, the status lights blink in that colour (#RRGGBBAA). */
/** Whether the bar refused a request because something of higher priority holds the displays. */
export function refused(err: unknown): boolean {
  if (err === null || typeof err !== "object") return false;
  const { status, message } = err as { status?: unknown; message?: unknown };
  return status === 409 || (typeof message === "string" && /low priority/i.test(message));
}

export function draw(app: string, elements: readonly Element[], led?: string): Promise<unknown> {
  const body = { application_name: app, priority: 50, elements, ...(led === undefined ? {} : { led_notification_color: led }) };
  return request("POST", "/display/draw", body);
}

/** Takes the app's elements off the displays: the ones named, or all of them. */
export function clear(app: string, ids?: readonly string[]): Promise<unknown> {
  return request("DELETE", "/display/draw", ids === undefined ? { application_name: app } : { application_name: app, element_ids: ids });
}

/** Plays a sound from the app's package, such as "sounds/go.snd". */
export function play(app: string, path: string): Promise<unknown> {
  return request("POST", "/audio/play", { application_name: app, path });
}

/** Stops the sound that plays. The bar refuses this when nothing plays. */
export function stopSound(): Promise<unknown> {
  return request("DELETE", "/audio/play");
}

/** The app's settings: every field, saved or default. Rejects when the bar does not answer with them. */
export async function settings(app: string): Promise<Record<string, unknown>> {
  const answer = (await request("GET", `/apps/settings?app_id=${encodeURIComponent(app)}`)) as { values?: unknown } | null;
  const values = answer?.values;
  if (values === null || typeof values !== "object") throw new Error("the bar answered without the app's settings");
  return values as Record<string, unknown>;
}

/** The version of the bar's API, such as "27.15.0" (firmware 1.4.1); null when it did not answer with one. */
export async function apiVersion(): Promise<string | null> {
  const answer = (await request("GET", "/version")) as { api_semver?: unknown } | null;
  return typeof answer?.api_semver === "string" ? answer.api_semver : null;
}

/** The bar's clock as it tells it, such as "2026-11-28T07:15:10-08:00"; null when it did not answer with one. */
export async function barTime(): Promise<string | null> {
  const answer = (await request("GET", "/time")) as { timestamp?: unknown } | null;
  return typeof answer?.timestamp === "string" ? answer.timestamp : null;
}

/** The bar's address on the home network, such as "192.168.1.20"; null when it is not on Wi-Fi or will not say. */
export async function wifiAddress(): Promise<string | null> {
  const answer = (await request("GET", "/wifi/status")) as { ip_config?: { address?: unknown } } | null;
  const ip = answer?.ip_config?.address;
  return typeof ip === "string" && /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip : null;
}
