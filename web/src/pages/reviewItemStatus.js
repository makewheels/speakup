export const kindOf = (w) => (w.kind === "note" ? "note" : "mistake"); // 历史数据无 kind 按错题

export const isMastered = (w) => (w.reviewCount || 0) >= 3 && (w.interval || 0) >= 7;
export const isDue = (w) => new Date(w.nextReviewAt) <= new Date() && !isMastered(w);
