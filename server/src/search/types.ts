import type { SearchResult } from '@shared/types';

export interface SearchProvider {
  readonly name: string;
  search(query: string, signal?: AbortSignal): Promise<SearchResult[]>;
}

export class QuotaExceededError extends Error {
  constructor() {
    super('YouTube Data API quota exceeded');
  }
}

export class SearchUnavailableError extends Error {}
