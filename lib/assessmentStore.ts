import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAuthUser } from './api';

export type Athlete = {
  name: string;
  age: string;
  gender: string;
  weight: string;
};

export type TestResult = {
  id: string;
  test: string;
  value: number;
  unit: string;
  date: string;
  details?: Record<string, string | number>;
  verificationToken?: string;
};

// Keys are generated for the currently signed-in athlete.
// Never use one shared results key for all accounts.
const PROFILE_KEY_PREFIX = '@sai/profile:';
const RESULTS_KEY_PREFIX = '@sai/results:';

function getProfileKey(userId: string) {
  return `${PROFILE_KEY_PREFIX}${userId}`;
}

function getResultsKey(userId: string) {
  return `${RESULTS_KEY_PREFIX}${userId}`;
}

async function getCurrentAthleteId(): Promise<string> {
  const user = await getAuthUser();

  if (!user?.id) {
    throw new Error('Please sign in to access your assessment history.');
  }

  if (user.role !== 'athlete') {
    throw new Error('Assessment history is available for athlete accounts.');
  }

  return user.id;
}

function safelyParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function saveProfile(profile: Athlete): Promise<void> {
  const athleteId = await getCurrentAthleteId();

  await AsyncStorage.setItem(
    getProfileKey(athleteId),
    JSON.stringify(profile)
  );
}

export async function getProfile(): Promise<Athlete | null> {
  const athleteId = await getCurrentAthleteId();
  const raw = await AsyncStorage.getItem(getProfileKey(athleteId));

  return safelyParse<Athlete | null>(raw, null);
}

export async function getResults(): Promise<TestResult[]> {
  const athleteId = await getCurrentAthleteId();
  const raw = await AsyncStorage.getItem(getResultsKey(athleteId));

  return safelyParse<TestResult[]>(raw, []);
}

export async function saveResult(
  input: Omit<TestResult, 'id' | 'date'> & { date?: string }
): Promise<TestResult> {
  const athleteId = await getCurrentAthleteId();
  const resultsKey = getResultsKey(athleteId);

  const raw = await AsyncStorage.getItem(resultsKey);
  const existing = safelyParse<TestResult[]>(raw, []);

  const result: TestResult = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: input.date || new Date().toISOString(),
  };

  await AsyncStorage.setItem(
    resultsKey,
    JSON.stringify([result, ...existing])
  );

  return result;
}

export async function clearResults(): Promise<void> {
  const athleteId = await getCurrentAthleteId();

  await AsyncStorage.removeItem(getResultsKey(athleteId));
}