import { env } from "../env.js";
import type { EvoClient } from "./evo-client.js";
import { HttpEvoClient } from "./http-evo-client.js";
import { mockEvoClient } from "./mock-evo-client.js";

/**
 * Unico ponto de acesso ao EVO usado pelo resto da aplicacao. Troca de
 * implementacao so depende de `EVO_MODE` no `.env` — nenhum outro codigo
 * precisa saber se esta em mock ou live.
 */
let instance: EvoClient | undefined;

export function getEvoClient(): EvoClient {
  if (!instance) {
    instance = env.EVO_MODE === "live" ? new HttpEvoClient() : mockEvoClient;
  }
  return instance;
}

export type { EvoClient } from "./evo-client.js";
export { MockEvoClient } from "./mock-evo-client.js";
export { HttpEvoClient } from "./http-evo-client.js";
