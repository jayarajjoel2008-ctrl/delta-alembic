import { CandidateProfile } from './profile';
import { ProgressState } from './progression';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchBackendProfile(): Promise<CandidateProfile | null> {
  const data = await fetchJson<{ profile?: CandidateProfile | null }>('/api/profile');
  return data?.profile ?? null;
}

export async function pushBackendProfile(
  profile: CandidateProfile
): Promise<CandidateProfile | null> {
  const data = await fetchJson<{ profile?: CandidateProfile | null }>('/api/profile', {
    method: 'PUT',
    body: JSON.stringify({
      fullName: profile.fullName,
      nickname: profile.nickname,
      affinityPhase: profile.affinityPhase,
      experience: profile.experience,
      bio: profile.bio,
    }),
  });
  return data?.profile ?? null;
}

export async function fetchBackendProgress(): Promise<ProgressState | null> {
  const data = await fetchJson<{ progress?: ProgressState }>('/api/progress');
  return data?.progress ?? null;
}

export async function pushBackendProgress(
  progress: ProgressState
): Promise<ProgressState | null> {
  const data = await fetchJson<{ progress?: ProgressState }>('/api/progress', {
    method: 'PUT',
    body: JSON.stringify(progress),
  });
  return data?.progress ?? null;
}

export async function recordBackendStageCleared(
  stageIdx: number,
  clearTime: number
): Promise<ProgressState | null> {
  const data = await fetchJson<{ progress?: ProgressState }>('/api/progress/clear', {
    method: 'POST',
    body: JSON.stringify({ stageIdx, clearTime }),
  });
  return data?.progress ?? null;
}

export function mergeProgressStates(a: ProgressState, b: ProgressState): ProgressState {
  const clearedSet = new Set<number>([...a.clearedStages, ...b.clearedStages]);
  const bestTimes: Record<number, number> = { ...a.bestTimes };
  for (const [k, v] of Object.entries(b.bestTimes)) {
    const idx = Number(k);
    const prev = bestTimes[idx];
    bestTimes[idx] =
      typeof prev === 'number' && Number.isFinite(prev) ? Math.min(prev, v) : v;
  }
  return {
    clearedStages: Array.from(clearedSet).sort((x, y) => x - y),
    bestTimes,
  };
}
