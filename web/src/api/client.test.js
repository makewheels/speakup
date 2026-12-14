import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { api, correctStream, chatStream } from "./client.js";

const USER_KEY = "english-speak-user";

function storeToken(token = "tok_test") {
  localStorage.setItem(USER_KEY, JSON.stringify({ userId: "u1", token }));
}

// 把若干 SSE 文本帧封成一个最小可读流：每帧一次 read()
function sseStream(frames) {
  const encoder = new TextEncoder();
  let i = 0;
  return {
    getReader() {
      return {
        read() {
          if (i < frames.length) {
            return Promise.resolve({ done: false, value: encoder.encode(frames[i++]) });
          }
          return Promise.resolve({ done: true, value: undefined });
        },
      };
    },
  };
}

describe("api/client request 封装", () => {
  let fetchMock;

  beforeEach(() => {
    localStorage.clear();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const okJson = (data) => ({
    ok: true,
    json: () => Promise.resolve(data),
  });

  it("成功响应返回 .json() 解析结果", async () => {
    fetchMock.mockResolvedValue(okJson({ userId: "u1" }));
    const res = await api.login("13800000000");
    expect(res).toEqual({ userId: "u1" });
  });

  it("login 拼对 URL / method / JSON body / Content-Type", async () => {
    fetchMock.mockResolvedValue(okJson({}));
    await api.login("13800000000");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/auth/login");
    expect(opts.method).toBe("POST");
    expect(opts.headers["Content-Type"]).toBe("application/json");
    expect(opts.body).toBe(JSON.stringify({ phone: "13800000000" }));
    expect(opts.signal).toBeInstanceOf(AbortSignal);
  });

  it("GET 请求不带 body（getPractice 拼 URL）", async () => {
    storeToken();
    fetchMock.mockResolvedValue(okJson({ id: "p1" }));
    await api.getPractice("p1");
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/practice-sessions/p1");
    expect(opts.method).toBeUndefined();
    expect(opts.body).toBeUndefined();
    expect(opts.headers.Authorization).toBe("Bearer tok_test");
  });

  it("响应非 ok 且 body 带 error → 抛出该 error 文案", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: "手机号格式错误" }),
    });
    await expect(api.login("bad")).rejects.toThrow("手机号格式错误");
  });

  it("响应 401 时清掉本地登录态", async () => {
    storeToken();
    const onUnauthorized = vi.fn();
    window.addEventListener("speakup:unauthorized", onUnauthorized);
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ detail: "请先登录" }),
    });
    await expect(api.getPractice("p1")).rejects.toThrow("请先登录");
    expect(localStorage.getItem(USER_KEY)).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    window.removeEventListener("speakup:unauthorized", onUnauthorized);
  });

  it("响应非 ok 且 body 解析失败 → 抛出默认 Request failed", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: () => Promise.reject(new Error("invalid json")),
    });
    await expect(api.login("bad")).rejects.toThrow("Request failed");
  });

  it("超时（AbortError）→ 抛出中文超时文案", async () => {
    fetchMock.mockImplementation(() => {
      const e = new Error("aborted");
      e.name = "AbortError";
      return Promise.reject(e);
    });
    await expect(api.login("13800000000")).rejects.toThrow("请求超时，请重试");
  });

  it("非 Abort 的网络错误原样抛出", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    await expect(api.login("13800000000")).rejects.toThrow("network down");
  });
});

