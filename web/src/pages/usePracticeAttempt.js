import { useState } from "react";
import { useReviewCollection } from "./useReviewCollection.js";
import useFollowupChat from "./useFollowupChat.js";
import usePracticeRecorder from "./usePracticeRecorder.js";
import useResultShare from "./useResultShare.js";

export default function usePracticeAttempt({ user, session, setSession, setPhase, navigate, t }) {
  const [transcript, setTranscript] = useState("");
  const [transcriptionError, setTranscriptionError] = useState(false);
  const [result, setResult] = useState(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [activeAttemptId, setActiveAttemptId] = useState("");
  // 错题本收录：gap 作为错题收录；好表达笔记从结果文字中手动选中添加
  const {
    savedMap, setSavedMap, resetReviewCollection, toggleGap,
  } = useReviewCollection(session, activeAttemptId);
  const [round, setRound] = useState(1);
  const {
    closeShareLink, copyShareLink, resetShare, shareBusy, shareLink, shareResult, shareStatus,
  } = useResultShare({
    session, setSession, t, userId: user.userId,
  });
  const [hintGaps, setHintGaps] = useState([]);
  const [hintAttemptId, setHintAttemptId] = useState("");
  // 追问教练对话（流式）：question 从输入框取，错误文案用 i18n 在调用处拼
  const { chat, chatInput, setChatInput, chatBusy, sendChat: sendChatStream, resetChat } =
    useFollowupChat(user.userId, session?._id, activeAttemptId);
  const recorder = usePracticeRecorder();

  const resetAttempt = () => {
    setResult(null);
    setFeedbackLoading(false);
    setTranscript("");
    setTranscriptionError(false);
    resetShare();
    setRound(1);
    setActiveAttemptId("");
    setHintGaps([]);
    setHintAttemptId("");
    resetReviewCollection();
    recorder.resetCapture();
  };

  // 同一场景再说一遍：保留 session，带着上一轮差距提示重录（不封顶，可无限重说）
  const retrySame = () => {
    setHintGaps((result?.gaps ?? []).filter((g) => g.better));
    setHintAttemptId(activeAttemptId);
    setResult(null);
    setFeedbackLoading(false);
    setTranscript("");
    setTranscriptionError(false);
    resetShare();
    setRound((r) => r + 1);
    setActiveAttemptId("");
    resetReviewCollection();
    setPhase("ready");
    // 离开结果态，清掉 attempt 标记；显式带 pathname，避免只改查询参数时触发自动跳题。
    if (session?._id) navigate(`/practice/${session._id}`, { replace: true });
    window.scrollTo(0, 0);
  };

  // 追问：基于本次反馈继续问 AI（流式逻辑在 useFollowupChat），这里只补 i18n 错误文案
  const sendChat = () => sendChatStream(chatInput, (err) => t("practice.chatError", { msg: err.message }));

  return {
    activeAttemptId, chat, chatBusy, chatInput, closeShareLink, copyShareLink,
    feedbackLoading, hintAttemptId, hintGaps,
    recorder, resetAttempt, resetChat, result, retrySame, round, savedMap, sendChat,
    setActiveAttemptId, setChatInput, setFeedbackLoading, setResult, setRound, setSavedMap,
    setTranscript, setTranscriptionError, shareBusy, shareLink, shareResult, shareStatus,
    toggleGap, transcript, transcriptionError,
  };
}
