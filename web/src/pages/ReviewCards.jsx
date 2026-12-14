import Icon from "../components/Icon.jsx";
import SpeakBtn from "../components/SpeakBtn.jsx";
import { kindOf } from "./reviewItemStatus.js";

function ReviewAnswer({ w, genWord, practiceThisWord, t }) {
  return (
    <>
      <p className="rv-card-a">{w.expression}<SpeakBtn attemptIndex={w.attemptIndex} text={w.expression} practiceId={w.practiceId} purpose="review" /></p>
      {w.note && <p className="rv-card-note">{w.note}</p>}
      {w.contextSentence && (
        <p className="rv-card-ctx">{w.contextSentence}<SpeakBtn attemptIndex={w.attemptIndex} text={w.contextSentence} practiceId={w.practiceId} purpose="review" /></p>
      )}
      <button
        className="su-btn su-btn-primary rv-practice-btn"
        onClick={(e) => { e.stopPropagation(); practiceThisWord(w); }}
        disabled={!!genWord}
      >
        {genWord === w._id
          ? <><span className="spin" />&nbsp;{t("review.creating")}</>
          : <><Icon name="spark" size={15} />&nbsp;{t("review.practiceThisWord")}</>}
      </button>
    </>
  );
}

function ReviewQuiz({ quiz, pickOption, closeQuiz, w, genWord, practiceThisWord, t }) {
  const quizPickedCorrect = quiz.picked === quiz.correct;
  return (
    <>
      <div className="rv-card-label answer">{t("review.quizTitle")}</div>
      <div className="rv-quiz-options">
        {quiz.options.map((opt) => {
          const state = !quiz.picked ? "" : opt === quiz.correct ? " correct" : opt === quiz.picked ? " wrong" : " dim";
          return (
            <button
              key={opt}
              className={`rv-quiz-opt${state}`}
              disabled={!!quiz.picked}
              onClick={(e) => { e.stopPropagation(); pickOption(opt); }}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {quiz.picked && (
        <>
          <p className={`rv-quiz-verdict${quizPickedCorrect ? " ok" : ""}`}>
            {quizPickedCorrect ? t("review.quizCorrect") : t("review.quizWrong")}
          </p>
          <ReviewAnswer w={w} genWord={genWord} practiceThisWord={practiceThisWord} t={t} />
          <button
            className="su-btn su-btn-secondary rv-next-btn"
            onClick={(e) => { e.stopPropagation(); closeQuiz(); }}
          >
            {t("review.nextCard")}&nbsp;<Icon name="next" size={15} />
          </button>
        </>
      )}
    </>
  );
}

function ReviewPrompt({ w, translateFailed, t }) {
  return (
    <>
      <div className="rv-card-label">
        <span className={`rv-kind-tag ${kindOf(w)}`}>
          {kindOf(w) === "note" ? t("review.kindNote") : t("review.kindMistake")}
        </span>
        {t("review.chinesePrompt")}
      </div>
      {w.chinese ? (
        <p className="rv-card-q rv-card-zh">{w.chinese}</p>
      ) : translateFailed[w._id] ? (
        <p className="rv-card-q rv-card-fallback">{t("review.translateFailed")}</p>
      ) : (
        <p className="rv-card-q rv-card-loading"><span className="spin" />&nbsp;{t("review.translating")}</p>
      )}
      <span className="rv-tap-hint">{t("review.tapToReveal")}</span>
    </>
  );
}

function ReviewRevealedCard({ w, genWord, practiceThisWord, handleReview, t }) {
  return (
    <>
      <div className="rv-card-label answer">{t("review.nativeVersion")}</div>
      <ReviewAnswer w={w} genWord={genWord} practiceThisWord={practiceThisWord} t={t} />
      <div className="rv-verdict-row">
        <button
          className="su-btn su-btn-secondary"
          style={{ flex: 1, height: 46 }}
          onClick={(e) => { e.stopPropagation(); handleReview(false); }}
        >
          {t("review.forgot")}
        </button>
        <button
          className="su-btn su-btn-primary"
          style={{ flex: 1, height: 46 }}
          onClick={(e) => { e.stopPropagation(); handleReview(true); }}
        >
          {t("review.gotIt")}
        </button>
      </div>
    </>
  );
}

export default function ReviewCards({
  closeQuiz,
  dueCount,
  fetchItems,
  genWord,
  handleReview,
  idx,
  items,
  kindCounts,
  kindFilter,
  pickOption,
  practiceThisWord,
  queue,
  current,
  quiz,
  resetCardState,
  retiredNow,
  revealCard,
  setKindFilter,
  setRetiredNow,
  setView,
  showAnswer,
  t,
  translateFailed,
}) {
  const done = idx >= queue.length;
  return (
    <div className="review-cards-page fade-in">
      <div className="rv-head">
        <h2>{t("review.title")}</h2>
        <button className="rv-list-toggle" onClick={() => setView("list")}>
          {t("review.allCount", { n: items.length })} <Icon name="next" size={14} />
        </button>
      </div>

      <div className="rv-kind-filter">
        {[["all", t("review.kindAll")], ["mistake", t("review.kindMistake")], ["note", t("review.kindNote")]].map(([k, label]) => (
          <button
            key={k}
            className={`rv-kind-chip${kindFilter === k ? " active" : ""}`}
            onClick={() => { setKindFilter(k); resetCardState(); }}
          >
            {label} {kindCounts[k]}
          </button>
        ))}
      </div>

      {done ? (
        queue.length === 0 && items.length > 0 ? (
          <div className="rv-done">
            <p className="rv-done-title">{t("review.emptyKind")}</p>
          </div>
        ) : (
          <div className="rv-done">
            <div className="rv-done-check"><Icon name="check" size={30} color="var(--ok)" /></div>
            <p className="rv-done-title">{t("review.doneTitle")}</p>
            <p className="rv-done-sub">{t("review.doneSub", { n: dueCount })}</p>
            {retiredNow > 0 && (
              <p className="rv-done-sub rv-done-retired">{t("review.doneRetired", { n: retiredNow })}</p>
            )}
            <button
              className="su-btn su-btn-secondary"
              style={{ maxWidth: 220 }}
              onClick={() => { resetCardState(); setRetiredNow(0); fetchItems(); }}
            >
              <Icon name="refresh" size={15} />&nbsp;{t("review.goAgain")}
            </button>
          </div>
        )
      ) : (
        <>
          <div className="rv-progress">{t("review.progress", { cur: idx + 1, total: queue.length })}</div>
          <div className="rv-card" onClick={revealCard}>
            {!showAnswer ? (
              <ReviewPrompt w={current} translateFailed={translateFailed} t={t} />
            ) : quiz ? (
              <ReviewQuiz
                quiz={quiz}
                pickOption={pickOption}
                closeQuiz={closeQuiz}
                w={current}
                genWord={genWord}
                practiceThisWord={practiceThisWord}
                t={t}
              />
            ) : (
              <ReviewRevealedCard
                w={current}
                genWord={genWord}
                practiceThisWord={practiceThisWord}
                handleReview={handleReview}
                t={t}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
