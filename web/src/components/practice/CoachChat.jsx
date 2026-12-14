import Icon from "../Icon.jsx";

export default function CoachChat({ chat, chatBusy, chatInput, sendChat, setChatInput, t }) {
  return (
    <div className="fb-chat">
      <h2 className="result-section-title">{t("practice.askTheCoach")}</h2>
      {chat.map((m, i) => (
        <div key={i} className={"fb-chat-msg " + m.role}>
          {m.content || (chatBusy && i === chat.length - 1 ? <span className="fb-chat-typing">{t("practice.thinking")}</span> : "")}
        </div>
      ))}
      <div className="fb-chat-input">
        <textarea
          rows={1}
          value={chatInput}
          placeholder={t("practice.chatPlaceholder")}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }}
          disabled={chatBusy}
        />
        <button className="su-btn su-btn-primary" onClick={sendChat} disabled={chatBusy || !chatInput.trim()}>
          <Icon name="next" size={16} />
        </button>
      </div>
    </div>
  );
}
