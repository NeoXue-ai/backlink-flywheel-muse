import {
  claimWork,
  CoordinatorValidationError,
  MAX_BACKLINKS_PER_SUBMISSION,
  MAX_DIRECTORY_SITES,
  submitBacklinks,
  submitDirectorySites,
  type AuthenticatedWorker,
  type BacklinkInputItem,
  type WaitUntilContext,
  type WorkerRole,
} from './lib/coordinator.js';
import { MAX_URL_LENGTH } from './lib/net.js';
import {
  claimSubmissionTasks,
  listProjectsForSubmitter,
  MAX_CLAIM_BATCH_SIZE,
  reportSubmission,
  type ReportableSubmissionStatus,
} from './lib/submitter.js';

export const MAX_MCP_BATCH_SIZE = 20;
export const MAX_MCP_BODY_BYTES = 256 * 1024;

class PayloadTooLargeError extends Error {
  constructor() {
    super('Payload too large');
    this.name = 'PayloadTooLargeError';
  }
}

async function readBoundedJson(request: Request, maxBytes: number): Promise<unknown> {
  const clHeader = request.headers.get('content-length');
  if (clHeader !== null) {
    const cl = Number(clHeader);
    if (Number.isFinite(cl) && cl > maxBytes) {
      throw new PayloadTooLargeError();
    }
  }
  if (!request.body) {
    return JSON.parse(await request.text());
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new PayloadTooLargeError();
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder('utf-8').decode(combined);
  return JSON.parse(text);
}

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

const COLLECTOR_TOOLS = [
  {
    name: 'claim_work',
    description: 'Fetch the next leased job record (directory or seed sites list) for the current worker.',
    inputSchema: {
      type: 'object',
      properties: {
        max_seeds: {
          type: 'integer',
          minimum: 1,
          maximum: 10,
          description: 'Maximum number of seed domains to lease (default 5).',
        },
        prefer: {
          type: 'string',
          enum: ['auto', 'directory', 'backlinks'],
          description: 'Optional task type preference: auto, directory, or backlinks.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'submit_directory_sites',
    description: 'Store product domains discovered from a directory and return deduplicated assigned_sites.',
    inputSchema: {
      type: 'object',
      required: ['directory_id'],
      properties: {
        directory_id: {
          type: 'integer',
          description: 'Directory record ID.',
        },
        status: {
          type: 'string',
          enum: ['ok', 'blocked'],
          description: 'Result status: ok or blocked.',
        },
        sites: {
          type: 'array',
          maxItems: MAX_DIRECTORY_SITES,
          items: { type: 'string', maxLength: MAX_URL_LENGTH },
          description: 'List of product website URLs or domains (max 200).',
        },
        error: {
          type: 'string',
          description: 'Optional error note when status is blocked.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'submit_backlinks',
    description: 'Store backlink rows for a seed_domain and return remaining_sites.',
    inputSchema: {
      type: 'object',
      required: ['seed_domain', 'status'],
      properties: {
        seed_domain: {
          type: 'string',
          description: 'Seed domain being checked.',
        },
        status: {
          type: 'string',
          enum: ['ok', 'blocked'],
          description: 'Result status: ok or blocked.',
        },
        seed_dr: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Optional Domain Rating of the seed domain (0-100).',
        },
        linking_websites: {
          type: 'number',
          minimum: 0,
          description: 'Optional count of linking websites.',
        },
        backlinks: {
          type: 'array',
          maxItems: MAX_BACKLINKS_PER_SUBMISSION,
          description: 'Backlink rows extracted from the checker (max 500).',
          items: {
            type: 'object',
            required: ['referring_url'],
            properties: {
              referring_url: { type: 'string', maxLength: MAX_URL_LENGTH, description: 'Referring page URL.' },
              dr: { type: 'number', minimum: 0, maximum: 100, description: 'Referring domain DR (0-100).' },
              anchor: { type: 'string', description: 'Optional anchor text.' },
              title: { type: 'string', description: 'Optional referring page title.' },
            },
          },
        },
        note: {
          type: 'string',
          description: 'Optional note.',
        },
      },
      additionalProperties: false,
    },
  },
];

const SUBMITTER_TOOLS = [
  {
    name: 'list_projects',
    description: 'List active target websites and their daily backlink submission progress.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'claim_submission_tasks',
    description: 'Lease a batch of unsubmitted backlink target domains and website profile data under daily quota.',
    inputSchema: {
      type: 'object',
      properties: {
        project_domain: {
          type: 'string',
          description: 'Optional website domain to target; omit for automatic daily-quota rotation.',
        },
        project_id: {
          type: 'integer',
          minimum: 1,
          description: 'Optional project ID to target.',
        },
        batch_size: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_CLAIM_BATCH_SIZE,
          description: 'Maximum number of backlink targets to lease (default 3, max 5).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'report_submission',
    description: 'Record the outcome of a leased backlink submission and return updated daily quota and remaining targets.',
    inputSchema: {
      type: 'object',
      required: ['project_id', 'backlink_domain_id', 'status'],
      properties: {
        project_id: {
          type: 'integer',
          minimum: 1,
          description: 'Target website project ID.',
        },
        backlink_domain_id: {
          type: 'integer',
          minimum: 1,
          description: 'Backlink domain ID from claim_submission_tasks.',
        },
        status: {
          type: 'string',
          enum: ['submitted', 'live', 'needs_reciprocal', 'skipped_paid', 'unsubmittable', 'failed', 'skipped'],
          description: 'Submission result status.',
        },
        pricing_tag: {
          type: 'string',
          enum: ['unknown', 'free', 'reciprocal', 'paid'],
          description: 'Pricing or exchange classification of the directory.',
        },
        pricing_note: {
          type: 'string',
          maxLength: 300,
          description: 'Optional pricing summary (e.g. $19 one-time) or exchange note.',
        },
        submit_url: {
          type: 'string',
          maxLength: MAX_URL_LENGTH,
          description: 'Optional actual submission page URL discovered on the target domain.',
        },
        proof_url: {
          type: 'string',
          maxLength: MAX_URL_LENGTH,
          description: 'Optional live listing URL or submission receipt URL.',
        },
        reciprocal_note: {
          type: 'string',
          maxLength: 500,
          description: 'Optional reciprocal backlink or badge HTML requirement details.',
        },
        fail_reason: {
          type: 'string',
          maxLength: 300,
          description: 'Optional failure or skip reason.',
        },
      },
      additionalProperties: false,
    },
  },
];

function canUseCollectorTools(role: WorkerRole): boolean {
  return role === 'collector' || role === 'both';
}

function canUseSubmitterTools(role: WorkerRole): boolean {
  return role === 'submitter' || role === 'both';
}

function getAllowedToolsForRole(role: WorkerRole) {
  if (role === 'submitter') return SUBMITTER_TOOLS;
  if (role === 'both') return [...COLLECTOR_TOOLS, ...SUBMITTER_TOOLS];
  return COLLECTOR_TOOLS;
}

function toolJsonResult(payload: unknown, isError = false) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
    isError,
  };
}

async function dispatchSingleRpc(
  req: JsonRpcRequest,
  env: Env,
  worker: AuthenticatedWorker,
  ctx?: WaitUntilContext
): Promise<JsonRpcResponse | null> {
  // Notifications have no id and require no JSON-RPC response object
  if (req.method === 'notifications/initialized' || req.method.startsWith('notifications/')) {
    return null;
  }

  const id = req.id ?? null;

  if (req.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-03-26',
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: 'backlink-flywheel-hub',
          version: '1.0.0',
        },
      },
    };
  }

  if (req.method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (req.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: getAllowedToolsForRole(worker.role) },
    };
  }

  if (req.method === 'tools/call') {
    const toolName = String(req.params?.name ?? '');
    const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

    try {
      if (toolName === 'claim_work' || toolName === 'submit_directory_sites' || toolName === 'submit_backlinks') {
        if (!canUseCollectorTools(worker.role)) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolJsonResult({ error: `当前账号角色（${worker.role}）无权调用采集工具 ${toolName}` }, true),
          };
        }
      }

      if (toolName === 'list_projects' || toolName === 'claim_submission_tasks' || toolName === 'report_submission') {
        if (!canUseSubmitterTools(worker.role)) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolJsonResult({ error: `当前账号角色（${worker.role}）无权调用发链工具 ${toolName}` }, true),
          };
        }
      }

      if (toolName === 'claim_work') {
        const res = await claimWork(env, worker, {
          maxSeeds: typeof args.max_seeds === 'number' ? args.max_seeds : undefined,
          prefer:
            args.prefer === 'directory' || args.prefer === 'backlinks' || args.prefer === 'auto'
              ? args.prefer
              : 'auto',
        });
        return { jsonrpc: '2.0', id, result: toolJsonResult(res) };
      }

      if (toolName === 'submit_directory_sites') {
        const directoryId = Number(args.directory_id);
        if (!Number.isInteger(directoryId) || directoryId <= 0) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolJsonResult({ error: 'directory_id 必须是正整数' }, true),
          };
        }
        if (args.sites !== undefined && !Array.isArray(args.sites)) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolJsonResult({ error: 'sites 必须是字符串数组' }, true),
          };
        }
        const res = await submitDirectorySites(env, worker, {
          directory_id: directoryId,
          sites: Array.isArray(args.sites) ? (args.sites as string[]) : [],
          status: args.status === 'blocked' ? 'blocked' : 'ok',
          error: typeof args.error === 'string' ? args.error : undefined,
        });
        return { jsonrpc: '2.0', id, result: toolJsonResult(res) };
      }

      if (toolName === 'submit_backlinks') {
        const seedDomain = String(args.seed_domain ?? '').trim();
        const status = args.status === 'blocked' ? 'blocked' : args.status === 'ok' ? 'ok' : null;
        if (!seedDomain || !status) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolJsonResult({ error: 'seed_domain 和 status (ok|blocked) 为必填项' }, true),
          };
        }
        if (args.backlinks !== undefined && !Array.isArray(args.backlinks)) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolJsonResult({ error: 'backlinks 必须是对象数组' }, true),
          };
        }
        const res = await submitBacklinks(
          env,
          worker,
          {
            seed_domain: seedDomain,
            status,
            seed_dr: args.seed_dr as number | null | undefined,
            linking_websites: args.linking_websites as number | null | undefined,
            backlinks: Array.isArray(args.backlinks) ? (args.backlinks as BacklinkInputItem[]) : [],
            note: typeof args.note === 'string' ? args.note : undefined,
          },
          ctx
        );
        return { jsonrpc: '2.0', id, result: toolJsonResult(res) };
      }

      if (toolName === 'list_projects') {
        const res = await listProjectsForSubmitter(env);
        return { jsonrpc: '2.0', id, result: toolJsonResult(res) };
      }

      if (toolName === 'claim_submission_tasks') {
        const res = await claimSubmissionTasks(env, worker, {
          projectDomain: typeof args.project_domain === 'string' ? args.project_domain : undefined,
          projectId: typeof args.project_id === 'number' ? args.project_id : undefined,
          batchSize: typeof args.batch_size === 'number' ? args.batch_size : undefined,
        });
        return { jsonrpc: '2.0', id, result: toolJsonResult(res) };
      }

      if (toolName === 'report_submission') {
        const projectId = Number(args.project_id);
        const backlinkDomainId = Number(args.backlink_domain_id);
        const status = String(args.status ?? '').trim() as ReportableSubmissionStatus;
        if (!Number.isInteger(projectId) || projectId <= 0 || !Number.isInteger(backlinkDomainId) || backlinkDomainId <= 0 || !status) {
          return {
            jsonrpc: '2.0',
            id,
            result: toolJsonResult({ error: 'project_id、backlink_domain_id 和 status 为必填项' }, true),
          };
        }
        const res = await reportSubmission(env, worker, {
          project_id: projectId,
          backlink_domain_id: backlinkDomainId,
          status,
          pricing_tag: typeof args.pricing_tag === 'string' ? args.pricing_tag : undefined,
          pricing_note: typeof args.pricing_note === 'string' ? args.pricing_note : undefined,
          submit_url: typeof args.submit_url === 'string' ? args.submit_url : undefined,
          proof_url: typeof args.proof_url === 'string' ? args.proof_url : undefined,
          reciprocal_note: typeof args.reciprocal_note === 'string' ? args.reciprocal_note : undefined,
          fail_reason: typeof args.fail_reason === 'string' ? args.fail_reason : undefined,
        });
        return { jsonrpc: '2.0', id, result: toolJsonResult(res) };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      };
    } catch (err) {
      if (err instanceof CoordinatorValidationError) {
        return {
          jsonrpc: '2.0',
          id,
          result: toolJsonResult({ error: err.message }, true),
        };
      }
      console.error(
        JSON.stringify({
          event: 'mcp_tool_error',
          tool: toolName,
          worker: worker.name,
          error: err instanceof Error ? err.message : String(err),
        })
      );
      return {
        jsonrpc: '2.0',
        id,
        result: toolJsonResult({ error: 'Internal tool error' }, true),
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${req.method}` },
  };
}

export async function handleMcpHttpPost(
  request: Request,
  env: Env,
  worker: AuthenticatedWorker,
  ctx?: WaitUntilContext
): Promise<Response> {
  let body: unknown;
  try {
    body = await readBoundedJson(request, MAX_MCP_BODY_BYTES);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return Response.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Payload too large' } },
        { status: 413 }
      );
    }
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON' } },
      { status: 400 }
    );
  }

  if (Array.isArray(body)) {
    if (body.length === 0) {
      return Response.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: empty batch' } },
        { status: 400 }
      );
    }
    if (body.length > MAX_MCP_BATCH_SIZE) {
      return Response.json(
        {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: `Invalid Request: batch size exceeds limit (max ${MAX_MCP_BATCH_SIZE})` },
        },
        { status: 400 }
      );
    }
    const responses: JsonRpcResponse[] = [];
    for (const item of body) {
      if (!item || typeof item !== 'object' || item.jsonrpc !== '2.0' || typeof item.method !== 'string') {
        responses.push({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: 'Invalid Request' },
        });
        continue;
      }
      const res = await dispatchSingleRpc(item as JsonRpcRequest, env, worker, ctx);
      if (res) responses.push(res);
    }
    if (responses.length === 0) {
      return new Response(null, { status: 202 });
    }
    return Response.json(responses);
  }

  if (!body || typeof body !== 'object' || (body as JsonRpcRequest).jsonrpc !== '2.0' || typeof (body as JsonRpcRequest).method !== 'string') {
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } },
      { status: 400 }
    );
  }

  const res = await dispatchSingleRpc(body as JsonRpcRequest, env, worker, ctx);
  if (!res) {
    return new Response(null, { status: 202 });
  }
  return Response.json(res);
}
