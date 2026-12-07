import { describe, expect, it } from "vitest";
import { GlitchClient } from "../src/glitchClient.js";
import { glitchToolDefinitions } from "../src/tools.js";
import { createFetchMock, expectAuthorization, jsonResponse } from "./helpers.js";

const config = { apiBaseUrl: "https://api.example.test/api", dashboardBaseUrl: "https://app.example.test", timeoutMs: 1000, clientName: "test", defaultTitleId: "title-1", token: "test-mcp-token" };
const playtestId = "4c9dfe7a-3bcb-48b0-9865-c2c1aadad7e2";
const userId = "9b2d5c1e-1f4a-4c55-8a5b-2b7f8c9d0e11";
const questionId = "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const formId = "2e3d4c5b-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
const responseId = "3f4e5d6c-7a8b-4c9d-8e1f-2a3b4c5d6e7f";
const base = "https://api.example.test/api/mcp/v1/titles/title-1";
const tool = (name: string) => {
  const result = glitchToolDefinitions.find(definition => definition.name === name);
  if (!result) throw new Error(`Missing tool ${name}`);
  return result;
};

const reads: Array<[string, Record<string, unknown>, string]> = [
  ["glitch_get_playtest_settings", {}, `${base}/playtest-settings`],
  ["glitch_list_playtests", { status: "pending", requested_by_user: true, limit: 10 }, `${base}/playtests?status=pending&requested_by_user=true&limit=10`],
  ["glitch_get_playtest", { playtest_id: playtestId }, `${base}/playtests/${playtestId}`],
  ["glitch_find_playtesters", { query: "quest", limit: 5 }, `${base}/playtests/testers?query=quest&limit=5`],
  ["glitch_get_playtest_results", { status: "completed" }, `${base}/playtests/results?status=completed`],
  ["glitch_list_playtest_messages", { playtest_id: playtestId, limit: 20 }, `${base}/playtests/${playtestId}/messages?limit=20`],
  ["glitch_list_feedback_forms", {}, `${base}/feedback-forms`],
  ["glitch_get_feedback_form", { form_id: formId }, `${base}/feedback-forms/${formId}`],
  ["glitch_get_feedback_responses", { form_id: formId, limit: 10, page: 2 }, `${base}/feedback-forms/${formId}/responses?limit=10&page=2`]
];

const writes: Array<[string, Record<string, unknown>, string, string, Record<string, unknown>]> = [
  ["glitch_update_playtest_settings", { enable_playtesting: true, test_instructions: "Play level 1.", default_question_ids: [4, 5] }, "PUT", `${base}/playtest-settings`, { enable_playtesting: true, test_instructions: "Play level 1.", default_question_ids: [4, 5] }],
  ["glitch_invite_playtester", { user_id: userId, user_access_key: "KEY", question_ids: [4] }, "POST", `${base}/playtests/invite`, { user_id: userId, user_access_key: "KEY", question_ids: [4] }],
  ["glitch_review_playtest_request", { playtest_id: playtestId, decision: "approve" }, "POST", `${base}/playtests/${playtestId}/review`, { decision: "approve" }],
  ["glitch_update_playtest_questions", { playtest_id: playtestId, question_ids: [1, 2] }, "PUT", `${base}/playtests/${playtestId}/questions`, { question_ids: [1, 2] }],
  ["glitch_send_playtest_message", { playtest_id: playtestId, message: "Thanks for testing!" }, "POST", `${base}/playtests/${playtestId}/messages`, { message: "Thanks for testing!" }],
  ["glitch_invite_playtester", { user_id: userId, custom_question_ids: [questionId] }, "POST", `${base}/playtests/invite`, { user_id: userId, custom_question_ids: [questionId] }],
  ["glitch_create_playtest_question", { prompt: "Which class?", type: "choice", options: ["Knight", "Mage"] }, "POST", `${base}/playtest-questions`, { prompt: "Which class?", type: "choice", options: ["Knight", "Mage"] }],
  ["glitch_update_playtest_question", { question_id: questionId, default_enabled: false }, "PUT", `${base}/playtest-questions/${questionId}`, { default_enabled: false }],
  ["glitch_delete_playtest_question", { question_id: questionId }, "DELETE", `${base}/playtest-questions/${questionId}`, {}],
  ["glitch_create_feedback_form", { name: "Demo", questions: [{ prompt: "Rate it", type: "rating", required: true }] }, "POST", `${base}/feedback-forms`, { name: "Demo", questions: [{ prompt: "Rate it", type: "rating", required: true }] }],
  ["glitch_update_feedback_form", { form_id: formId, is_open: false, rotate_link: true }, "PUT", `${base}/feedback-forms/${formId}`, { is_open: false, rotate_link: true }],
  ["glitch_delete_feedback_form", { form_id: formId }, "DELETE", `${base}/feedback-forms/${formId}`, {}],
  ["glitch_delete_feedback_response", { form_id: formId, response_id: responseId }, "DELETE", `${base}/feedback-forms/${formId}/responses/${responseId}`, {}]
];

