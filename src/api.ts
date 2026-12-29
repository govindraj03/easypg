import { useCallback, useEffect, useState } from 'react';

export type Sharing = 'single' | 'double' | 'triple';
export type User = { id: number; name: string; email: string; phone: string };
export type Listing = {
  id: number; name: string; city: string; area: string; landmark: string; who: string;
  rents: Record<Sharing, number | null>; from: number; deposit_months: number;
  about: string; amenities: string[]; photos: string[]; paused: boolean; sample: boolean;
};
export type Status = 'pending' | 'confirmed' | 'declined' | 'cancelled';
export type Visit = { id: number; date: string; slot: string; status: Status };
export type ListingPage = Listing & { mine: boolean; visit: Visit | null };
type AccountVisit = Visit & { listing_id: number; sharing: Sharing; name: string };
export type Account = {
  visits: (AccountVisit & { area: string; city: string; sample: number; owner: string | null; phone: string | null })[];
  requests: (AccountVisit & { note: string; guest: string; phone: string })[];
  listings: Listing[];
  saved: Listing[];
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const blob = body instanceof Blob;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      body: blob ? body : body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined ? undefined : { 'Content-Type': blob ? body.type : 'application/json' },
    });
  } catch {
    throw new ApiError(0, 'You seem to be offline. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.message ?? 'Something went wrong. Try again.');
  return data as T;
}

/** Loads a GET endpoint, and loads it again when the path changes. */
export function useApi<T>(path: string) {
  const [state, set] = useState<{ path: string; data?: T; error?: ApiError }>({ path });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    api<T>('GET', path).then(
      (data) => live && set({ path, data }),
      (error) => live && set({ path, error }),
    );
    return () => { live = false; };
  }, [path, turn]);
  const reload = useCallback(() => setTurn((t) => t + 1), []);
  const current = state.path === path;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, stale: state.data, reload };
}

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
export const day = (iso: string) => new Date(`${iso}T00:00:00Z`)
  .toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
