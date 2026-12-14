import { useState } from "react";
import RecordingPlayer from "./RecordingPlayer.jsx";
import PracticeMedia from "./practice/PracticeMedia.jsx";
import PracticeScenarioCard from "./practice/PracticeScenarioCard.jsx";
import PracticeFreeCard from "./practice/PracticeFreeCard.jsx";
import FeedbackGapList from "./practice/FeedbackGapList.jsx";
import SelectableNoteText from "./practice/SelectableNoteText.jsx";
import ResultFooterActions from "./practice/ResultFooterActions.jsx";
import StandardAnswerCard from "./practice/StandardAnswerCard.jsx";
import { formatDateTime } from "../lib/formatDateTime.js";
import { useT } from "../i18n/useI18n.js";
import CoachChat from "./practice/CoachChat.jsx";

const EMOJI_BLOCK_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu;
const EMOJI_JOINER_RE = new RegExp("[\\uFE00-\\uFE0F\\u200D]", "gu");

const stripEmoji = (s = "") =>
  s
    .replace(EMOJI_BLOCK_RE, "")
    .replace(EMOJI_JOINER_RE, "")
    .replace(/^[\s·•・]+/, "")
    .replace(/\s{2,}/g, " ")
    .trim();

function SessionHero({ headerAction, hasAttempts, session, showAttemptVideo, subtitle, t }) {
  const showHeaderImage = Boolean(session?.imageUrl && !showAttemptVideo && hasAttempts);
  return (
    <div className="detail-hero">
      {showHeaderImage ? (
        <PracticeMedia
          className="detail-hero-media"
          imageUrl={session.imageUrl}
        />
      ) : hasAttempts && !showAttemptVideo ? (
        <div className="detail-hero-placeholder" />
      ) : null}
      <div className="detail-hero-info">
        <div className="detail-topic">
          {stripEmoji(session.title || session.topic || t("history.defaultTitle"))}
          {/* 自由说会话（mode=free）打徽章；旧数据无 mode 按场景题，不显示 */}
          {session.mode === "free" && <span className="chip free free-badge">{t("history.freeBadge")}</span>}
        </div>
        <div className="detail-when">{formatDateTime(session.createdAt)}</div>
        {subtitle && <div className="detail-subtitle">{subtitle}</div>}
      </div>
      {headerAction && <div className="detail-hero-action">{headerAction}</div>}
    </div>
  );
}

function SessionPreview({ readOnly, session, t }) {
  const hasMedia = session?.videoUrl || session?.imageUrl;
  const scenario = session?.scenario || session;
  return (
    <div className="session-practice-preview">
      {hasMedia && (
        <PracticeMedia
          className="session-practice-media"
          imageUrl={session.imageUrl}
          videoUrl={session.videoUrl}
        />
      )}
      {scenario?.kind === "free"
        ? <PracticeFreeCard freeTopic={scenario.freeTopic || ""} t={t} />
        : <PracticeScenarioCard scenario={scenario} topic={session?.topic} t={t} />}
      {!readOnly && <div className="page-msg">{t("session.noFeedback")}</div>}
    </div>
  );
}

function AttemptTabs({ idx, rawAttempts, setSel, t }) {
  return (
    <div className="attempt-tabs">
      {rawAttempts.map((_, i) => (
        <button
          key={i}
          className={"attempt-tab" + (i === idx ? " active" : "")}
          onClick={() => setSel(i)}
        >
          {t("session.attempt", { n: i + 1 })}
        </button>
      ))}
    </div>
  );
}

function AttemptDetails({
  attempt,
  attemptId,
  idx,
  noteUserId = "",
  practiceId,
  readOnly,
  recordingUrl,
  t,
}) {
  const canSpeak = !readOnly; // 付费 TTS 朗读只对本人开放
  return (
    <>
      <div className="attempt-header">
        <span className="attempt-idx">{t("session.attempt", { n: idx + 1 })}</span>
        {attempt.createdAt && <span className="attempt-time">{formatDateTime(attempt.createdAt)}</span>}
      </div>
      {recordingUrl && <RecordingPlayer src={recordingUrl} />}

      {attempt.score != null && (
        <div className="fb-score">
          <span className="fb-score-num">{Number(attempt.score).toFixed(1)}</span>
          <span className="fb-score-unit">/ 9.0</span>
          <span className="fb-score-cap">{t("practice.ieltsBand")}</span>
        </div>
      )}

      {attempt.summary && <p className="fb-summary-line">{attempt.summary}</p>}

      <SelectableNoteText
        attemptId={attemptId}
        attemptIndex={idx}
        practiceId={practiceId}
        userId={readOnly ? "" : noteUserId}
      >
        {(attempt.gaps || []).length > 0 && (
          <section className="result-section result-expression">
            <div className="result-section-head">
              <h2 className="result-section-title">{t("practice.expressionSuggestions")}</h2>
              <span className="result-section-meta">{t("practice.suggestionCount", { n: attempt.gaps.length })}</span>
            </div>
            <FeedbackGapList
              attemptId={attemptId}
              attemptIndex={idx}
              canSpeak={canSpeak}
              gaps={attempt.gaps}
              practiceId={practiceId}
              showTitle={false}
            />
          </section>
        )}

        <StandardAnswerCard
          answer={attempt.standardAnswer}
          attemptId={attemptId}
          attemptIndex={idx}
          canSpeak={canSpeak}
          notes={attempt.standardAnswerNotes}
          practiceId={practiceId}
          t={t}
        />
      </SelectableNoteText>
    </>
  );
}

