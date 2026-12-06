import { api } from './client';
import type { SessionUser } from '../../types/api';

export async function fetchCsrfToken(): Promise<void> {
  await api.get('/accounts/csrf/');
}

export async function fetchSession(): Promise<SessionUser> {
  const { data } = await api.get<SessionUser>('/accounts/session/');
  return data;
}

export async function signIn(username: string, password: string): Promise<SessionUser> {
  await fetchCsrfToken();
  const { data } = await api.post<SessionUser>('/accounts/session/', { username, password });
  return data;
}

export async function signOut(): Promise<void> {
  await api.delete('/accounts/session/');
}
