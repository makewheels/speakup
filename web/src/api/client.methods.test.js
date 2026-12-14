import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { api } from "./client.js";

const USER_KEY = "english-speak-user";

function storeToken(token = "tok_test") {
  localStorage.setItem(USER_KEY, JSON.stringify({ userId: "u1", token }));
}

let fetchMock;

const callArgs = () => fetchMock.mock.calls[0];


function mockMethodRequests() {
  beforeEach(() => {
    localStorage.clear();
    storeToken();
    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}),
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });
}

describe("api/client 场景、练习和分享接口", () => {
  mockMethodRequests();

  it("nextScenario 拼 userId + 多个 exclude 查询参数", async () => {
    await api.nextScenario("u1", ["sc_1", "sc_2"]);
    const [url] = callArgs();
    expect(url).toBe("/api/scenarios/next?userId=u1&exclude=sc_1&exclude=sc_2");
  });

  it("nextScenario 拼练习偏好", async () => {
    await api.nextScenario("u1", ["sc_1"], { level: "beginner", purpose: "travel" });
    const [url] = callArgs();
    expect(url).toBe("/api/scenarios/next?userId=u1&exclude=sc_1&level=beginner&purpose=travel");
  });

  it("nextScenario 默认无 exclude", async () => {
    await api.nextScenario("u1");
    const [url] = callArgs();
    expect(url).toBe("/api/scenarios/next?userId=u1");
  });

  it("practiceWord POST + body + 自定义 timeout", async () => {
    await api.practiceWord("u1", "give it a shot", "原句");
    const [url, opts] = callArgs();
    expect(url).toBe("/api/scenarios/practice-word");
    expect(opts.method).toBe("POST");
    expect(opts.body).toBe(
      JSON.stringify({ userId: "u1", expression: "give it a shot", original: "原句" }),
    );
  });

  it("createPractice POST body", async () => {
    await api.createPractice({ userId: "u1", scenarioId: "sc_1" });
    const [url, opts] = callArgs();
    expect(url).toBe("/api/practice-sessions");
    expect(opts.method).toBe("POST");
    expect(opts.headers.Authorization).toBe("Bearer tok_test");
    expect(opts.body).toBe(JSON.stringify({ userId: "u1", scenarioId: "sc_1" }));
  });

  it("createPractice 透传自由说字段（mode/freeTopicId/freeTopic）", async () => {
    await api.createPractice({
      userId: "u1", mode: "free", freeTopicId: "ft_1", freeTopic: "Your hometown",
    });
    const [, opts] = callArgs();
    expect(opts.body).toBe(
      JSON.stringify({ userId: "u1", mode: "free", freeTopicId: "ft_1", freeTopic: "Your hometown" }),
    );
  });

  it("nextFreeTopic GET 拼 userId", async () => {
    await api.nextFreeTopic("u1");
    const [url] = callArgs();
    expect(url).toBe("/api/free-topics/next?userId=u1");
  });

  it("listPractices 拼 userId + skip", async () => {
    await api.listPractices("u1", 20);
    expect(callArgs()[0]).toBe("/api/practice-sessions?userId=u1&skip=20");
  });

  it("sharePractice POST share 路径 + userId body", async () => {
    await api.sharePractice("p1", "u1");
    const [url, opts] = callArgs();
    expect(url).toBe("/api/practice-sessions/p1/share");
    expect(opts.method).toBe("POST");
    expect(opts.body).toBe(JSON.stringify({ userId: "u1" }));
  });

  it("unsharePractice DELETE share 路径带 userId query", async () => {
    await api.unsharePractice("p1", "u1");
    const [url, opts] = callArgs();
    expect(url).toBe("/api/practice-sessions/p1/share?userId=u1");
    expect(opts.method).toBe("DELETE");
  });

  it("getSharedSession 拼 token 路径", async () => {
    await api.getSharedSession("tok_abc");
    expect(callArgs()[0]).toBe("/api/share/tok_abc");
  });

  it("listShared 拼 sharedOnly=true", async () => {
    await api.listShared("u1");
    expect(callArgs()[0]).toBe("/api/practice-sessions?userId=u1&sharedOnly=true");
  });

  it("correct POST body", async () => {
    await api.correct({ practiceId: "p1", text: "hi" });
    const [url, opts] = callArgs();
    expect(url).toBe("/api/correct");
    expect(opts.method).toBe("POST");
    expect(opts.body).toBe(JSON.stringify({ practiceId: "p1", text: "hi" }));
  });
});

describe("api/client 错题本和语音接口", () => {
  mockMethodRequests();

  it("addReviewItems POST body", async () => {
    await api.addReviewItems("u1", [{ expression: "x" }]);
    const [url, opts] = callArgs();
    expect(url).toBe("/api/review-items");
    expect(opts.method).toBe("POST");
    expect(opts.body).toBe(JSON.stringify({ userId: "u1", items: [{ expression: "x" }] }));
  });

  it("listReviewItems 拼 userId + due + includeRetired", async () => {
    await api.listReviewItems("u1", true, true);
    expect(callArgs()[0]).toBe("/api/review-items?userId=u1&due=true&includeRetired=true");
  });

  it("listReviewItems 默认 due=false、不含已收纳", async () => {
    await api.listReviewItems("u1");
    expect(callArgs()[0]).toBe("/api/review-items?userId=u1&due=false&includeRetired=false");
  });

  it("reviewItem POST 路径带 userId + remembered body", async () => {
    await api.reviewItem("r1", "u1", true);
    const [url, opts] = callArgs();
    expect(url).toBe("/api/review-items/r1/review?userId=u1");
    expect(opts.method).toBe("POST");
    expect(opts.body).toBe(JSON.stringify({ remembered: true }));
  });

  it("restoreReviewItem POST 恢复已收纳项", async () => {
    await api.restoreReviewItem("r1", "u1");
    const [url, opts] = callArgs();
    expect(url).toBe("/api/review-items/r1/restore?userId=u1");
    expect(opts.method).toBe("POST");
  });

  it("translateReviewItem POST 惰性补中文提示词", async () => {
    await api.translateReviewItem("r1", "u1");
    const [url, opts] = callArgs();
    expect(url).toBe("/api/review-items/r1/translate?userId=u1");
    expect(opts.method).toBe("POST");
  });

  it("deleteReviewItem DELETE 路径带 userId", async () => {
    await api.deleteReviewItem("r1", "u1");
    const [url, opts] = callArgs();
    expect(url).toBe("/api/review-items/r1?userId=u1");
    expect(opts.method).toBe("DELETE");
  });

  it("tts POST body 并取 .url 字段", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ url: "https://oss/clip.mp3" }),
    });
    const url = await api.tts("hello", "p1", 2, "example");
    const [callUrl, opts] = callArgs();
    expect(callUrl).toBe("/api/tts");
    expect(opts.method).toBe("POST");
    expect(opts.body).toBe(JSON.stringify({
      text: "hello",
      practiceId: "p1",
      attemptIndex: 2,
      purpose: "example",
    }));
    expect(url).toBe("https://oss/clip.mp3");
  });
});
