import { Platform } from 'react-native';

const apiOrigin = (process.env.EXPO_PUBLIC_API_URL?.trim()
  || (Platform.OS === 'android' ? 'http://10.0.2.2:5090' : 'http://localhost:5090'))
  .replace(/\/+$/, '');

export type TripStatus = 'Planned' | 'InTransit' | 'Delivered' | 'Cancelled';
export type RiskLevel = 'Faible' | 'Modere' | 'Eleve';
export type PolicyStatus = 'Active' | 'Expired' | 'Cancelled';
export type Severity = 'None' | 'Minor' | 'Moderate' | 'Severe' | 'TotalLoss';

export interface Session {
  accessToken: string;
  expiresAtUtc: string;
  user: { id: number; fullName: string; role: 'Driver' | 'FleetManager' | 'InsuranceAgent' };
}

export interface Trip {
  id: number;
  status: TripStatus;
  origin: string;
  destination: string;
  plannedDepartureUtc: string;
  actualDepartureUtc: string | null;
  arrivedAtUtc: string | null;
  vehiclePlate: string;
  cargoCategoryLabel: string;
  distanceKm: number;
  estimatedDurationHours: number;
  latestRiskLevel: RiskLevel | null;
  latestSpoilageProbability: number | null;
  policyNumber: string | null;
  policyStatus: PolicyStatus | null;
}

export interface DamageDraft {
  tripId: number;
  hasDamage: boolean;
  severity: Severity;
  estimatedLossMad: number;
  description: string;
}

export interface DamageReport extends DamageDraft {
  id: number;
  status: 'Submitted' | 'UnderReview' | 'Closed';
  reportedAtUtc: string;
  reviewNotes: string | null;
}

class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

interface RequestOptions { method?: 'GET' | 'POST'; body?: object; token?: string }

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body != null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(apiOrigin + '/api' + path, {
      method, headers, signal: controller.signal, body: body == null ? undefined : JSON.stringify(body)
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const validation = result?.errors
        ? Object.values(result.errors).flat().filter((item) => typeof item === 'string').join(' ')
        : '';
      throw new ApiError(response.status, validation || result?.title || 'Requête refusée (HTTP ' + response.status + ').');
    }
    if (result == null) throw new ApiError(0, 'Réponse inattendue du serveur.');
    return result as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, 'Connexion à l’API impossible. Vérifiez la connexion réseau et réessayez.');
  } finally {
    clearTimeout(timeout);
  }
}

export function login(email: string, password: string) {
  return request<Session>('/auth/login', { method: 'POST', body: { email: email.trim(), password } });
}

export function driverApi(token: string, onExpired: () => void) {
  async function authorized<T>(path: string, options: RequestOptions = {}) {
    try {
      return await request<T>(path, { ...options, token });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onExpired();
      throw error;
    }
  }

  return {
    trips: () => authorized<Trip[]>('/trips'),
    trip: (id: number) => authorized<Trip>('/trips/' + id),
    transition: (id: number, action: 'start' | 'deliver') =>
      authorized<Trip>('/trips/' + id + '/' + action, { method: 'POST' }),
    reports: (id: number) => authorized<DamageReport[]>('/damage-reports?tripId=' + id),
    report: (draft: DamageDraft) => authorized<DamageReport>('/damage-reports', { method: 'POST', body: draft })
  };
}

export type DriverApi = ReturnType<typeof driverApi>;

export function invalidCredentials(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Une erreur est survenue.';
}

export function outcomeUnknown(error: unknown) {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}
