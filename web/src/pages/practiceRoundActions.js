import { api } from "../api/client.js";
import {
  getPracticePreferences,
  hasPracticePreferences,
  savePracticePreferences,
} from "../lib/practicePreferences.js";
import { readSkippedScenarios, writeSkippedScenarios } from "./practiceSkippedScenarios.js";

export function createPracticeRoundActions({
  clearTopic,
  loadTopic,
  mode,
  navigate,
  practiceId,
  practicePrefs,
  progressive,
  resetAttempt,
  session,
  setMode,
  setNeedsPrefs,
  setPhase,
  setPracticePrefs,
  setSession,
  t,
  user,
}) {
  // 一轮新练习的公共状态重置（场景题 / 自由说共用）
  const resetRoundState = () => {
    setPhase("loading");
    resetAttempt();
    setSession(null);
    progressive.reset();
  };

  const startNewRound = async (extraSkip = null, overridePrefs = null) => {
    resetRoundState();
    clearTopic();
    let skipped = readSkippedScenarios(user.userId);
    if (extraSkip && !skipped.includes(extraSkip)) {
      skipped = [...skipped, extraSkip];
      writeSkippedScenarios(user.userId, skipped);
    }
    try {
      const activePrefs = overridePrefs || getPracticePreferences(user.userId);
      setPracticePrefs(activePrefs);
      const scenario = await api.nextScenario(user.userId, skipped, activePrefs);
      const sess = await api.createPractice({
        userId: user.userId,
        scenarioId: scenario.scenarioId,
        requestId: crypto.randomUUID(),
      });
      setSession({
        ...sess,
        isCustom: scenario.isCustom,
        preferenceMatch: scenario.preferenceMatch,
      });
      // URL 带上 practiceId，方便分享 / 复制 id 排查（不重新触发加载）
      navigate(`/practice/${sess._id}`, { replace: true });
      setPhase("ready");
    } catch (err) {
      alert(t("practice.loadScenarioFailed", { msg: err.message }));
      setPhase("ready");
    }
  };

  // 自由说新一轮：抽一个没说过的话题（后端池子用完自动补题）。
  // 不在这里 navigate——调用方负责 URL；effect 回流的重复抽题由 useFreeTopic 去重。
  const startNewFreeRound = async () => {
    resetRoundState();
    clearTopic();
    try {
      await loadTopic();
      setPhase("ready");
    } catch (err) {
      // 抽不到话题不阻塞开口：提示后停在 ready，用户仍可「不用题目，随便说」
      alert(t("practice.loadTopicFailed", { msg: err.message }));
      setPhase("ready");
    }
  };

  // 「换一个话题」/ 自由说结果页的「下一个话题」
  const handleNextFreeRound = () => {
    startNewFreeRound();
    if (practiceId) navigate("/practice?mode=free");
  };

  // 模式切换：scenario ↔ free。URL 跟着变（可刷新还原），加载由 effect / 直接调用驱动
  const switchMode = (m) => {
    if (m === mode) return;
    setMode(m);
    if (m === "free") {
      setNeedsPrefs(false);
      if (!practiceId) startNewFreeRound();   // URL 不变（/practice），effect 不会回流，直接抽
      else navigate("/practice?mode=free");
      return;
    }
    // 切回场景题
    if (!practiceId) {
      if (hasPracticePreferences(user.userId)) startNewRound();
      else setNeedsPrefs(true);
      return;
    }
    navigate("/practice");
  };

  const startWithPreferences = () => {
    const saved = savePracticePreferences(user.userId, practicePrefs);
    setPracticePrefs(saved);
    setNeedsPrefs(false);
    api.savePracticePreferences({ userId: user.userId, ...saved }).catch(console.error);
    startNewRound(null, saved);
  };

  // 结果页「下一个」：自由说换新话题，场景题换新场景
  const handleFeedbackNext = (skipId) => {
    if (session?.mode === "free") handleNextFreeRound();
    else startNewRound(skipId);
  };

  return {
    handleFeedbackNext, handleNextFreeRound, startNewFreeRound, startNewRound,
    startWithPreferences, switchMode,
  };
}
