import { useLayoutEffect, useRef } from "react";
import Icon from "../Icon.jsx";
import RecordingPlayer from "../RecordingPlayer.jsx";
import PracticeMedia from "./PracticeMedia.jsx";
import PracticeScenarioCard from "./PracticeScenarioCard.jsx";
import PracticeFreeCard from "./PracticeFreeCard.jsx";
import FeedbackGapList from "./FeedbackGapList.jsx";
import SelectableNoteText from "./SelectableNoteText.jsx";
import ResultFooterActions from "./ResultFooterActions.jsx";
import StandardAnswerCard from "./StandardAnswerCard.jsx";
import CoachChat from "./CoachChat.jsx";
import { useT } from "../../i18n/useI18n.js";

function ScoreBadge({ loading, score }) {
  const t = useT();
  const displayedScore = score == null ? "–" : Number(score).toFixed(1);
  return (
    <div className={`fb-score${loading ? " is-loading" : ""}`} aria-busy={loading || undefined}>
      <span className="fb-score-num">{loading ? "–" : displayedScore}</span>
      <span className="fb-score-unit">/ 9.0</span>
      <span className="fb-score-cap">{t("practice.ieltsBand")}</span>
    </div>
  );
}

function FeedbackPrompt({ scenario, session, t }) {
  const isFree = session?.mode === "free";
  return (
    <>
      {!isFree && (session?.videoUrl || session?.imageUrl) && (
        <PracticeMedia
          className="fb-img"
          imageUrl={session.imageUrl}
          videoUrl={session.videoUrl}
        />
      )}
      {isFree
        ? <PracticeFreeCard freeTopic={scenario?.freeTopic || session?.freeTopic || ""} t={t} />
        : <PracticeScenarioCard scenario={scenario} topic={session?.topic} t={t} />}
    </>
  );
}

function PendingFeedback({ streamingLen = 0, t, transcript }) {
  return (
    <section className="result-section result-loading" aria-live="polite">
      <h2 className="result-section-title">{t("practice.expressionSuggestions")}</h2>
      <div className="result-loading-transcript">
        <span>{t("practice.youSaid")}</span>
        <p>{transcript}</p>
      </div>
      <p className="result-loading-status">
        <i className="fb-generating-dot" aria-hidden="true" />
        {streamingLen > 0
          ? t("practice.writingChars", { n: streamingLen })
          : t("practice.aiReviewing")}
      </p>
    </section>
  );
}

function FeedbackProgress({ progress, t }) {
  const hasProgressDetails = Boolean(
    progress?.comment || progress?.fixed?.length || progress?.remaining?.length,
  );
  if (!hasProgressDetails) return null;

  return (
    <div className="fb-progress">
      {progress.comment && <p className="fb-progress-comment">{progress.comment}</p>}
      {progress.fixed?.length > 0 && (
        <div className="fb-progress-list fixed">
          <span className="label">{t("practice.usedThisTime")}</span>
          {progress.fixed.map((x, i) => <span key={i} className="chip">{x}</span>)}
        </div>
      )}
      {progress.remaining?.length > 0 && (
        <div className="fb-progress-list remaining">
          <span className="label">{t("practice.stillMissing")}</span>
          {progress.remaining.map((x, i) => <span key={i} className="chip">{x}</span>)}
        </div>
      )}
    </div>
  );
}

function FeedbackNotes({
  attemptId,
  loading,
  recordingUrl,
  result,
  round,
  savedMap,
  session,
  t,
  toggleGap,
  transcript,
  userId,
}) {
  const gaps = result.gaps ?? [];
  const hasAnswer = Boolean((result.standardAnswer || "").trim());
  return (
    <SelectableNoteText
      attemptId={attemptId}
      attemptIndex={Math.max(0, round - 1)}
      practiceId={session?._id}
      userId={userId}
    >
      {!loading && (
        <section className="result-section result-expression">
          <div className="result-section-head">
            <h2 className="result-section-title">{t("practice.expressionSuggestions")}</h2>
            {gaps.length > 0 && (
              <span className="result-section-meta">{t("practice.suggestionCount", { n: gaps.length })}</span>
            )}
          </div>

          {/* 你说的：本区块第一项，默认折叠，展开看原话并回放原声 */}
          {transcript && (
            <details className="fb-said">
              <summary>{t("practice.youSaid")}</summary>
              <div className="fb-said-body">
                <p className="fb-said-text">{transcript}</p>
                {recordingUrl && <RecordingPlayer src={recordingUrl} />}
              </div>
            </details>
          )}

          {gaps.length > 0 ? (
            <FeedbackGapList
              attemptId={attemptId}
              attemptIndex={Math.max(0, round - 1)}
              gaps={gaps}
              onToggleGap={toggleGap}
              practiceId={session?._id}
              savedMap={savedMap}
              showTitle={false}
            />
          ) : (
            <div className="fb-empty-feedback">
              {hasAnswer ? t("practice.noGaps") : t("practice.noUsableFeedback")}
            </div>
          )}
        </section>
      )}

      {!loading && <StandardAnswerCard
        answer={result.standardAnswer}
        attemptId={attemptId}
        notes={result.standardAnswerNotes}
        attemptIndex={Math.max(0, round - 1)}
        practiceId={session?._id}
        t={t}
      />}
    </SelectableNoteText>
  );
}