describe("api/client SSE 流（correctStream / chatStream）", () => {
  let fetchMock;

  beforeEach(() => {
    localStorage.clear();
    storeToken();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  const flush = () => new Promise((r) => setTimeout(r, 0));

  it.each([correctStream, chatStream])("切换服务时先清空半截回答再接收新内容", async (stream) => {
    fetchMock.mockResolvedValue({
      ok: true,
      body: sseStream([
        'data: {"type":"chunk","text":"旧回答"}\n\n',
        'data: {"type":"reset"}\n\ndata: {"type":"chunk","text":"新回答"}\n\n',
      ]),
    });
    let answer = "";
    stream({}, { onChunk: (text) => { answer += text; }, onReset: () => { answer = ""; } });
    await flush();
    await flush();
    expect(answer).toBe("新回答");
  });

  it("correctStream 解析 chunk + done 事件，回调依次触发", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      body: sseStream([
        'data: {"type":"chunk","text":"He"}\n\n',
        'data: {"type":"chunk","text":"llo"}\n\ndata: {"type":"done","result":{"score":9},"autoSaved":true,"round":2}\n\n',
      ]),
    });
    const onChunk = vi.fn();
    const onDone = vi.fn();
    const onError = vi.fn();
    const ctrl = correctStream({ text: "hi" }, { onChunk, onDone, onError });
    expect(ctrl).toBeInstanceOf(AbortController);

    await flush();
    await flush();

    expect(onChunk).toHaveBeenNthCalledWith(1, "He");
    expect(onChunk).toHaveBeenNthCalledWith(2, "llo");
    expect(onDone).toHaveBeenCalledWith({ result: { score: 9 }, autoSaved: true, round: 2 });
    expect(onError).not.toHaveBeenCalled();

    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/correct/stream");
    expect(opts.method).toBe("POST");
    expect(opts.headers.Authorization).toBe("Bearer tok_test");
    expect(opts.body).toBe(JSON.stringify({ text: "hi" }));
  });

  it("correctStream 收到 error 事件 → onError", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      body: sseStream(['data: {"type":"error","message":"模型炸了"}\n\n']),
    });
    const onError = vi.fn();
    correctStream({ text: "hi" }, { onError });
    await flush();
    await flush();
    expect(onError).toHaveBeenCalled();
    expect(onError.mock.calls[0][0].message).toBe("模型炸了");
  });

  it("correctStream 非 ok 响应 → onError 带 detail", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ detail: "请求体非法" }),
    });
    const onError = vi.fn();
    correctStream({ text: "hi" }, { onError });
    await flush();
    await flush();
    expect(onError).toHaveBeenCalled();
    expect(onError.mock.calls[0][0].message).toBe("请求体非法");
  });

  it("correctStream AbortError → 超时文案", async () => {
    fetchMock.mockImplementation(() => {
      const e = new Error("aborted");
      e.name = "AbortError";
      return Promise.reject(e);
    });
    const onError = vi.fn();
    correctStream({ text: "hi" }, { onError });
    await flush();
    await flush();
    expect(onError.mock.calls[0][0].message).toBe("请求超时，请重试");
  });

  it("chatStream 解析 chunk + done(text) 事件", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      body: sseStream([
        'data: {"type":"chunk","text":"答"}\n\ndata: {"type":"done","text":"答案全文"}\n\n',
      ]),
    });
    const onChunk = vi.fn();
    const onDone = vi.fn();
    chatStream({ question: "why" }, { onChunk, onDone });
    await flush();
    await flush();
    expect(onChunk).toHaveBeenCalledWith("答");
    expect(onDone).toHaveBeenCalledWith({ text: "答案全文" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/correct/chat/stream");
  });

  it("chatStream 非 ok 响应 → onError", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: "boom" }),
    });
    const onError = vi.fn();
    chatStream({ question: "why" }, { onError });
    await flush();
    await flush();
    expect(onError.mock.calls[0][0].message).toBe("boom");
  });
});

describe("渐进式提示与指定题目接口", () => {
  let fetchMock;

  beforeEach(() => {
    localStorage.clear();
    storeToken();
    fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("scenarioBySlug 按路径参数精确取题", async () => {
    await api.scenarioBySlug("prog-coffee-remake");
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/scenarios/by-slug/prog-coffee-remake");
    expect(opts.headers.Authorization).toBe("Bearer tok_test");
  });

  it("scenarioBySlug 对 slug 做 URL 编码", async () => {
    await api.scenarioBySlug("a b");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/scenarios/by-slug/a%20b");
  });

  it("revealNextHint 带 requestId POST", async () => {
    await api.revealNextHint("ps_1", "req-uuid");
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/practice-sessions/ps_1/hints/next");
    expect(opts.method).toBe("POST");
    expect(JSON.parse(opts.body)).toEqual({ requestId: "req-uuid" });
  });
});

describe("练习偏好接口", () => {
  let fetchMock;

  beforeEach(() => {
    localStorage.clear();
    storeToken();
    fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("getPracticePreferences 带 userId 查询", async () => {
    await api.getPracticePreferences("u_test");
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/auth/practice-preferences?userId=u_test");
    expect(opts.headers.Authorization).toBe("Bearer tok_test");
  });

  it("savePracticePreferences 用 PUT 带完整偏好", async () => {
    await api.savePracticePreferences({ userId: "u_test", level: "daily", purpose: "travel" });
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/auth/practice-preferences");
    expect(opts.method).toBe("PUT");
    expect(JSON.parse(opts.body)).toEqual({ userId: "u_test", level: "daily", purpose: "travel" });
  });
});
