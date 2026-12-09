import { useQuery } from "@tanstack/react-query";
import { useApiConfig } from "@/lib/api";
import { fetchIsbnMetadata } from "@/lib/isbn-lookup.js";

export function useIsbnMetadata(isbn: string | null) {
  const { baseUrl } = useApiConfig();

  return useQuery({
    queryKey: ["isbn", isbn],
    queryFn: () => fetchIsbnMetadata(baseUrl, isbn ?? ""),
    enabled: isbn !== null,
  });
}