function FeedbackActions({ actionsDisabled = false, isFree, passed, retrySame, session, startNewRound, t }) {
  return (
    <div className="actions-row fb-actions">
      <button className="su-btn su-btn-primary" onClick={retrySame} disabled={actionsDisabled} style={{ flex: 2, height: 48 }}>
        <Icon name="refresh" size={16} />&nbsp;{t("practice.sayItAgain")}
      </button>
      <button className="su-btn su-btn-secondary" onClick={() => startNewRound(session?.scenarioId)} disabled={actionsDisabled} style={{ flex: 1, height: 48 }}>
        {t(isFree ? "practice.nextTopic" : passed ? "practice.nextScenario" : "practice.next")}&nbsp;<Icon name="next" size={16} />
      </button>
    </div>
  );
}

function FeedbackFooter({
  attemptId,
  onShare,
  onCloseShareLink,
  onCopyShareLink,
  result,
  round,
  session,
  shareBusy = false,
  shareLink = "",
  shareStatus = "",
  t,
  transcript,
}) {
  return (
    <ResultFooterActions
      attemptId={attemptId}
      attemptIndex={Math.max(0, (round ?? 1) - 1)}
      onShare={onShare}
      onCloseShareLink={onCloseShareLink}
      onCopyShareLink={onCopyShareLink}
      practiceId={session?._id}
      shareAriaLabel={t("practice.shareResult")}
      shareBusy={shareBusy}
      shareBusyLabel={t("practice.sharingResult")}
      shareLabel={t("session.share")}
      shareLink={shareLink}
      shareStatus={shareStatus}
      snapshot={{
        score: result.score,
        summary: result.summary,
        gaps: result.gaps,
        transcript,
        round,
      }}
    />
  );
}

function FeedbackOverview({ passed, progress, summary, t }) {
  return (
    <>
      {summary && <p className="fb-summary-line">{summary}</p>}
      {passed && <div className="fb-passed">{t("practice.soundedNative")}</div>}
      <FeedbackProgress progress={progress} t={t} />
    </>
  );
}

export default function PracticeFeedbackView({
  actionsDisabled,
  attemptId = "",
  chat,
  chatBusy,
  chatInput,
  modeSwitch,
  onShare,
  onCloseShareLink,
  onCopyShareLink,
  loading = false,
  streamingLen,
  recordingUrl = "",
  result,
  retrySame,
  round,
  savedMap,
  scenario,
  sendChat,
  session,
  setChatInput,
  shareBusy,
  shareLink,
  shareStatus,
  startNewRound,
  t,
  toggleGap,
  transcript,
  userId,
}) {
  const progress = result.progress;
  const passed = progress?.verdict === "passed";
  const isFree = session?.mode === "free";

  // 结果页首帧就停在分数处：题目卡与媒体留在上方可回看，不必从最顶开始。
  // 媒体有固定宽高比，图片/视频加载不会撑高页面把位置挤偏；
  // 流式结束、媒体加载和发音结果到达时都不再滚动。
  const scoreAnchorRef = useRef(null);
  useLayoutEffect(() => {
    scoreAnchorRef.current?.scrollIntoView?.({ block: "start", behavior: "auto" });
  }, []);

  return (
    <div className="practice-page fb-page fade-in">
      {modeSwitch}
      <FeedbackPrompt scenario={scenario} session={session} t={t} />

      <div className="fb-score-anchor" ref={scoreAnchorRef}>
        <ScoreBadge loading={loading} score={result.score} />
        {/* 首轮不挂轮次徽章：页面信息已经够密，重复第 2 次起才有比较意义 */}
        {(round ?? 1) > 1 && (
          <div>
            <span className="attempt-badge">{t("practice.attemptBadge", { n: round })}</span>
          </div>
        )}
      </div>

      {loading && <PendingFeedback streamingLen={streamingLen} t={t} transcript={transcript} />}

      {!loading && <FeedbackOverview passed={passed} progress={progress} summary={result.summary} t={t} />}
      <FeedbackNotes
        attemptId={attemptId}
        loading={loading}
        recordingUrl={recordingUrl}
        result={result}
        round={round}
        savedMap={savedMap}
        session={session}
        t={t}
        toggleGap={toggleGap}
        transcript={transcript}
        userId={userId}
      />
      {!loading && (
        <CoachChat chat={chat} chatBusy={chatBusy} chatInput={chatInput} sendChat={sendChat} setChatInput={setChatInput} t={t} />
      )}
      {/* 重说不封顶：重试按钮常驻；当前轮次由页面顶部徽章统一表达（首轮不显示徽章）。 */}
      {!loading && (
        <FeedbackActions
          actionsDisabled={actionsDisabled}
          isFree={isFree}
          passed={passed}
          retrySame={retrySame}
          session={session}
          startNewRound={startNewRound}
          t={t}
        />
      )}
      {!loading && (
        <FeedbackFooter
          attemptId={attemptId}
          onShare={onShare}
          onCloseShareLink={onCloseShareLink}
          onCopyShareLink={onCopyShareLink}
          result={result}
          round={round}
          session={session}
          shareBusy={shareBusy}
          shareLink={shareLink}
          shareStatus={shareStatus}
          t={t}
          transcript={transcript}
        />
      )}
    </div>
  );
}
