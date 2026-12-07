// Stand-in for openrouter.ai (+ Stripe subscription DELETE) used only for local testing.
// Speaks OpenAI-compatible Chat Completions SSE format with tool_calls.
import http from "node:http";
import fs from "node:fs";

const LOG_FILE = "/tmp/mock-openrouter-requests.jsonl";

function writeChunk(res, delta, finish_reason = null) {
  const payload = {
    id: "chatcmpl_mock",
    object: "chat.completion.chunk",
    model: "deepseek/deepseek-v4.1-flash-1017",
    choices: [{ index: 0, delta, finish_reason }],
  };
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

http.createServer((req, res) => {
  if (req.method === "DELETE" && req.url && req.url.startsWith("/v1/subscriptions/")) {
    fs.appendFileSync(LOG_FILE, JSON.stringify({ kind: "stripe_cancel", url: req.url, auth: req.headers.authorization }) + "\n");
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ id: req.url.split("/").pop(), status: "canceled" }));
  }

  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const b = JSON.parse(body || "{}");
    fs.appendFileSync(
      LOG_FILE,
      JSON.stringify({
        kind: "openrouter",
        url: req.url,
        auth: req.headers.authorization,
        referer: req.headers["http-referer"],
        title: req.headers["x-title"],
        model: b.model,
        toolNames: (b.tools || []).map((t) => t.function && t.function.name),
        messageCount: (b.messages || []).length,
        systemPreview: b.messages && b.messages[0] ? String(b.messages[0].content).slice(0, 260) : "",
      }) + "\n"
    );

    const last = b.messages[b.messages.length - 1] || {};
    if (/FAIL/.test(String(last.content || ""))) {
      res.writeHead(529, { "content-type": "application/json" });
      return res.end('{"error":{"message":"provider overloaded","code":529}}');
    }

    res.writeHead(200, { "content-type": "text/event-stream" });
    // Emit an OpenRouter keepalive comment line to prove our SSE parser ignores comments safely.
    res.write(": OPENROUTER PROCESSING\n\n");

    const wantsTool = last.role === "user" && /december 25/i.test(String(last.content || ""));
    if (wantsTool) {
      writeChunk(res, { role: "assistant", content: "Let me check that date." });
      writeChunk(res, {
        tool_calls: [{ index: 0, id: "call_dec25", type: "function", function: { name: "cards_on_date", arguments: '{"date": "2026' } }],
      });
      writeChunk(res, {
        tool_calls: [{ index: 0, function: { arguments: '-12-25"}' } }],
      });
      writeChunk(res, {}, "tool_calls");
      res.write("data: [DONE]\n\n");
      return res.end();
    }

    let text;
    if (last.role === "tool") {
      const parsed = JSON.parse(last.content || "{}");
      const cardInfo = (parsed.daily && parsed.daily.birth ? parsed.daily.birth : "Unknown").slice(0, 26);
      text = `On Dec 25 your card is **${cardInfo}**.`;
    } else {
      text = `Mock DeepSeek answer (${b.model}) to: ${String(last.content || "").slice(-60)}`;
    }

    writeChunk(res, { role: "assistant", content: "" });
    for (const part of text.match(/.{1,14}/g) || [text]) {
      writeChunk(res, { content: part });
    }
    writeChunk(res, {}, "stop");
    res.write("data: [DONE]\n\n");
    res.end();
  });
}).listen(8788, "127.0.0.1", () => {
  console.log("Mock OpenRouter + Stripe server listening on http://127.0.0.1:8788");
});