describe("playtesting tools", () => {
  it.each(reads)("%s is a read-only GET", async (name, input, url) => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const definition = tool(name);
    const result = await definition.handler(new GlitchClient(config, mock.fetch), input);

    expect(definition.readOnlyHint).toBe(true);
    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.init?.method).toBe("GET");
    expect(mock.requests[0]?.url).toBe(url);
    expectAuthorization(mock.requests[0]?.init, "test-mcp-token");
  });

  it.each(writes)("%s needs confirm, then sends only the given fields", async (name, input, method, url, body) => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    const definition = tool(name);

    await expect(definition.handler(client, input)).rejects.toThrow(/confirm/i);
    expect(mock.requests).toHaveLength(0);

    await definition.handler(client, { ...input, confirm: true });
    expect(definition.readOnlyHint).toBe(false);
    expect(mock.requests[0]?.init?.method).toBe(method);
    expect(mock.requests[0]?.url).toBe(url);
    expect(mock.requests[0]?.body).toEqual({ ...body, confirm: true });
  });

  it.each([
    ["glitch_update_playtest_settings", { default_question_ids: [0], confirm: true }],
    ["glitch_update_playtest_settings", { default_question_ids: [22], confirm: true }],
    ["glitch_invite_playtester", { user_id: "not-a-uuid", confirm: true }],
    ["glitch_review_playtest_request", { playtest_id: playtestId, decision: "maybe", confirm: true }],
    ["glitch_get_playtest", { playtest_id: "../escape" }],
    ["glitch_send_playtest_message", { playtest_id: playtestId, message: "   ", confirm: true }],
    ["glitch_create_playtest_question", { prompt: "x", type: "essay", confirm: true }],
    ["glitch_create_feedback_form", { name: "Demo", questions: [], confirm: true }],
    ["glitch_update_feedback_form", { form_id: formId, max_attachments: 11, confirm: true }]
  ])("%s rejects invalid input %j before network access", async (name, input) => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    await expect(tool(name).handler(new GlitchClient(config, mock.fetch), input)).rejects.toThrow();
    expect(mock.requests).toHaveLength(0);
  });

  it("surfaces the playtesting access error", async () => {
    const mock = createFetchMock(() => jsonResponse({ message: "Playtesting management requires the basic Glitch subscription or paid Glitch distribution.", code: "playtesting_access_required" }, 402));
    const result = await tool("glitch_get_playtest_results").handler(new GlitchClient(config, mock.fetch), {}).catch((error: Error) => ({ isError: true, content: [{ type: "text", text: error.message }] }));
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toMatch(/Playtesting management requires/);
  });

  it("links to the playtesting dashboard", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const result = await tool("glitch_list_playtests").handler(new GlitchClient(config, mock.fetch), {});
    expect(JSON.stringify(result.structuredContent)).toContain("https://app.example.test/playtesting/title-1/view");
  });
});
