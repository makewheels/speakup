import Icon from "../components/Icon.jsx";
import SpeakBtn from "../components/SpeakBtn.jsx";
import { isDue, isMastered, kindOf } from "./reviewItemStatus.js";

export default function ReviewList({
  genWord,
  pendingDeleteId,
  practiceThisWord,
  queue,
  requestDelete,
  restoreItem,
  retired,
  retiredOpen,
  setRetiredOpen,
  setView,
  t,
}) {
  // ── 全部列表（次要视图，错题 / 笔记分组）─────────────────
  const renderRow = (w) => {
    const mastered = isMastered(w);
    const due = isDue(w);
    const confirmingDelete = pendingDeleteId === w._id;
    return (
      <div key={w._id} className="review-card">
        <div className="review-card-body">
          {w.chinese && <div className="review-zh">{w.chinese}</div>}
          <div className="review-better">
            {w.expression}<SpeakBtn attemptIndex={w.attemptIndex} text={w.expression} practiceId={w.practiceId} purpose="review" />
          </div>
          {w.note && <div className="review-why">{w.note}</div>}
          <div className="review-foot">
            <button className="review-cta-btn" onClick={() => practiceThisWord(w)} disabled={!!genWord}>
              {genWord === w._id
                ? <><span className="spin" />&nbsp;{t("review.creating")}</>
                : <><Icon name="spark" size={12} /> {t("review.practiceThis")}</>}
            </button>
            <span className={`review-status${due ? " due" : mastered ? " mastered" : ""}`}>
              {mastered ? t("review.mastered") : due ? t("review.due") : t("review.learning")}
            </span>
          </div>
        </div>
        <button
          className={`review-del${confirmingDelete ? " confirming" : ""}`}
          onClick={(e) => requestDelete(e, w._id)}
          aria-label={t("common.delete")}
        >
          {confirmingDelete ? t("common.confirm") : <Icon name="trash" size={15} />}
        </button>
      </div>
    );
  };

  const mistakeRows = queue.filter((w) => kindOf(w) === "mistake");
  const noteRows = queue.filter((w) => kindOf(w) === "note");

  return (
    <div className="review-page">
      <div className="rv-head">
        <h2>{t("review.allItemsTitle")}</h2>
        <button className="rv-list-toggle" onClick={() => setView("cards")}>
          <Icon name="back" size={14} /> {t("review.flashcards")}
        </button>
      </div>
      {mistakeRows.length > 0 && (
        <>
          <div className="rv-list-section-label">{t("review.kindMistake")} · {mistakeRows.length}</div>
          {mistakeRows.map(renderRow)}
        </>
      )}
      {noteRows.length > 0 && (
        <>
          <div className="rv-list-section-label note">{t("review.kindNote")} · {noteRows.length}</div>
          {noteRows.map(renderRow)}
        </>
      )}
      {retired.length > 0 && (
        <div className="rv-retired-section">
          <button className="rv-retired-toggle" onClick={() => setRetiredOpen(!retiredOpen)}>
            {t("review.archivedCount", { n: retired.length })}
            <span className={`rv-retired-arrow${retiredOpen ? " open" : ""}`}>
              <Icon name="next" size={14} />
            </span>
          </button>
          {retiredOpen && retired.map((w) => (
            <div key={w._id} className="review-card rv-retired-card">
              <div className="review-card-body">
                {w.chinese && <div className="review-zh">{w.chinese}</div>}
                <div className="review-better">
                  {w.expression}<SpeakBtn attemptIndex={w.attemptIndex} text={w.expression} practiceId={w.practiceId} purpose="review" />
                </div>
                <div className="review-foot">
                  <button className="review-cta-btn" onClick={() => restoreItem(w._id)}>
                    <Icon name="refresh" size={12} /> {t("review.restore")}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="list-end">{t("common.endOfList")}</p>
    </div>
  );
}
