// 未回关的观察时间。每个人的起点是第一次被扫进这份名单的时间，之后的扫描不覆盖。
(function (root) {
  const DAY_MS = 24 * 60 * 60 * 1000;

  function observeDays(firstSeenAt, now) {
    if (!firstSeenAt || !now || now < firstSeenAt) return firstSeenAt && now ? 0 : null;
    return Math.floor((now - firstSeenAt) / DAY_MS);
  }

  function observeLabel(firstSeenAt, now) {
    const days = observeDays(firstSeenAt, now);
    if (days == null) return '';
    return '未回关第' + (days + 1) + '天';
  }

  // 旧名单里没有按人记时间时，用上一次完整扫描的时间补上。已有起点的不改。
  function backfillFirstSeen(list, fallback) {
    if (!fallback || !Array.isArray(list)) return false;
    let changed = false;
    for (const u of list) {
      if (u && !u.firstSeenAt) {
        u.firstSeenAt = fallback;
        changed = true;
      }
    }
    return changed;
  }

  function stampFirstSeen(fresh, prev, now) {
    const seen = new Map();
    for (const u of prev || []) {
      if (!u || u.id == null || !u.firstSeenAt) continue;
      const id = String(u.id);
      const old = seen.get(id);
      if (!old || u.firstSeenAt < old) seen.set(id, u.firstSeenAt);
    }
    return (fresh || []).map((u) => ({
      ...u,
      firstSeenAt: (u && u.id != null && seen.get(String(u.id))) || now,
    }));
  }

  // partial 为真时，这次没读到的人保留原记录；读到且仍未回关的人换成新资料，但保住起点。
  // excludeIds 是已经回关过、现在又取消的人，他们归「取关了我」，不再回到未回关。
  function mergeNonFollowback(prev, users, now, partial, legacyFallback, excludeIds) {
    const list = Array.isArray(prev) ? prev.slice() : [];
    backfillFirstSeen(list, legacyFallback);
    const skip = new Set((excludeIds || []).map((id) => String(id)));
    const fresh = stampFirstSeen(
      (users || []).filter((u) => u && u.followedBy === false),
      list,
      now
    ).filter((u) => !skip.has(String(u.id)));
    if (!partial) return fresh;
    const cur = new Set((users || []).filter((u) => u && u.id != null).map((u) => String(u.id)));
    return list.filter((u) => u && u.id != null && !cur.has(String(u.id)) && !skip.has(String(u.id))).concat(fresh);
  }

  function byId(list) {
    const map = new Map();
    for (const u of list || []) if (u && u.id != null) map.set(String(u.id), u);
    return map;
  }

  // 只收录「上次还在未回关、这次已经关注你」的人。本来就互关、从没进过未回关的不进来。
  // 对方又取消回关，或完整扫描里已经不在关注列表中，就从这里去掉。取消回关的人由调用方记入「取关了我」。
  function mergeFollowedBack(prevNon, prevBack, users, now, partial) {
    const nonMap = byId(prevNon);
    const backMap = byId(prevBack);
    const next = new Map();
    if (partial) {
      for (const u of prevBack || []) if (u && u.id != null) next.set(String(u.id), u);
    }
    for (const u of users || []) {
      if (!u || u.id == null) continue;
      const id = String(u.id);
      if (u.followedBy === false) {
        next.delete(id);
        continue;
      }
      if (u.followedBy !== true) continue;
      const oldNon = nonMap.get(id);
      const oldBack = backMap.get(id);
      if (!oldNon && !oldBack) continue;
      next.set(id, {
        ...u,
        firstSeenAt: (oldBack && oldBack.firstSeenAt) || (oldNon && oldNon.firstSeenAt) || now,
        followedBackAt: (oldBack && oldBack.followedBackAt) || now,
      });
    }
    return [...next.values()];
  }

  const api = {
    DAY_MS,
    observeDays,
    observeLabel,
    backfillFirstSeen,
    stampFirstSeen,
    mergeNonFollowback,
    mergeFollowedBack,
  };
  root.XmfAge = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
