import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Android emulator: http://10.0.2.2:8082
// Physical phone: use your computer's LAN IPv4 address.
export const API_BASE_URL = 'https://sai-backend-46oj.onrender.com';

const TOKEN_KEY = '@sai/authToken';
const USER_KEY = '@sai/authUser';

export type AccountRole = 'athlete' | 'coach';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  age?: number;
  gender?: string;
  weight?: number;
  discoverable?: boolean;
  organization?: string;
  specialization?: string;
  bio?: string;
};

export class ApiRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

export async function saveAuth(token: string, user: AuthUser) {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, token],
    [USER_KEY, JSON.stringify(user)],
  ]);
}

export async function getAuthToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function getAuthUser(): Promise<AuthUser | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearAuth() {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    authenticated?: boolean;
  } = {}
): Promise<T> {
  const token = await getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.authenticated !== false && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (_error) {
    throw new Error(
      `Cannot reach the SAI server at ${API_BASE_URL}. Check that the backend is running and that your phone and computer are on the same Wi-Fi.`
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(
      data.message || `Request failed (${response.status})`,
      response.status
    );
  }
  return data as T;
}

export type AssessmentVerificationResponse = {
  message: string;
  verificationToken: string;
  test: string;
};

export async function verifyAssessmentFace(
  test: string,
  faceImage: string
): Promise<AssessmentVerificationResponse> {
  return apiRequest<AssessmentVerificationResponse>(
    '/api/athletes/assessment-verification',
    {
      method: 'POST',
      body: { test, faceImage },
    }
  );
}
