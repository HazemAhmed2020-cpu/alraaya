import { storage } from './storage';
import type { AuthResponse, CheckinFields, CheckinEvaluateResponse, FoodItem, MealCalcResult } from './types';

import { Platform } from 'react-native';

const DEFAULT_BASE = Platform.OS === 'web'
  ? (typeof window !== 'undefined' ? `${window.location.origin}/api` : '/api')
  : 'http://localhost:4000/api';
const BASE_KEY = 'rc_api_base';
const TOKEN_KEY = 'rc_token';
const USER_KEY = 'rc_user';

let token: string | null = null;
let baseUrl: string = DEFAULT_BASE;

export async function loadSession() {
  token = await storage.getItem(TOKEN_KEY);
  baseUrl = (await storage.getItem(BASE_KEY)) || DEFAULT_BASE;
  const raw = await storage.getItem(USER_KEY);
  return { token, baseUrl, user: raw ? JSON.parse(raw) : null };
}

export async function setSession(t: string, user: any) {
  token = t;
  await storage.setItem(TOKEN_KEY, t);
  await storage.setItem(USER_KEY, JSON.stringify(user));
}

export async function clearSession() {
  token = null;
  await storage.removeItem(TOKEN_KEY);
  await storage.removeItem(USER_KEY);
}

export async function getBaseUrl() {
  baseUrl = (await storage.getItem(BASE_KEY)) || DEFAULT_BASE;
  return baseUrl;
}
export async function setBaseUrl(url: string) {
  baseUrl = url.replace(/\/$/, '');
  await storage.setItem(BASE_KEY, baseUrl);
}
export function getBaseUrlSync() { return baseUrl; }
export function getTokenSync() { return token; }

async function request<T = any>(path: string, opts: { method?: string; body?: any; formData?: FormData } = {}): Promise<T> {
  const url = `${baseUrl}${path}`;
  const headers: any = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: any = undefined;
  if (opts.formData) {
    body = opts.formData;
    // don't set content-type for formData
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, { method: opts.method || 'GET', headers, body });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || `HTTP ${res.status}`;
    const err: any = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export const api = {
  login: (phone: string, password: string) => request<AuthResponse>('/auth/login', { method: 'POST', body: { phone, password } }),
  register: (payload: { name: string; phone: string; password: string; role: string; language: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: payload }),
  me: () => request('/auth/me'),

  // links
  createInvite: () => request('/links/invite', { method: 'POST', body: {} }),
  acceptInvite: (invite_code: string) => request('/links/accept', { method: 'POST', body: { invite_code } }),
  getLinks: () => request('/links'),
  revokeLink: (id: string) => request(`/links/${id}`, { method: 'DELETE' }),

  // medications
  getMeds: (patient_id: string) => request(`/medications?patient_id=${encodeURIComponent(patient_id)}`),
  createMed: (payload: any) => request('/medications', { method: 'POST', body: payload }),
  updateMed: (id: string, payload: any) => request(`/medications/${id}`, { method: 'PATCH', body: payload }),
  deleteMed: (id: string) => request(`/medications/${id}`, { method: 'DELETE' }),

  // doses
  getTodayDoses: (patient_id: string) => request(`/doses/today?patient_id=${encodeURIComponent(patient_id)}`),
  logDose: (payload: any) => request('/doses/log', { method: 'POST', body: payload }),

  // checkins
  voiceCheckin: (transcript: string, patient_id?: string) =>
    request('/ai/voice/checkin', { method: 'POST', body: { transcript, language: 'ar-EG', patient_id } }),
  evaluateCheckin: (payload: { patient_id: string; source: string; raw_text: string; fields: CheckinFields; confirmed: boolean }) =>
    request<CheckinEvaluateResponse>('/checkins/evaluate', { method: 'POST', body: payload }),
  getCheckins: (patient_id: string) => request(`/checkins?patient_id=${encodeURIComponent(patient_id)}&limit=20`),

  // alerts
  getAlerts: (patient_id?: string) => request(`/alerts${patient_id ? `?patient_id=${encodeURIComponent(patient_id)}` : ''}`),
  ackAlert: (id: string, action: 'seen' | 'called' | 'dismissed', note?: string) =>
    request(`/alerts/${id}/ack`, { method: 'POST', body: { action, note } }),

  // labs
  getLabs: (patient_id: string) => request(`/labs?patient_id=${encodeURIComponent(patient_id)}`),
  getLabSeries: (patient_id: string, test_name: string) =>
    request(`/labs/series?patient_id=${encodeURIComponent(patient_id)}&test_name=${encodeURIComponent(test_name)}`),
  createLab: (payload: any) => request('/labs', { method: 'POST', body: payload }),

  // food
  getFoodTable: (q?: string) => request(`/meals/food-table${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  suggestFood: (hint: string) => request('/ai/food/suggest', { method: 'POST', body: { hint } }),
  calculateFood: (items: { food_id: string; grams: number }[]) =>
    request<MealCalcResult>('/ai/food/calculate', { method: 'POST', body: { items } }),
  saveMeal: (payload: any) => request('/meals', { method: 'POST', body: payload }),
  getMeals: (patient_id: string) => request(`/meals?patient_id=${encodeURIComponent(patient_id)}`),

  // dialysis
  getDialysis: (patient_id: string) => request(`/dialysis-sessions?patient_id=${encodeURIComponent(patient_id)}`),
  createDialysis: (payload: any) => request('/dialysis-sessions', { method: 'POST', body: payload }),

  // targets
  getTargets: (patient_id: string) => request(`/targets?patient_id=${encodeURIComponent(patient_id)}`),
};
