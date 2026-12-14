import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client.js";
import { isDue, isMastered, kindOf } from "./reviewItemStatus.js";

export default function useReviewItems({ userId, navigate, t, kindFilter, idx }) {
  const [items, setItems] = useState([]);      // active 复习项
  const [retired, setRetired] = useState([]);  // 已收纳（会说即移除，可查看/恢复）
  const [loading, setLoading] = useState(true);
  const [genWord, setGenWord] = useState(null);  // 正在「练这个词」出题的 item id
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [translateFailed, setTranslateFailed] = useState({});
  const deleteTimerRef = useRef(null);
  const translatingIds = useRef(new Set());

  const fetchItems = useCallback(() => {
    api.listReviewItems(userId, false, true)
      .then((all) => {
        setItems(all.filter((w) => w.status !== "retired"));
        setRetired(all.filter((w) => w.status === "retired"));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  // 卡片队列：按 kind 过滤后，待复习优先 → 复习中 → 已掌握（历史数据兼容）
  const rank = (w) => (isDue(w) ? 0 : isMastered(w) ? 2 : 1);
  const queue = [...items]
    .filter((w) => kindFilter === "all" || kindOf(w) === kindFilter)
    .sort((a, b) => rank(a) - rank(b) || new Date(a.nextReviewAt) - new Date(b.nextReviewAt));
  const current = queue[idx];

  // 历史数据可能缺 chinese（中文提示词）：首次出现时惰性翻译补齐
  useEffect(() => {
    if (!current || current.chinese || translatingIds.current.has(current._id)) return;
    translatingIds.current.add(current._id);
    api.translateReviewItem(current._id, userId)
      .then(({ chinese }) => {
        if (!chinese) {
          setTranslateFailed((m) => ({ ...m, [current._id]: true }));
          return;
        }
        setItems((prev) => prev.map((w) => (w._id === current._id ? { ...w, chinese } : w)));
      })
      .catch(() => setTranslateFailed((m) => ({ ...m, [current._id]: true })));
  }, [current, userId]);

  // 针对这个词即时出一道场景题去练（用上新学的表达，含出图，稍慢）
  const practiceThisWord = async (w) => {
    if (genWord) return;
    setGenWord(w._id);
    try {
      const { scenarioId } = await api.practiceWord(userId, w.expression, w.original || "");
      const sess = await api.createPractice({ userId, scenarioId });
      navigate(`/practice/${sess._id}`);
    } catch (e) {
      alert(t("review.createScenarioFailed", { msg: e.message }));
      setGenWord(null);
    }
  };

  const deleteItem = async (id) => {
    await api.deleteReviewItem(id, userId);
    setItems((prev) => prev.filter((w) => w._id !== id));
    setPendingDeleteId(null);
  };

  const requestDelete = (e, id) => {
    e.stopPropagation();
    if (pendingDeleteId === id) {
      clearTimeout(deleteTimerRef.current);
      deleteItem(id);
    } else {
      clearTimeout(deleteTimerRef.current);
      setPendingDeleteId(id);
      deleteTimerRef.current = setTimeout(() => setPendingDeleteId(null), 3000);
    }
  };

  const restoreItem = async (id) => {
    const w = retired.find((x) => x._id === id);
    await api.restoreReviewItem(id, userId).catch(console.error);
    setRetired((prev) => prev.filter((x) => x._id !== id));
    if (w) setItems((prev) => [...prev, { ...w, status: "active" }]);
  };

  return {
    current, fetchItems, genWord, items, loading, pendingDeleteId, practiceThisWord,
    queue, requestDelete, restoreItem, retired, setItems, setRetired, translateFailed,
  };
}
