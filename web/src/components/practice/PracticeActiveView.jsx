import PracticeRecordingControls from "./PracticeRecordingControls.jsx";
import SpeakBtn from "../SpeakBtn.jsx";
import PracticeMedia from "./PracticeMedia.jsx";
import PracticeScenarioCard from "./PracticeScenarioCard.jsx";
import PracticeFreeCard from "./PracticeFreeCard.jsx";

function preferenceNoticeKey(match) {
  if (match === "relaxedDifficulty") return "practicePrefs.matchRelaxedDifficulty";
  if (match === "relaxedPurpose") return "practicePrefs.matchRelaxedPurpose";
  if (match === "fallback") return "practicePrefs.matchFallback";
  return "";
}

function SpeakBtns({ attemptId, attemptIndex, text, practiceId }) {
  return (
    <SpeakBtn
      attemptId={attemptId}
      attemptIndex={attemptIndex}
      practiceId={practiceId}
      purpose="correction"
      text={text}
    />
  );
}

// 阶段提示文案 —— 跟随语言切换，所以在组件内构造
function buildPrompts(mode, t) {
  return {
    loading:      mode === "free" ? t("practice.freeLoading") : t("practice.loading"),
    ready:        "",
    recording:    t("practice.listening"),
    transcribing: t("practice.transcribing"),
    review:       t("practice.review"),
    evaluating:   t("practice.evaluating"),
    feedback:     "",
  };
}

function PracticeMediaHeader({ hasAttemptBadge, isFree, pendingScenario, phase, round, session, t }) {
  const loading = phase === "loading";
  const showMedia = !loading && !isFree;
  return (
    <>
      {/* 第一次尝试不展示 attempt 徽章（第 1 次是默认状态，无需标注）；重说后才显示 */}
      {hasAttemptBadge && (
        <div className="attempt-badge-row">
          <span className="attempt-badge">{t("practice.attemptBadge", { n: round })}</span>
        </div>
      )}
      <PracticeMedia
        className={"su-img" + (loading ? " loading" : "")}
        imageUrl={showMedia ? (session?.imageUrl || pendingScenario?.imageUrl || "") : ""}
        videoUrl={showMedia ? (session?.videoUrl || pendingScenario?.videoUrl || "") : ""}
      />
    </>
  );
}

function PracticePromptCard({ freeInfo, isFree, phase, scenario, session, t }) {
  return (
    <>
      {phase !== "loading" && (isFree
        ? <PracticeFreeCard freeTopic={freeInfo?.text || ""} zh={freeInfo?.zh || ""} t={t} />
        : <PracticeScenarioCard scenario={scenario} topic={session?.topic} t={t} />)}

      {phase !== "loading" && preferenceNoticeKey(session?.preferenceMatch) && (
        <div className="pref-match-note">
          {t(preferenceNoticeKey(session.preferenceMatch))}
        </div>
      )}
    </>
  );
}