function ArchivedChat({ chat, t }) {
  if (!(chat?.length > 0)) return null;

  return (
    <div className="fb-chat">
      <h2 className="result-section-title">{t("practice.askTheCoach")}</h2>
      {chat.map((m, k) => (
        <div key={k} className={"fb-chat-msg " + m.role}>{m.content}</div>
      ))}
    </div>
  );
}

function SessionCoachChat({ chat = [], chatBusy = false, chatInput = "", onSend = () => {}, setChatInput = () => {}, t }) {
  return (
    <CoachChat chat={chat} chatBusy={chatBusy} chatInput={chatInput} sendChat={onSend} setChatInput={setChatInput} t={t} />
  );
}

function SessionFooter({
  attempt,
  attemptId,
  idx,
  onShare = null,
  onCloseShareLink = null,
  onCopyShareLink = null,
  onUnshare = null,
  practiceId,
  shareBusy = false,
  shareLink = "",
  shareStatus = "",
  t,
}) {
  return (
    <ResultFooterActions
      attemptId={attemptId}
      attemptIndex={idx}
      onShare={onShare}
      onCloseShareLink={onCloseShareLink}
      onCopyShareLink={onCopyShareLink}
      onUnshare={onUnshare}
      practiceId={practiceId}
      shareAriaLabel={t("practice.shareResult")}
      shareBusy={shareBusy}
      shareBusyLabel={t("practice.sharingResult")}
      shareLabel={t("session.share")}
      shareLink={shareLink}
      shareStatus={shareStatus}
      snapshot={{
        score: attempt.score,
        summary: attempt.summary,
        gaps: attempt.gaps,
        transcript: attempt.transcript,
        round: idx + 1,
      }}
      stopSharingLabel={t("session.stopSharing")}
    />
  );
}

function getAttemptId(attempt) {
  return attempt?.attemptId || attempt?._id || "";
}

function getRecordingUrl(session, idx, attempt) {
  const recordings = session?.recordings || [];
  const legacyRecording = recordings.find((item) => item.attemptIndex === idx) || recordings[idx];
  return attempt?.recordingUrl || legacyRecording?.url;
}

/**
 * 练习展示组件（详情页 + 分享页共用）。
 * 纯展示 + Attempt tab 切换。
 * Props:
 *  - session：练习数据
 *  - readOnly：true=分享页（隐藏付费朗读 SpeakBtn 和追问输入，chat 只读）
 *  - subtitle：标题下方副标题（如分享页「由 xxx 分享」）
 *  - 追问（仅 owner 模式）：chat / chatInput / setChatInput / onSend / chatBusy
 */
export default function SessionView({
  session,
  readOnly,
  subtitle,
  headerAction,
  initialAttemptId,
  chat,
  chatInput,
  setChatInput,
  onSend,
  chatBusy,
  noteUserId,
  onShare,
  onCloseShareLink,
  onCopyShareLink,
  onUnshare,
  shareBusy,
  shareLink,
  shareStatus,
}) {
  const t = useT();
  const practiceId = session?._id;
  const rawAttempts = session?.attempts || [];
  const showAttemptVideo = Boolean(session?.videoUrl && rawAttempts.length > 0);

  // 带 attempt 参数的分享链接精确打开对应轮次；旧链接仍默认最新一轮。
  const [sel, setSel] = useState(() => {
    const requested = initialAttemptId
      ? rawAttempts.findIndex(
        (item) => getAttemptId(item) === initialAttemptId,
      )
      : -1;
    return requested >= 0 ? requested : Math.max(0, rawAttempts.length - 1);
  });
  const idx = Math.min(sel, rawAttempts.length - 1);
  const attempt = rawAttempts[idx];
  const recordingUrl = getRecordingUrl(session, idx, attempt);
  const attemptId = getAttemptId(attempt);
  const isLatest = idx === rawAttempts.length - 1;

  return (
    <div className="session-view">
      <SessionHero
        headerAction={headerAction}
        hasAttempts={rawAttempts.length > 0}
        session={session}
        showAttemptVideo={showAttemptVideo}
        subtitle={subtitle}
        t={t}
      />

      {showAttemptVideo && (
        <PracticeMedia
          className="session-practice-media session-detail-video"
          imageUrl={session.imageUrl}
          videoUrl={session.videoUrl}
        />
      )}

      {rawAttempts.length === 0 ? (
        <SessionPreview readOnly={readOnly} session={session} t={t} />
      ) : (
        <>
          {rawAttempts.length > 1 && (
            <AttemptTabs idx={idx} rawAttempts={rawAttempts} setSel={setSel} t={t} />
          )}

          <div className="attempt-block">
            <AttemptDetails
              attempt={attempt}
              attemptId={attemptId}
              idx={idx}
              noteUserId={noteUserId}
              practiceId={practiceId}
              readOnly={readOnly}
              recordingUrl={recordingUrl}
              t={t}
            />
            {!readOnly && isLatest ? (
              <SessionCoachChat
                chat={chat}
                chatBusy={chatBusy}
                chatInput={chatInput}
                onSend={onSend}
                setChatInput={setChatInput}
                t={t}
              />
            ) : (
              <ArchivedChat chat={attempt.chat} t={t} />
            )}
            {!readOnly && (
              <SessionFooter
                key={idx}
                attempt={attempt}
                attemptId={attemptId}
                idx={idx}
                onShare={onShare}
                onCloseShareLink={onCloseShareLink}
                onCopyShareLink={onCopyShareLink}
                onUnshare={onUnshare}
                practiceId={practiceId}
                shareBusy={shareBusy}
                shareLink={shareLink}
                shareStatus={shareStatus}
                t={t}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
