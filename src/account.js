import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { API } from './config';

const Account = createContext(null);
export const useAccount = () => useContext(Account);
const SAVE = 'satchel.account';
const newDevice = () => Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');

export function AccountProvider({ children }) {
  const [s, setS] = useState({ ready: false, token: '', user: null, device: '' });

  const call = async (path, body, token = s.token) => {
    let res;
    try {
      res = await fetch(`${API}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : null) }, body: body ? JSON.stringify(body) : undefined });
    } catch { throw new Error("Can't connect. Check your internet and try again."); }
    const data = await res.json().catch(() => null);
    if (!data) throw new Error("Accounts aren't switched on for this website yet.");
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
    return data;
  };
  const keep = (next) => setS((old) => { const n = { ...old, ...next }; AsyncStorage.setItem(SAVE, JSON.stringify({ token: n.token, user: n.user, device: n.device })).catch(() => {}); return n; });

  useEffect(() => {
    AsyncStorage.getItem(SAVE).then((raw) => (raw ? JSON.parse(raw) : {})).catch(() => ({})).then((d) => keep({ token: d.token || '', user: d.user || null, device: d.device || newDevice(), ready: true }));
  }, []);
  // Tell the site the app was opened today. This is what the owner's count is made of.
  const ping = () => call('ping', { device: s.device }).then((r) => {
    if (r.user) keep({ user: r.user }); else if (s.token) keep({ token: '', user: null });
  }).catch(() => {});
  useEffect(() => {
    if (!s.ready) return;
    ping();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') ping(); });
    return () => sub.remove();
  }, [s.ready, s.token]);

  const enter = (path) => async (fields) => { const r = await call(path, { ...fields, device: s.device }); keep({ token: r.token, user: r.user }); };
  const value = {
    ready: s.ready, user: s.user, signup: enter('signup'), login: enter('login'), reset: enter('reset'),
    logout: async () => { await call('logout', {}).catch(() => {}); keep({ token: '', user: null }); },
    remove: async (password) => { await call('delete', { password }); keep({ token: '', user: null }); },
    stats: () => call('stats'), resetCode: (email) => call('reset-code', { email }),
  };
  return <Account.Provider value={value}>{children}</Account.Provider>;
}
