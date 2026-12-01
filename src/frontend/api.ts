import { invoke } from '@forge/bridge';

/** Call a resolver function. Without metadata, Forge returns the body itself. */
export async function call<T>(functionKey: string, payload?: Record<string, unknown>): Promise<T> {
  return (await invoke(functionKey, payload)) as T;
}
