import Icon from "../Icon.jsx";

function StartRecordingControls({
  freeInfo,
  handleRecordClick,
  handleRecordPressEnd,
  handleRecordPressStart,
  isFree,
  onChangeTopic,
  onNoTopic,
  phase,
  session,
  startNewRound,
  startRecording,
  t,
}) {
  return (
    <div className="su-rec-wrap">
      <button
        className="su-rec"
        onPointerDown={() => handleRecordPressStart(startRecording)}
        onPointerUp={handleRecordPressEnd}
        onPointerLeave={handleRecordPressEnd}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => handleRecordClick(startRecording)}
        disabled={phase === "loading"}
      >
        <Icon name="mic" size={32} color="#fff" />
      </button>
      <div className="su-rec-label">{t("practice.tapToStart")}</div>
      {phase === "ready" && !isFree && session?.scenarioId && (
        <button
          className="su-skip"
          title={t("practice.tryAnother")}
          onClick={() => startNewRound(session.scenarioId)}
        >
          <Icon name="refresh" size={16} />
          <span>{t("practice.tryAnother")}</span>
        </button>
      )}
      {phase === "ready" && isFree && (
        <div className="free-actions">
          {freeInfo && (
            <button className="su-skip" title={t("practice.freeChangeTopic")} onClick={onChangeTopic}>
              <Icon name="refresh" size={16} />
              <span>{t("practice.freeChangeTopic")}</span>
            </button>
          )}
          <button className="su-btn su-btn-secondary free-no-topic" onClick={onNoTopic}>
            {t("practice.freeNoTopic")}
          </button>
        </div>
      )}
    </div>
  );
}

function StopRecordingControls({
  discardRecording,
  handleRecordClick,
  handleRecordPressEnd,
  handleRecordPressStart,
  paused,
  pauseResumeRecording,
  pauseSupported,
  stopRecording,
  t,
}) {
  return (
    <div className="su-rec-wrap">
      <div className="su-rec-row">
        {pauseSupported && (
          <button
            className="su-rec-side"
            title={paused ? t("practice.resume") : t("practice.pause")}
            onClick={pauseResumeRecording}
          >
            <Icon name={paused ? "play" : "pause"} size={20} />
          </button>
        )}
        <button
          className={"su-rec recording" + (paused ? " paused" : "")}
          onPointerDown={() => handleRecordPressStart(stopRecording)}
          onPointerUp={handleRecordPressEnd}
          onPointerLeave={handleRecordPressEnd}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => handleRecordClick(stopRecording)}
        >
          <Icon name="stop" size={28} color="#fff" />
        </button>
        <button
          className="su-rec-side"
          title={t("practice.discard")}
          onClick={discardRecording}
        >
          <Icon name="trash" size={20} />
        </button>
      </div>
      <div className="su-rec-label">{paused ? t("practice.tapToResume") : t("practice.tapToStop")}</div>
      <div className="su-rec-hint">{t("practice.stopHint")}</div>
    </div>
  );
}

function EvaluationControls({ evalAnchorRef, evalElapsed, streamingLen, t }) {
  return (
    <>
      <div className="actions-row">
        <button className="su-btn su-btn-secondary" disabled style={{ flex: 1, opacity: 0.5 }}>
          <Icon name="refresh" size={16} />&nbsp;{t("practice.redo")}
        </button>
        <button className="su-btn su-btn-primary disabled" style={{ flex: 2 }}>
          <span className="spin" />&nbsp;{t("practice.aiReviewing")} {evalElapsed > 0 && <span style={{ marginLeft: 4, opacity: 0.8 }}>({evalElapsed}s)</span>}
        </button>
      </div>
      <p ref={evalAnchorRef} style={{
        fontFamily: "var(--ff-cn)", fontSize: 12, color: "var(--ink-3)",
        textAlign: "center", marginTop: 14, lineHeight: 1.6,
      }}>
        {streamingLen > 0
          ? t("practice.writingChars", { n: streamingLen })
          : evalElapsed < 15
          ? t("practice.checkingTask")
          : evalElapsed < 40
          ? t("practice.comparingNative")
          : t("practice.takingLonger")}
      </p>
    </>
  );
}

export default function PracticeRecordingControls({
  discardRecording,
  elapsed,
  evalAnchorRef,
  evalElapsed,
  evaluate,
  freeInfo,
  handleRecordClick,
  handleRecordPressEnd,
  handleRecordPressStart,
  isFree,
  onChangeTopic,
  onNoTopic,
  paused,
  pauseResumeRecording,
  pauseSupported,
  phase,
  session,
  startNewRound,
  startRecording,
  stopRecording,
  streamingLen,
  t,
  transcript,
}) {
  return (
    <>
      {phase === "recording" && (
        <div className="su-rec-meta">
          <span className={"rec-dot" + (paused ? " paused" : "")}>{paused ? t("practice.paused") : t("practice.rec")}</span>
          <span className="elapsed">{elapsed}</span>
        </div>
      )}

      <div style={{ height: phase === "review" || phase === "evaluating" ? 18 : 30 }} />

      {(phase === "loading" || phase === "ready") && (
        <StartRecordingControls
          freeInfo={freeInfo}
          handleRecordClick={handleRecordClick}
          handleRecordPressEnd={handleRecordPressEnd}
          handleRecordPressStart={handleRecordPressStart}
          isFree={isFree}
          onChangeTopic={onChangeTopic}
          onNoTopic={onNoTopic}
          phase={phase}
          session={session}
          startNewRound={startNewRound}
          startRecording={startRecording}
          t={t}
        />
      )}
      {phase === "recording" && (
        <StopRecordingControls
          discardRecording={discardRecording}
          handleRecordClick={handleRecordClick}
          handleRecordPressEnd={handleRecordPressEnd}
          handleRecordPressStart={handleRecordPressStart}
          paused={paused}
          pauseResumeRecording={pauseResumeRecording}
          pauseSupported={pauseSupported}
          stopRecording={stopRecording}
          t={t}
        />
      )}

      {phase === "transcribing" && (
        <div className="su-rec-wrap">
          <button className="su-rec recording" disabled style={{ opacity: 0.6 }}>
            <span className="spin" />
          </button>
          <div className="su-rec-label">{t("practice.transcribingShort")}</div>
        </div>
      )}

      {phase === "review" && (
        <div className="actions-row">
          <button className="su-btn su-btn-secondary" style={{ flex: 1 }} onClick={startRecording}>
            <Icon name="refresh" size={16} />&nbsp;{t("practice.redo")}
          </button>
          <button className="su-btn su-btn-primary" style={{ flex: 2 }} onClick={() => evaluate()} disabled={!transcript.trim()}>
            {t("practice.getFeedback")}
          </button>
        </div>
      )}

      {phase === "evaluating" && (
        <EvaluationControls evalAnchorRef={evalAnchorRef} evalElapsed={evalElapsed} streamingLen={streamingLen} t={t} />
      )}
    </>
  );
}
