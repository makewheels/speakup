import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "../context/useUser.js";
import { useT } from "../i18n/useI18n.js";
import { api } from "../api/client.js";
import Icon from "../components/Icon.jsx";
import ReviewCards from "./ReviewCards.jsx";
import ReviewList from "./ReviewList.jsx";
import useReviewItems from "./useReviewItems.js";
import { isDue, kindOf } from "./reviewItemStatus.js";

// 温故而知新：点开卡片先出四选一词卡（干扰项取自用户自己的其它复习项，含已收纳）
function buildQuiz(w, items, retired) {
  const pool = [...new Set(
    [...items, ...retired]
      .filter((x) => x._id !== w._id && x.expression)
      .map((x) => x.expression.trim()),
  )];
  const distractors = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
  if (distractors.length < 3) return null; // 选项池不足 → 兜底直接看答案自查
  const options = [...distractors, w.expression].sort(() => Math.random() - 0.5);
  return { options, picked: null, correct: w.expression };
}

function summarizeReviewItems(items) {
  const dueCount = items.filter(isDue).length;
  const kindCounts = {
    all: items.length,
    mistake: items.filter((w) => kindOf(w) === "mistake").length,
    note: items.filter((w) => kindOf(w) === "note").length,
  };
  return { dueCount, kindCounts };
}

export default function ReviewPage() {
  const { user } = useUser();
  const navigate = useNavigate();
  const t = useT();
  const [view, setView] = useState("cards");     // cards 逐词复习（默认首屏）| list 全部列表
  const [kindFilter, setKindFilter] = useState("all"); // all | mistake | note（错题本拆分两类）
  const [idx, setIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [quiz, setQuiz] = useState(null);        // 词卡出题 {options, picked, correct}；null=直接看答案（选项池不足时兜底）
  const [retiredOpen, setRetiredOpen] = useState(false);
  const [retiredNow, setRetiredNow] = useState(0);   // 本轮收纳条数
  const {
    current, fetchItems, genWord, items, loading, pendingDeleteId, practiceThisWord,
    queue, requestDelete, restoreItem, retired, setItems, setRetired, translateFailed,
  } = useReviewItems({ userId: user.userId, navigate, t, kindFilter, idx });

  const resetCardState = () => {
    setIdx(0);
    setShowAnswer(false);
    setQuiz(null);
  };

  const revealCard = () => {
    if (showAnswer) return;
    const w = queue[idx];
    if (w) setQuiz(buildQuiz(w, items, retired));
    setShowAnswer(true);
  };

  const pickOption = async (opt) => {
    const w = queue[idx];
    if (!quiz || quiz.picked || !w) return;
    setQuiz({ ...quiz, picked: opt });
    await api.reviewItem(w._id, user.userId, opt === quiz.correct).catch(console.error);
  };

  // 答对收纳 / 答错留本，都在点「下一题」时落状态，保证答题结果先稳定展示
  const closeQuiz = () => {
    const w = queue[idx];
    const correct = quiz && quiz.picked === quiz.correct;
    setQuiz(null);
    setShowAnswer(false);
    if (!w) return;
    if (correct) {
      setItems((prev) => prev.filter((x) => x._id !== w._id));
      setRetired((prev) => [{ ...w, status: "retired" }, ...prev]);
      setRetiredNow((n) => n + 1);
    } else {
      setIdx((i) => i + 1);
    }
  };

  const handleReview = async (remembered) => {
    const w = queue[idx];
    if (!w) return;
    const updated = await api.reviewItem(w._id, user.userId, remembered).catch(console.error);
    setShowAnswer(false);
    if (remembered) {
      // 会说即收纳：移出复习队列，进已收纳区
      setItems((prev) => prev.filter((x) => x._id !== w._id));
      setRetired((prev) => [{ ...w, ...(updated || { status: "retired" }) }, ...prev]);
      setRetiredNow((n) => n + 1);
    } else {
      setIdx((i) => i + 1);
    }
  };

  if (loading) return <div className="page-msg">{t("common.loading")}</div>;

  if (items.length === 0 && retired.length === 0) {
    return (
      <div className="empty-state">
        <div className="icon-box">
          <Icon name="book" size={28} color="var(--ink-3)" stroke={1.4} />
        </div>
        <p className="title">{t("review.emptyTitle")}</p>
        <p className="sub">{t("review.emptySub")}</p>
      </div>
    );
  }

  const { dueCount, kindCounts } = summarizeReviewItems(items);

  if (view === "cards") {
    return (
      <ReviewCards
        closeQuiz={closeQuiz}
        dueCount={dueCount}
        fetchItems={fetchItems}
        genWord={genWord}
        handleReview={handleReview}
        idx={idx}
        items={items}
        kindCounts={kindCounts}
        kindFilter={kindFilter}
        pickOption={pickOption}
        practiceThisWord={practiceThisWord}
        queue={queue}
        current={current}
        quiz={quiz}
        resetCardState={resetCardState}
        retiredNow={retiredNow}
        revealCard={revealCard}
        setKindFilter={setKindFilter}
        setRetiredNow={setRetiredNow}
        setView={setView}
        showAnswer={showAnswer}
        t={t}
        translateFailed={translateFailed}
      />
    );
  }

  return (
    <ReviewList
      genWord={genWord}
      pendingDeleteId={pendingDeleteId}
      practiceThisWord={practiceThisWord}
      queue={queue}
      requestDelete={requestDelete}
      restoreItem={restoreItem}
      retired={retired}
      retiredOpen={retiredOpen}
      setRetiredOpen={setRetiredOpen}
      setView={setView}
      t={t}
    />
  );
}
