import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import {
  getPracticePreferences,
  hasPracticePreferences,
  savePracticePreferences,
} from "../lib/practicePreferences.js";
import { resolveRequestedAttempt } from "./practiceAttemptRouting.js";
import { resultFromAttempt, reviewMapFromGaps } from "./practiceFeedbackState.js";

export function usePracticePreferences({ user, practiceId, mode, searchParams }) {
  const [practicePrefs, setPracticePrefs] = useState(() => getPracticePreferences(user.userId));
  // 偏好对账：服务端是事实源；对账完成前不出选择题也不抽题
  const [prefsResolved, setPrefsResolved] = useState(false);
  const [needsPrefs, setNeedsPrefs] = useState(false);

  // 偏好对账：服务端事实源。本地有值服务端没有（旧版浏览器设置）自动迁移，设置不丢。
  useEffect(() => {
    let cancelled = false;
    api.getPracticePreferences(user.userId).then((serverPrefs) => {
      if (cancelled) return;
      const synced = savePracticePreferences(user.userId, serverPrefs);
      setPracticePrefs(synced);
      setNeedsPrefs(false);
      setPrefsResolved(true);
    }).catch(() => {
      if (cancelled) return;
      if (hasPracticePreferences(user.userId)) {
        api.savePracticePreferences({
          userId: user.userId,
          ...getPracticePreferences(user.userId),
        }).catch(console.error);
      } else {
        setNeedsPrefs(!practiceId && mode !== "free" && !searchParams.get("scenario"));
      }
      setPrefsResolved(true);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.userId]);
  return { needsPrefs, practicePrefs, prefsResolved, setNeedsPrefs, setPracticePrefs };
}

export function usePracticeEntry({
  attempt,
  hasTopic,
  mode,
  navigate,
  practiceId,
  prefsResolved,
  progressive,
  searchParams,
  session,
  setMode,
  setPhase,
  setSession,
  startNewFreeRound,
  startNewRound,
  user,
}) {
  const {
    recorder, resetChat, setActiveAttemptId, setResult, setRound, setSavedMap, setTranscript,
  } = attempt;
  const { restoreRecordingUrl } = recorder;

  useEffect(() => {
    // 已经在内存里加载好这道题（刚 startNewRound 后 navigate 改 URL 触发的回流）就别再拉
    if (practiceId && session?._id === practiceId) return;
    if (practiceId) {
      api.getPractice(practiceId).then((s) => {
        setSession(s);
        progressive.restoreHintCount(s);
        // 会话模式决定顶部切换器高亮与「下一个」行为（旧数据无 mode 按场景题）
        setMode(s?.mode === "free" ? "free" : "scenario");
        const attempts = s.attempts ?? [];
        const requested = resolveRequestedAttempt(attempts, searchParams);
        if (requested) {
          const selectedAttempt = requested.attempt;
          setResult(resultFromAttempt(selectedAttempt));
          setTranscript(selectedAttempt.transcript ?? "");
          // 刷新或从历史进来时本地录音已失效，回落服务端签名 URL 供「你说的」回放
          restoreRecordingUrl(selectedAttempt.recordingUrl ?? "");
          setSavedMap(reviewMapFromGaps(selectedAttempt.gaps));
          setRound(requested.round);
          setActiveAttemptId(requested.attemptId);
          resetChat(selectedAttempt.chat);
          setPhase("feedback");
          if (requested.shouldReplace) {
            navigate(`/practice/${practiceId}?attempt=${requested.attemptId}`, { replace: true });
          }
        } else {
          setActiveAttemptId("");
          setRound(attempts.length + 1);
          setPhase("ready");
        }
      }).catch(console.error);
      return;
    }
    const slug = searchParams.get("scenario");
    if (slug) {
      progressive.loadBySlug(slug, setPhase);
      return;
    }
    if (mode === "free") {
      // 自由说：抽一个没说过的话题。回流去重：已有话题/正在抽就不重复请求。
      // 微任务延迟同场景题分支：不在 effect 里同步 setState
      if (!hasTopic()) Promise.resolve().then(startNewFreeRound);
      return;
    }
    if (!prefsResolved || !hasPracticePreferences(user.userId)) {
      return;
    }
    const prefs = getPracticePreferences(user.userId);
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) startNewRound(null, prefs);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practiceId, prefsResolved]);
}
