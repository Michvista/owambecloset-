// Stands in for the AI provider in the browser test. It follows the agents' instructions
// with fixed steps, so the test checks our sites and the runtime, not a model's judgement.
const words = (body) => body.messages.map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? "")));
const call = (name, args) => ({ name, args });

export class ScriptedModel {
  calls = [];

  answer(body) {
    this.calls.push(body);
    const names = (body.tools || []).map((tool) => tool.function.name);
    const has = (name) => names.includes(name);
    const results = [];
    for (let i = body.messages.length - 1; i >= 0 && body.messages[i].role !== "user"; i -= 1) {
      if (body.messages[i].role === "tool") results.unshift(words({ messages: [body.messages[i]] })[0]);
    }
    const asked = words({ messages: [body.messages.findLast((m) => m.role === "user")] })[0];
    if (has("website_borrow_from_friend")) return this.friend(asked, results);
    if (has("asker")) return this.front(asked, results);
    if (has("website_read_my_details")) return this.asker(asked, results, names);
    return results.length ? results.join("\n") : [call("website_search_items", { colour: "emerald green" })];
  }

  front(asked, results) {
    if (!results.length) return [call("website_read_my_details", {})];
    if (results.length > 1) return `REPORT\n${results.slice(1).join("\n")}`;
    const borrow = /^Borrow (\S+) (\S+) (\S+)$/m.exec(asked);
    if (borrow) return [call("asker", { request: borrow[0] })];
    const own = /^Mine (\S+) (\S+) (\S+)$/m.exec(asked);
    if (own) return [call("website_request_borrow", { itemId: own[1], from: own[2], to: own[3] })];
    return [call("finder", { request: "Emerald green for an owambe" }), call("asker", { request: "Emerald green for an owambe" })];
  }

  asker(asked, results, names) {
    if (results.length) return results.map((text, i) => `Closet ${i + 1}: ${text}`).join("\n");
    const friends = names.filter((name) => /_closet/.test(name));
    const borrow = /Borrow (\S+) (\S+) (\S+)/.exec(asked);
    if (borrow) return [call(friends.find((name) => name.includes("bisi")), { request: `Start a borrow request for item ${borrow[1]}, collect ${borrow[2]}, return ${borrow[3].replace(/\W+$/, "")}.` })];
    return friends.map((name) => call(name, { request: "Emerald green for an owambe. What is free?" }));
  }

  friend(asked, results) {
    if (results.length) return results.join("\n");
    const borrow = /item (\S+), collect (\S+), return (\d{4}-\d\d-\d\d)/.exec(asked);
    if (borrow) return [call("website_borrow_from_friend", { itemId: borrow[1], from: borrow[2], to: borrow[3] })];
    // No size or date here on purpose: they can only arrive as private context.
    return [call("website_search_items", { colour: "emerald green" })];
  }

  async route(route) {
    const request = route.request();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.method() === "GET") return route.fulfill({ json: { data: [{ id: "alibaba/qwen3.8-flash" }] }, headers });
    const body = request.postDataJSON();
    const answer = this.answer(body);
    const isText = typeof answer === "string";
    const message = {
      role: "assistant",
      content: isText ? answer : null,
      ...(!isText && { tool_calls: answer.map(({ name, args }, index) => ({ index, id: `call_${this.calls.length}_${index}`, type: "function", function: { name, arguments: JSON.stringify(args) } })) }),
    };
    const finish = isText ? "stop" : "tool_calls";
    const shell = { id: `chat_${this.calls.length}`, created: 1, model: body.model };
    if (!body.stream) return route.fulfill({ headers, json: { ...shell, object: "chat.completion", choices: [{ index: 0, message, finish_reason: finish }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } } });
    const chunk = (delta, reason = null) => `data: ${JSON.stringify({ ...shell, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason: reason }] })}\n\n`;
    return route.fulfill({ headers: { ...headers, "content-type": "text/event-stream" }, body: `${chunk(message)}${chunk({}, finish)}data: [DONE]\n\n` });
  }
}
