/**
 * 回归测试：所有 MiniMax 注册给 DSH 的工具必须使用标准 JSON Schema。
 *
 * Codex provider（openai-codex/gpt-6.3-astra）在发请求前会严格校验 function tools：
 * 扁平字段字典（没有 { type: "object", properties, required }）会被 Codex 服务端拒绝，
 * 报 PI_AI_ERROR: Invalid schema for function 'minimax_speak': ... is not of type "string"。
 */
import test from "node:test";
import assert from "node:assert/strict";

import { createMediaTools } from "../lib/media.js";
import { createExtraTools } from "../lib/extra.js";
import { normalizeToolDefinitions } from "../lib/schema.js";

const deps = {
  resolveActiveKey: async () => undefined,
  resolveWorkingDirectory: async () => "/tmp",
};

function allTools() {
  return normalizeToolDefinitions([
    ...createMediaTools(deps),
    ...createExtraTools(deps),
  ]);
}

test("每个 MiniMax 工具的 parameters 都是标准 object JSON Schema", () => {
  const tools = allTools();
  assert.ok(tools.length >= 14, "应覆盖全部 MiniMax 工具");
  for (const tool of tools) {
    const params = tool.parameters;
    assert.equal(params.type, "object", `${tool.name}.parameters.type 必须是 object`);
    assert.ok(params.properties && typeof params.properties === "object", `${tool.name} 必须有 properties`);
    if (tool.name === "minimax_voices") {
      assert.equal(params.properties.type?.type, "string", "minimax_voices 的字段 type（如有）必须是字段 schema");
    }
    for (const [field, schema] of Object.entries(params.properties)) {
      assert.ok(schema && typeof schema === "object", `${tool.name}.${field} 必须是 schema 对象`);
      assert.equal(typeof schema.type, "string", `${tool.name}.${field} 必须有 type`);
      assert.equal(schema.required, undefined, `${tool.name}.${field} 不应把 required 放在字段 schema 内`);
    }
    if (Array.isArray(params.required)) {
      for (const field of params.required) {
        assert.ok(field in params.properties, `${tool.name}.required 中的 ${field} 必须存在于 properties`);
      }
    }
  }
});

test("关键工具的必填字段写在顶层 required", () => {
  const byName = new Map(allTools().map((tool) => [tool.name, tool]));
  const expected = {
    minimax_speak: ["text"],
    minimax_search: ["query"],
    minimax_generate_image: ["prompt"],
    minimax_generate_video: ["prompt"],
    minimax_video_status: ["taskId"],
    minimax_clone_voice: ["audioFile", "voiceId"],
    minimax_design_voice: ["prompt", "previewText"],
    minimax_transcribe: ["file"],
    minimax_speak_status: ["taskId"],
    minimax_upload_file: ["file"],
    minimax_video_cancel: ["taskId"],
  };
  for (const [name, required] of Object.entries(expected)) {
    assert.deepEqual(byName.get(name).parameters.required, required, `${name}.required`);
  }
});
