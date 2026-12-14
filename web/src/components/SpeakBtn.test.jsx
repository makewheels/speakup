import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";

import SpeakBtn from "./SpeakBtn.jsx";

vi.mock("../utils/tts.js", () => ({
  speak: vi.fn(),
  stop: vi.fn(),
  isCached: vi.fn().mockReturnValue(false),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SpeakBtn · rendering and synthesis", () => {
  it("renders nothing when text is empty string", () => {
    const { container } = render(<SpeakBtn text="" />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when text prop is omitted", () => {
    const { container } = render(<SpeakBtn />);
    expect(container.firstChild).toBeNull();
  });

  it("renders Play button initially", () => {
    render(<SpeakBtn text="Hello world" />);
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
  });

  it("passes practiceId through to speak() / isCached() so audio挂在该 session 下", async () => {
    const { speak, isCached } = await import("../utils/tts.js");
    isCached.mockReturnValue(false);
    speak.mockResolvedValue(null);
    render(
      <SpeakBtn
        attemptIndex={1}
        text="Native version of latte"
        practiceId="sess_xyz"
        purpose="standard-answer"
      />,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(isCached).toHaveBeenCalledWith(
      "Native version of latte", "sess_xyz", 1, "standard-answer",
    );
    expect(speak).toHaveBeenCalledWith(
      "Native version of latte", "sess_xyz", 1, "standard-answer",
    );
  });

  it("shows Synthesizing state while loading (text not cached)", async () => {
    const { speak, isCached } = await import("../utils/tts.js");
    isCached.mockReturnValue(false);
    let resolveSpeak;
    speak.mockReturnValue(new Promise((r) => { resolveSpeak = r; }));

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));

    expect(screen.getByLabelText("Synthesizing")).toBeInTheDocument();
    expect(screen.getByLabelText("Synthesizing")).toBeDisabled();

    resolveSpeak(null);
  });

  it("skips loading state when text is already cached", async () => {
    const { speak, isCached } = await import("../utils/tts.js");
    isCached.mockReturnValue(true);
    let resolveSpeak;
    speak.mockReturnValue(new Promise((r) => { resolveSpeak = r; }));

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));

    expect(screen.queryByLabelText("Synthesizing")).not.toBeInTheDocument();

    resolveSpeak(null);
  });
});

describe("SpeakBtn · playback and reset", () => {
  it("shows Stop button after speak resolves with an Audio object", async () => {
    const { speak } = await import("../utils/tts.js");
    const mockAudio = { addEventListener: vi.fn() };
    speak.mockResolvedValue(mockAudio);

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument(),
    );
  });

  it("resets to idle when speak returns null (no audio)", async () => {
    const { speak } = await import("../utils/tts.js");
    speak.mockResolvedValue(null);

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument(),
    );
  });

  it("calls stop() when clicking the Stop button while playing", async () => {
    const { speak, stop } = await import("../utils/tts.js");
    const mockAudio = { addEventListener: vi.fn() };
    speak.mockResolvedValue(mockAudio);

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    await waitFor(() => screen.getByRole("button", { name: "Stop" }));
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));

    expect(stop).toHaveBeenCalled();
  });

  it("returns to Play button after stop", async () => {
    const { speak } = await import("../utils/tts.js");
    const mockAudio = { addEventListener: vi.fn() };
    speak.mockResolvedValue(mockAudio);

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    await waitFor(() => screen.getByRole("button", { name: "Stop" }));
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument(),
    );
  });

  it("resets to idle when audio 'ended' event fires", async () => {
    const { speak } = await import("../utils/tts.js");
    let endedCallback;
    const mockAudio = {
      addEventListener: vi.fn((event, handler) => {
        if (event === "ended") endedCallback = handler;
      }),
    };
    speak.mockResolvedValue(mockAudio);

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    await waitFor(() => screen.getByRole("button", { name: "Stop" }));

    endedCallback();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument(),
    );
  });

  it("resets to idle when speak throws an error", async () => {
    const { speak } = await import("../utils/tts.js");
    speak.mockRejectedValue(new Error("TTS network error"));

    render(<SpeakBtn text="Hello" />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument(),
    );
  });
});
