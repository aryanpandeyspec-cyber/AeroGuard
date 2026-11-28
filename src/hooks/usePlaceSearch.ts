"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api/client";

export interface PlaceResult {
  label: string;
  city: string;
  region: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
}

/**
 * Shared debounced neighborhood/city search hook used across onboarding and settings.
 */
export function usePlaceSearch(enabled = true) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (override?: string) => {
      const q = (override ?? query).trim();
      if (q.length < 2) return;
      setSearching(true);
      setSearchError(null);
      try {
        const json = await apiRequest<{ results?: PlaceResult[] }>(
          `/api/locations/search?q=${encodeURIComponent(q)}`
        );
        setResults(json.results ?? []);
        setHasSearched(true);
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Location search unavailable.");
      } finally {
        setSearching(false);
      }
    },
    [query]
  );

  useEffect(() => {
    if (!enabled) return;
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    const timer = setTimeout(() => {
      void runSearch(q);
    }, 350);
    return () => clearTimeout(timer);
  }, [query, enabled, runSearch]);

  return {
    query,
    setQuery,
    results,
    searching,
    hasSearched,
    searchError,
    runSearch,
  };
}
