async function fetchJson(url, init) {
  if (typeof fetch !== "function") return null;
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers ?? {}
      }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
async function fetchBackendProfile() {
  const data = await fetchJson("/api/profile");
  return data?.profile ?? null;
}
async function pushBackendProfile(profile) {
  const data = await fetchJson("/api/profile", {
    method: "PUT",
    body: JSON.stringify({
      fullName: profile.fullName,
      nickname: profile.nickname,
      affinityPhase: profile.affinityPhase,
      experience: profile.experience,
      bio: profile.bio
    })
  });
  return data?.profile ?? null;
}
async function fetchBackendProgress() {
  const data = await fetchJson("/api/progress");
  return data?.progress ?? null;
}
async function pushBackendProgress(progress) {
  const data = await fetchJson("/api/progress", {
    method: "PUT",
    body: JSON.stringify(progress)
  });
  return data?.progress ?? null;
}
async function recordBackendStageCleared(stageIdx, clearTime) {
  const data = await fetchJson("/api/progress/clear", {
    method: "POST",
    body: JSON.stringify({ stageIdx, clearTime })
  });
  return data?.progress ?? null;
}
function mergeProgressStates(a, b) {
  const clearedSet = /* @__PURE__ */ new Set([...a.clearedStages, ...b.clearedStages]);
  const bestTimes = { ...a.bestTimes };
  for (const [k, v] of Object.entries(b.bestTimes)) {
    const idx = Number(k);
    const prev = bestTimes[idx];
    bestTimes[idx] = typeof prev === "number" && Number.isFinite(prev) ? Math.min(prev, v) : v;
  }
  return {
    clearedStages: Array.from(clearedSet).sort((x, y) => x - y),
    bestTimes
  };
}
export {
  fetchBackendProfile,
  fetchBackendProgress,
  mergeProgressStates,
  pushBackendProfile,
  pushBackendProgress,
  recordBackendStageCleared
};
