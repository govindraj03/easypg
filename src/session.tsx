import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, type User } from './api';

type Session = {
  /** undefined while we find out, null when signed out */
  user: User | null | undefined;
  setUser: (u: User | null) => void;
  saved: Set<number>;
  toggleSaved: (id: number) => void;
};
const Ctx = createContext<Session>(null!);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>();
  const [saved, setSaved] = useState(new Set<number>());
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  useEffect(() => { api<User | null>('GET', '/me').then(setUser, () => setUser(null)); }, []);
  useEffect(() => {
    if (user) api<number[]>('GET', '/saved').then((ids) => setSaved(new Set(ids)), () => {});
    else setSaved(new Set());
  }, [user?.id]);

  const value = useMemo<Session>(() => {
    const flip = (id: number) => setSaved((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    return {
      user, setUser, saved,
      toggleSaved(id) {
        if (!user) return navigate('/sign-in', { state: { from: pathname + search } });
        flip(id);
        api(saved.has(id) ? 'DELETE' : 'PUT', `/saved/${id}`).catch(() => flip(id));
      },
    };
  }, [user, saved, pathname, search, navigate]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
