import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client.js";
import { startEvaluation } from "./practiceEvaluation.js";
import { trackPracticeRecordingStarted } from "./practiceTelemetry.js";

function freePracticeData(userId, topic) {
  return {
    userId,
    mode: "free",
    freeTopicId: topic?._id || "",
    freeTopic: topic?.text || "",
  };
}

export default function usePracticeCapture({
  attempt,
  clearTopic,
  freeTopic,
  mode,
  navigate,
  phase,
  pressCancel,
  progressive,
  session,
  setPhase,
  setSession,
  t,
  user,
}) {
  const {
    recorder, resetChat, round, setActiveAttemptId, setFeedbackLoading, setResult,
    setRound, setSavedMap, setTranscript, setTranscriptionError, transcript,
  } = attempt;
  const { discardCapture, startCapture, takeAudioBlob } = recorder;
  const { pendingScenario, hintCount } = progressive;
  const [evalElapsed, setEvalElapsed] = useState(0);
  const [streamingLen, setStreamingLen] = useState(0);
  const [feedbackActionsDisabled, setFeedbackActionsDisabled] = useState(false);
  const evalTimerRef = useRef(null);
  const evalAnchorRef = useRef(null);
  const sseControllerRef = useRef(null);

  // 组件卸载时取消 SSE（录音机由 usePracticeRecorder 自行清理）
  useEffect(() => () => {
    sseControllerRef.current?.abort();
    pressCancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 评估开始时自动滚到进度处：流式 token 回显在按钮下方，移动端常在视口外
  useEffect(() => {
    if (phase === "evaluating") {
      evalAnchorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    }
  }, [phase]);

  // sessOverride：自由说的会话是本次录音刚建的，onstop 闭包里 session state 还是旧值，显式传入
  function evaluate(textOverride = null, sessOverride = null) {
    const active = sessOverride || session;
    const text = (textOverride ?? transcript).trim();
    if (!text || !active) return;
    startEvaluation({
      text, active, userId: user.userId, hintCount, round, t, navigate,
      evalTimerRef, sseControllerRef, takeAudioBlob, resetChat,
      setResult, setFeedbackLoading, setPhase, setEvalElapsed, setStreamingLen,
      setActiveAttemptId, setRound, setSavedMap, setFeedbackActionsDisabled,
    });
  }

  // 录完一段的后续流转：转写 → 有文本就评估，否则回到可手动输入态
  // sess 而非 session state：自由说的会话是本次录音刚建的，闭包里 state 还是旧值
  const transcribeAndEvaluate = async (blob, sess) => {
    setPhase("transcribing");
    try {
      const { text: txt } = await api.transcribeAudio(user.userId, blob, sess?._id);
      setTranscript(txt || "");
      setTranscriptionError(false);
      if ((txt || "").trim()) {
        evaluate(txt, sess);
      } else {
        setPhase("review");
      }
    } catch (err) {
      console.warn("Cloud transcription unavailable:", err);
      setTranscriptionError(true);
      setPhase("review");
    }
  };

  // opts.forceNoTopic：「不用题目，随便说」入口——state 更新异步，这里直接按无话题建会话
  const startRecording = useCallback(async (opts = {}) => {
    if (location.protocol === "http:" && location.hostname !== "localhost") {
      alert(t("practice.needHttps"));
      return;
    }

    const topic = opts.forceNoTopic ? null : freeTopic;
    // 自由说的会话延迟到点录音才建（没开口不留空记录）；场景题会话在抽题时已建好
    let sess = session;
    if (mode === "free" && !sess) {
      try {
        sess = await api.createPractice(freePracticeData(user.userId, topic));
        setSession(sess);
        navigate(`/practice/${sess._id}?mode=free`, { replace: true });
      } catch (err) {
        alert(t("practice.loadScenarioFailed", { msg: err.message }));
        return;
      }
    }
    if (mode === "scenario" && !sess && pendingScenario) {
      // 指定题目：开始动作才建真实 Session；同 requestId 服务端幂等去重
      try {
        sess = await progressive.createPendingSession(user.userId);
      } catch (err) {
        alert(t("practice.loadScenarioFailed", { msg: err.message }));
        return;
      }
      setSession(sess);
      navigate(`/practice/${sess._id}`, { replace: true });
    }

    setTranscript("");
    setTranscriptionError(false);
    setResult(null);
    setPhase("recording");

    const started = await startCapture({
      onComplete: (blob) => transcribeAndEvaluate(blob, sess),
      onMicError: (err) => {
        alert(t("practice.micFailed", { msg: err.message }));
        setPhase("ready");
      },
    });
    if (started) trackPracticeRecordingStarted(sess || session, user.userId, hintCount);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, t, session, mode, freeTopic, startCapture, pendingScenario, hintCount]);

  // 重录：丢弃本次录音回到 ready，不转写不评估（onstop 里由钩子的 discardRef 短路）
  const discardRecording = () => {
    if (!discardCapture()) return;
    setTranscript("");
    setPhase("ready");
    window.scrollTo(0, 0);
  };

  // 「不用题目，随便说」：清空话题立即开录（会话按无话题创建）
  const startNoTopic = () => {
    clearTopic();
    startRecording({ forceNoTopic: true });
  };

  return {
    discardRecording, evalAnchorRef, evalElapsed, evaluate, feedbackActionsDisabled,
    startNoTopic, startRecording, streamingLen,
  };
}
