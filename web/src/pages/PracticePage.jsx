import { useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useUser } from "../context/useUser.js";
import { useT } from "../i18n/useI18n.js";
import PracticeActiveView from "../components/practice/PracticeActiveView.jsx";
import PracticeFeedbackView from "../components/practice/PracticeFeedbackView.jsx";
import PracticeModeSwitch from "../components/practice/PracticeModeSwitch.jsx";
import PracticePrefsWelcome from "../components/practice/PracticePrefsWelcome.jsx";
import PracticeUnavailable from "../components/practice/PracticeUnavailable.jsx";
import usePressGuard from "./usePressGuard.js";
import useFreeTopic from "./useFreeTopic.js";
import useProgressiveScenario from "./useProgressiveScenario.js";
import usePracticeAttempt from "./usePracticeAttempt.js";
import usePracticeCapture from "./usePracticeCapture.js";
import { usePracticeEntry, usePracticePreferences } from "./usePracticeEntry.js";
import { createPracticeRoundActions } from "./practiceRoundActions.js";

function usePracticePageState() {
  const { practiceId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useUser();
  const t = useT();

  // 练习模式：scenario 场景题 / free 自由说。初值从 URL 还原（?mode=free），切换时写回 URL
  const [mode, setMode] = useState(() => (searchParams.get("mode") === "free" ? "free" : "scenario"));
  // 自由说话题（抽题/去重在 useFreeTopic 里）
  const { freeTopic, loadTopic, clearTopic, hasTopic } = useFreeTopic(user.userId);
  const { pressStart, pressEnd, pressClick, pressCancel } = usePressGuard();

  const [session, setSession] = useState(null);
  const [phase, setPhase] = useState("loading");
  // 渐进式提示与指定题目待选题：计数/幂等以服务端为准（useProgressiveScenario）
  const progressive = useProgressiveScenario(t);
  const attempt = usePracticeAttempt({ user, session, setSession, setPhase, navigate, t });
  const prefs = usePracticePreferences({ user, practiceId, mode, searchParams });
  const rounds = createPracticeRoundActions({
    clearTopic, loadTopic, mode, navigate, practiceId, progressive, session, setMode,
    setPhase, setSession, t, user, resetAttempt: attempt.resetAttempt,
    practicePrefs: prefs.practicePrefs, setNeedsPrefs: prefs.setNeedsPrefs,
    setPracticePrefs: prefs.setPracticePrefs,
  });
  usePracticeEntry({
    attempt, hasTopic, mode, navigate, practiceId, progressive, searchParams, session,
    setMode, setPhase, setSession, user, prefsResolved: prefs.prefsResolved,
    startNewFreeRound: rounds.startNewFreeRound, startNewRound: rounds.startNewRound,
  });
  const capture = usePracticeCapture({
    attempt, clearTopic, freeTopic, mode, navigate, phase, pressCancel, progressive,
    session, setPhase, setSession, t, user,
  });

  return {
    attempt, capture, freeTopic, mode, navigate, phase, prefs, pressClick, pressEnd,
    pressStart, progressive, rounds, session, t, user,
  };
}

export default function PracticePage() {
  const {
    attempt, capture, freeTopic, mode, navigate, phase, prefs, pressClick, pressEnd,
    pressStart, progressive, rounds, session, t, user,
  } = usePracticePageState();
  const { recorder, result } = attempt;
  const { pendingScenario } = progressive;
  const scenario = session?.scenario ?? pendingScenario;
  const modeSwitch = <PracticeModeSwitch mode={mode} onSwitch={rounds.switchMode} t={t} />;

  if (prefs.needsPrefs) {
    return (
      <PracticePrefsWelcome
        modeSwitch={modeSwitch}
        value={prefs.practicePrefs}
        onChange={prefs.setPracticePrefs}
        onStart={rounds.startWithPreferences}
        t={t}
      />
    );
  }

  if (phase === "scenarioUnavailable") {
    return <PracticeUnavailable modeSwitch={modeSwitch} onBack={() => navigate("/practice")} t={t} />;
  }

  if (phase === "feedback" && result) {
    return (
      <PracticeFeedbackView
        attemptId={attempt.activeAttemptId}
        chat={attempt.chat}
        chatBusy={attempt.chatBusy}
        chatInput={attempt.chatInput}
        recordingUrl={recorder.recordingUrl}
        result={result}
        loading={attempt.feedbackLoading}
        streamingLen={capture.streamingLen}
        retrySame={attempt.retrySame}
        round={attempt.round}
        savedMap={attempt.savedMap}
        scenario={scenario}
        sendChat={attempt.sendChat}
        session={session}
        setChatInput={attempt.setChatInput}
        startNewRound={rounds.handleFeedbackNext}
        actionsDisabled={capture.feedbackActionsDisabled}
        modeSwitch={modeSwitch}
        onShare={attempt.shareResult}
        t={t}
        toggleGap={attempt.toggleGap}
        transcript={attempt.transcript}
        userId={user.userId}
        shareBusy={attempt.shareBusy}
        shareLink={attempt.shareLink}
        shareStatus={attempt.shareStatus}
        onCloseShareLink={attempt.closeShareLink}
        onCopyShareLink={attempt.copyShareLink}
      />
    );
  }

  return (
    <PracticeActiveView
      discardRecording={capture.discardRecording}
      elapsed={recorder.elapsed}
      evalAnchorRef={capture.evalAnchorRef}
      evalElapsed={capture.evalElapsed}
      evaluate={capture.evaluate}
      freeTopic={freeTopic}
      handleRecordClick={pressClick}
      handleRecordPressEnd={pressEnd}
      handleRecordPressStart={pressStart}
      hintGaps={attempt.hintGaps}
      hintAttemptId={attempt.hintAttemptId}
      hintBusy={progressive.hintBusy}
      hintCount={progressive.hintCount}
      hintError={progressive.hintError}
      mode={mode}
      modeSwitch={modeSwitch}
      onChangeTopic={rounds.handleNextFreeRound}
      onNoTopic={capture.startNoTopic}
      pauseResumeRecording={recorder.pauseResumeCapture}
      pauseSupported={recorder.pauseSupported}
      paused={recorder.paused}
      pendingScenario={pendingScenario}
      phase={phase}
      revealNextHint={() => progressive.revealNextHint(session?._id)}
      round={attempt.round}
      scenario={scenario}
      session={session}
      startNewRound={rounds.startNewRound}
      startRecording={capture.startRecording}
      stopRecording={recorder.stopCapture}
      streamingLen={capture.streamingLen}
      t={t}
      transcriptionError={attempt.transcriptionError}
      transcript={attempt.transcript}
      setTranscript={attempt.setTranscript}
    />
  );
}
