import { createContext, useContext } from "react";
import { QueryClient } from "@tanstack/react-query";

export interface ApiConfig {
  baseUrl: string;
}

export const ApiConfigContext = createContext<ApiConfig | null>(null);

/** `retry: 1`, no los 3 por defecto: tras un portal cautivo cada reintento también falla. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 30_000 },
      mutations: { retry: 0 },
    },
  });
}

/** Lanza en vez de caer a una URL por defecto. */
export function useApiConfig(): ApiConfig {
  const config = useContext(ApiConfigContext);
  if (config === null) {
    throw new Error("ApiConfigContext is missing: wrap the app in its provider");
  }
  return config;
}

/** El backend vive en otra maquina: sin URL no hay red, y fallar temprano es mas claro. */
export function resolveApiConfig(): ApiConfig {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL;
  if (baseUrl === undefined || baseUrl === "") {
    throw new Error("EXPO_PUBLIC_API_URL is not set");
  }
  return { baseUrl };
}
