import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "../context/useUser.js";
import { useT } from "../i18n/useI18n.js";
import { api } from "../api/client.js";
import Icon from "../components/Icon.jsx";
import { formatDateTime } from "../lib/formatDateTime.js";

const lastGaps = (session) =>
  session.attempts?.[session.attempts.length - 1]?.gaps?.length ?? 0;

function groupSessions(shown, t) {
  // 按题目(scenarioId)分组：同一场景练多次 = 一个题目，点开看每次
  const map = new Map();
  for (const s of shown) {
    const key = s.scenarioId || s._id;
    if (!map.has(key)) {
      map.set(key, { key, title: s.title || s.topic || t("history.defaultTitle"), thumb: s.imageUrl || "", sessions: [] });
    }
    map.get(key).sessions.push(s);
  }
  return [...map.values()].sort(
    (a, b) => new Date(b.sessions[0].createdAt) - new Date(a.sessions[0].createdAt)
  );
}

export default function HistoryPage() {
  const { user } = useUser();
  const navigate = useNavigate();
  const t = useT();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [expanded, setExpanded] = useState(() => new Set());

  const PAGE = 20;

  useEffect(() => {
    api.listPractices(user.userId, 0)
      .then((data) => {
        setSessions(data);
        setHasMore(data.length === PAGE);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user.userId]);

  const loadMore = () => {
    api.listPractices(user.userId, sessions.length)
      .then((data) => {
        setSessions((prev) => [...prev, ...data]);
        setHasMore(data.length === PAGE);
      })
      .catch(console.error);
  };

  const toggle = (key) =>
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(key)) n.delete(key); else n.add(key);
      return n;
    });

  if (loading) return <div className="page-msg">{t("common.loading")}</div>;

  // 后端已只返回开口评估过的（attempts 非空），这里直接用
  const shown = sessions;

  if (shown.length === 0) {
    return (
      <div className="empty-state">
        <div className="icon-box">
          <Icon name="clock" size={28} color="var(--ink-3)" stroke={1.4} />
        </div>
        <p className="title">{t("history.emptyTitle")}</p>
        <p className="sub">{t("history.emptySub")}</p>
        <button className="su-btn su-btn-primary" style={{ maxWidth: 200 }} onClick={() => navigate("/practice")}>
          {t("history.startPracticing")}
        </button>
      </div>
    );
  }

  const groups = groupSessions(shown, t);

  return (
    <div className="history-page">
      <div className="page-head">
        <h2>{t("history.title")}</h2>
        <span className="count-label">{t("history.scenariosCount", { n: groups.length })}</span>
      </div>

      <div className="history-list">
        {groups.map((g) => {
          const latest = g.sessions[0];
          const multi = g.sessions.length > 1;
          const open = expanded.has(g.key);
          const gapCount = lastGaps(latest);

          return (
            <div key={g.key} className="history-group">
              <div
                className="history-row"
                onClick={() => (multi ? toggle(g.key) : navigate(`/history/${latest._id}`))}
              >
                <div className="history-thumb">
                  {g.thumb ? (
                    <img src={g.thumb} alt={g.title} onError={(e) => { e.target.style.display = "none"; }} />
                  ) : (
                    <Icon name="home" size={22} color="var(--ink-4)" stroke={1.4} />
                  )}
                </div>
                <div className="history-body">
                  <p className="history-headline">{g.title}</p>
                  <div className="history-sub">
                    <span className="history-date">{formatDateTime(latest.createdAt)}</span>
                    {/* mode 缺省（旧数据）按场景题；free 会话打「自由说」徽章 */}
                    {latest.mode === "free" && <span className="chip free">{t("history.freeBadge")}</span>}
                    {multi && <span className="chip">{t("history.attemptsCount", { n: g.sessions.length })}</span>}
                    {!multi && gapCount > 0 && <span className="chip warn">{t("history.gapsCount", { n: gapCount })}</span>}
                    {!multi && latest.shared && <span className="chip share">{t("history.shared")}</span>}
                  </div>
                </div>
                <div className={"history-arrow" + (multi && open ? " open" : "")}>
                  <Icon name="next" size={16} color="var(--ink-4)" />
                </div>
              </div>

              {multi && open && (
                <div className="history-sessions">
                  {g.sessions.map((s, k) => {
                    const gc = lastGaps(s);
                    return (
                      <div key={s._id} className="history-subrow" onClick={() => navigate(`/history/${s._id}`)}>
                        <span className="history-subidx">{t("history.attempt", { n: g.sessions.length - k })}</span>
                        <span className="history-subtime">{formatDateTime(s.createdAt)}</span>
                        {s.mode === "free" && <span className="chip free">{t("history.freeBadge")}</span>}
                        {gc > 0 && <span className="chip warn">{t("history.gapsCount", { n: gc })}</span>}
                        {s.shared && <span className="chip share">{t("history.shared")}</span>}
                        <Icon name="next" size={14} color="var(--ink-4)" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hasMore && (
        <button className="su-btn su-btn-tertiary" style={{ width: "100%", marginTop: 12 }} onClick={loadMore}>
          {t("common.loadMore")}
        </button>
      )}

      <p className="list-end">{t("common.endOfList")}</p>
    </div>
  );
}