function PreviousRoundHints({ hintGaps, phase, t, hintAttemptId, round, session }) {
  return (
    <>
      {hintGaps.length > 0 && phase !== "loading" && (
        <div className="sc-hintbar">
          💡 {t("practice.tryToUse")}
          {hintGaps.map((g, i) => (
            <span key={i} className="sc-hint-item">
              <b>{g.better}</b>
              <SpeakBtns
                attemptId={hintAttemptId}
                attemptIndex={Math.max(0, (round ?? 1) - 2)}
                text={g.better}
                practiceId={session?._id}
              />
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function canRevealHints(isFree, session, phase) {
  return !isFree
    && session
    && session.scenario?.interactionType === "progressive_hints"
    && ["ready", "recording", "transcribing", "review", "evaluating"].includes(phase);
}

function ProgressiveHints({ hintBusy, hintCount, hintError, isFree, phase, revealNextHint, session, t }) {
  // 渐进式提示：按钮只在已创建的渐进式 Session 中出现；待开始预览不出现。
  // 已显示前缀按服务端 revealedHintCount 恢复，累计保留，不替换。
  const scenarioHints = session?.scenario?.hints ?? [];
  const revealedHints = scenarioHints.slice(0, Math.max(0, hintCount ?? 0));
  const hintsExhausted = scenarioHints.length > 0 && revealedHints.length >= scenarioHints.length;
  const showProgressiveHints = canRevealHints(isFree, session, phase);
  return (
    <>
      {showProgressiveHints && (
        <div className="sc-hints">
          {revealedHints.length > 0 && (
            <ul className="sc-hints-list" aria-live="polite">
              {revealedHints.map((h, i) => <li key={i}>{h}</li>)}
            </ul>
          )}
          {hintsExhausted ? (
            <div className="sc-hints-done" role="status">{t("practice.hintExhausted")}</div>
          ) : (
            <button
              type="button"
              className="su-btn su-btn-secondary sc-hints-btn"
              onClick={revealNextHint}
              disabled={hintBusy}
            >
              {hintBusy
                ? t("practice.hintLoading")
                : revealedHints.length === 0
                ? t("practice.hintFirst")
                : t("practice.hintMore")}
            </button>
          )}
          {hintError && <div className="sc-hints-error" role="alert">{hintError}</div>}
        </div>
      )}
    </>
  );
}

function PracticeTranscript({ phase, setTranscript, t, transcript, transcriptionError }) {
  return (
    <>
      {(phase === "recording" || phase === "transcribing" || phase === "evaluating") && (
        <div className={"su-transcript" + (!transcript ? " empty" : "")}>
          {transcript ||
            (phase === "recording"
              ? t("practice.willTranscribe")
              : phase === "transcribing"
              ? t("practice.transcribingDots")
              : t("practice.yourWordsHere"))}
          {phase === "recording" && <span className="live-dot" />}
        </div>
      )}

      {phase === "review" && (
        <>
          <textarea
            aria-label={t("practice.transcriptInputLabel")}
            className="su-transcript su-transcript-input"
            onChange={(event) => setTranscript(event.target.value)}
            placeholder={t("practice.transcriptPlaceholder")}
            rows={4}
            value={transcript}
          />
          {transcriptionError && (
            <p className="su-transcript-fallback" role="status">
              {t("practice.manualTranscriptHint")}
            </p>
          )}
        </>
      )}
    </>
  );
}

export default function PracticeActiveView({
  discardRecording,
  elapsed,
  evalAnchorRef,
  evalElapsed,
  evaluate,
  freeTopic,
  handleRecordClick,
  handleRecordPressEnd,
  handleRecordPressStart,
  hintGaps,
  hintAttemptId,
  hintBusy,
  hintCount,
  hintError,
  mode,
  modeSwitch,
  onChangeTopic,
  onNoTopic,
  paused,
  pauseResumeRecording,
  pauseSupported,
  pendingScenario,
  phase,
  revealNextHint,
  round,
  scenario,
  session,
  startNewRound,
  startRecording,
  stopRecording,
  streamingLen,
  t,
  transcriptionError,
  transcript,
  setTranscript,
}) {
  const isFree = mode === "free";
  const prompts = buildPrompts(mode, t);
  // 话题展示：优先当前抽到的话题；刷新后从会话快照还原（zh 不在快照里，可空）
  const freeInfo = freeTopic
    || (isFree && session?.freeTopic
      ? { _id: session.freeTopicId || "", text: session.freeTopic, zh: "" }
      : null);
  return (
    <div className="practice-page">
      {modeSwitch}
      <PracticeMediaHeader
        hasAttemptBadge={phase !== "loading" && (round ?? 1) > 1}
        isFree={isFree}
        pendingScenario={pendingScenario}
        phase={phase}
        round={round}
        session={session}
        t={t}
      />
      <PracticePromptCard freeInfo={freeInfo} isFree={isFree} phase={phase} scenario={scenario} session={session} t={t} />
      <PreviousRoundHints
        hintAttemptId={hintAttemptId}
        hintGaps={hintGaps}
        phase={phase}
        round={round}
        session={session}
        t={t}
      />
      <ProgressiveHints
        hintBusy={hintBusy}
        hintCount={hintCount}
        hintError={hintError}
        isFree={isFree}
        phase={phase}
        revealNextHint={revealNextHint}
        session={session}
        t={t}
      />
      <p className="su-prompt">{prompts[phase]}</p>
      <PracticeTranscript
        phase={phase}
        setTranscript={setTranscript}
        t={t}
        transcript={transcript}
        transcriptionError={transcriptionError}
      />

      <PracticeRecordingControls
        discardRecording={discardRecording}
        elapsed={elapsed}
        evalAnchorRef={evalAnchorRef}
        evalElapsed={evalElapsed}
        evaluate={evaluate}
        freeInfo={freeInfo}
        handleRecordClick={handleRecordClick}
        handleRecordPressEnd={handleRecordPressEnd}
        handleRecordPressStart={handleRecordPressStart}
        isFree={isFree}
        onChangeTopic={onChangeTopic}
        onNoTopic={onNoTopic}
        paused={paused}
        pauseResumeRecording={pauseResumeRecording}
        pauseSupported={pauseSupported}
        phase={phase}
        session={session}
        startNewRound={startNewRound}
        startRecording={startRecording}
        stopRecording={stopRecording}
        streamingLen={streamingLen}
        t={t}
        transcript={transcript}
      />
    </div>
  );
}
