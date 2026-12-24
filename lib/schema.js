/**
 * 把 MiniMax 工具 definitions 的 parameters 规整成标准 JSON Schema。
 *
 * 历史原因：`media.js` / `extra.js` 里每个工具的 `parameters` 是扁平字段字典
 * （`{ text: { type: "string", required: true, description: ... } }`），
 * DSH 原生工具注册表会直接使用它；但 Codex provider（openai-codex）在
 * 调用上游时会严格校验 function tools 的 schema，要求顶层必须是
 * `{ type: "object", properties, required }`，否则服务端直接拒绝整个请求：
 *
 *   Codex error: Invalid schema for function 'minimax_speak':
 *   {"type":"string","description":"..."} is not of type "string".  (PI_AI_ERROR)
 *
 * 因此本模块在工具注册前统一包装，并把字段内非标准的 `required: true`
 * 提升到顶层 `required` 数组，同时保留字段 schema 的其他属性
 * （type / description / enum / items 等）。
 */

/** 把一个扁平字段字典转换为标准 object JSON Schema。 */
export function normalizeToolParameters(parameters) {
  if (parameters === null || typeof parameters !== "object" || Array.isArray(parameters)) {
    return { type: "object", properties: {} };
  }
  // 已经是 JSON Schema（有 properties，或声明了顶层 type 且不是扁平字段字典）时原样返回。
  // 注意 `minimax_voices` 恰好有一个叫 `type` 的字段，不能把它的字段定义误判为顶层 schema。
  if (parameters.type === "object" || Object.prototype.hasOwnProperty.call(parameters, "properties")) {
    return parameters;
  }
  const looksLikeFieldMap =
    Object.keys(parameters).length > 0 &&
    Object.values(parameters).every(
      (field) => field !== null && typeof field === "object" && !Array.isArray(field) && typeof field.type === "string",
    );
  if (looksLikeFieldMap) {
    const properties = {};
    const required = [];
    for (const [key, field] of Object.entries(parameters)) {
      const { required: isRequired, ...schema } = field;
      if (isRequired === true) required.push(key);
      properties[key] = schema;
    }
    return {
      type: "object",
      properties,
      ...(required.length > 0 ? { required } : {}),
    };
  }
  if (typeof parameters.type === "string") {
    return parameters;
  }
  const properties = {};
  const required = [];
  for (const [key, field] of Object.entries(parameters)) {
    if (field === null || typeof field !== "object" || Array.isArray(field)) {
      properties[key] = { type: "string" };
      continue;
    }
    const { required: isRequired, ...schema } = field;
    if (isRequired === true) required.push(key);
    properties[key] = schema;
  }
  return {
    type: "object",
    properties,
    ...(required.length > 0 ? { required } : {}),
  };
}

/** 返回参数 schema 已标准化的工具定义副本（不修改原定义）。 */
export function normalizeToolDefinitions(definitions) {
  return definitions.map((definition) => ({
    ...definition,
    parameters: normalizeToolParameters(definition.parameters),
  }));
}
