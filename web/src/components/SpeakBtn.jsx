import { useState, useRef } from "react";
import Icon from "./Icon.jsx";
import { useT } from "../i18n/useI18n.js";
import { speak, stop, isCached } from "../utils/tts.js";

function SpeakButtonIcon({ state, size }) {
  if (state === "loading") {
    return (
      <span className="spk-gen">
        <i>·</i><i>·</i><i>·</i>
      </span>
    );
  }

  return <Icon name={state === "playing" ? "stop" : "volume"} size={size} />;
}

// 点击 → 没缓存就先合成（显示「生成中」动画文字），合成完播放；缓存命中直接播放。
// 三态：idle(喇叭) / loading(生成中动画点) / playing(停止键+实心高亮)，播放中再点即停。
// practiceId + attemptId + purpose：决定朗读音频在该 Attempt 下的业务目录。
// stopPropagation 让按钮可以嵌进可点击行里不连带触发。
export default function SpeakBtn({
  attemptId = "",
  attemptIndex = -1,
  className = "spk-btn",
  label = "",
  practiceId,
  purpose = "other",
  size = 22,
  text,
}) {
  const t = useT();
  const [state, setState] = useState("idle"); // idle | loading | playing
  const audioRef = useRef(null);
  if (!text) return null;

  const reset = () => { audioRef.current = null; setState("idle"); };

  const onClick = async (e) => {
    e.stopPropagation();
    if (state === "playing") { stop(); reset(); return; }
    if (state === "loading") return;
    try {
      const attemptRef = attemptId || attemptIndex;
      if (!isCached(text, practiceId, attemptRef, purpose)) setState("loading");
      const audio = await speak(text, practiceId, attemptRef, purpose);
      if (!audio) { reset(); return; }
      audioRef.current = audio;
      setState("playing");
      audio.addEventListener("ended", reset, { once: true });
      audio.addEventListener("pause", reset, { once: true });
      audio.addEventListener("error", reset, { once: true });   // 播放失败也复位，不卡在播放态
    } catch (err) {
      console.warn("TTS failed:", err);
      reset();
    }
  };

  return (
    <button
      className={
        className +
        (state === "playing" ? " playing" : "") +
        (state === "loading" ? " loading" : "")
      }
      title={state === "playing" ? t("player.stop") : t("player.play")}
      aria-label={state === "loading" ? t("player.synthesizing") : state === "playing" ? t("player.stop") : t("player.play")}
      onClick={onClick}
      disabled={state === "loading"}
    >
      <SpeakButtonIcon state={state} size={size} />
      {label && <span>{label}</span>}
    </button>
  );
}
