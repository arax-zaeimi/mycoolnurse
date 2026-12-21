// AWS Lambda entry point. One function serves three kinds of event:
//   - the HTTP API (API Gateway, payload format 2.0): every route in app.ts
//   - the WebSocket API: co-op shifts' live connections ($connect, $disconnect, messages)
//   - its own background jobs (AI work that takes longer than a request may, see defer below)
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { route } from './app.js';
import { DynamoStore } from './store.js';
import { CognitoUsers } from './users.js';
import { answer } from './ai/engine.js';
import { completeJson } from './ai/json.js';
import { runBackground } from './jobs.js';
import { connect, disconnect, announce } from './routes/rooms.js';
import { callerFrom } from './auth.js';
import { flushMetrics, log } from './obs.js';
import { setupTelemetry, flushTelemetry } from './telemetry.js';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';
import { ApiGatewayManagementApiClient, PostToConnectionCommand } from '@aws-sdk/client-apigatewaymanagementapi';
import type { Deps } from './http.js';

const lambda = new LambdaClient({});
let ws: ApiGatewayManagementApiClient | null = null;

/**
 * An AI job (jobs.ts) runs in a second, asynchronous invocation of this same function, which
 * can last minutes (the web request it came from must answer within 30 s). If that can't be
 * started (no permission yet), the job runs here instead, inside the request's time.
 */
async function defer(id: string) {
  try {
    await lambda.send(new InvokeCommand({
      FunctionName: process.env.AWS_LAMBDA_FUNCTION_NAME, InvocationType: 'Event',
      Payload: Buffer.from(JSON.stringify({ simJob: id })),
    }));
  } catch (e) {
    console.error('background job could not start, running it inline:', (e as Error).message);
    await runBackground(deps, id);
  }
}

/** Sends to WebSocket connections; returns the ones that have closed. */
async function push(ids: string[], payload: string): Promise<string[]> {
  if (!process.env.WS_ENDPOINT) return [];
  ws ??= new ApiGatewayManagementApiClient({ endpoint: process.env.WS_ENDPOINT });
  const data = Buffer.from(payload);
  const gone: string[] = [];
  await Promise.all(ids.map(async (id) => {
    try { await ws!.send(new PostToConnectionCommand({ ConnectionId: id, Data: data })); }
    catch (e) { if ((e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 410 || (e as Error).name === 'GoneException') gone.push(id); else console.error('push failed', (e as Error).message); }
  }));
  return gone;
}

const deps: Deps = { store: new DynamoStore(process.env.TABLE_NAME!), users: new CognitoUsers(process.env.USER_POOL_ID!), answer, json: completeJson, defer, push };

interface WsEvent {
  requestContext: { eventType: 'CONNECT' | 'DISCONNECT' | 'MESSAGE'; connectionId: string; routeKey: string };
  queryStringParameters?: Record<string, string | undefined>;
  body?: string;
}

async function onSocket(ev: WsEvent): Promise<APIGatewayProxyStructuredResultV2> {
  const { eventType, connectionId } = ev.requestContext;
  try {
    if (eventType === 'CONNECT') {
      // Browsers can't set headers on a WebSocket, so the sign-in comes in the query string.
      const q = ev.queryStringParameters || {};
      const caller = await callerFrom(q.auth);
      if (!caller || caller === 'invalid' || !q.room) return { statusCode: 401 };
      return { statusCode: (await connect(deps, connectionId, caller, q.room)) ? 200 : 403 };
    }
    if (eventType === 'DISCONNECT') { await disconnect(deps, connectionId); return { statusCode: 200 }; }
    // Messages: "hello" once the socket is open (the others see this nurse come online); "ping" keeps it open.
    const m = JSON.parse(ev.body || '{}') as { action?: string };
    if (m.action === 'hello') {
      const c = await deps.store.getItem<{ room: string; sub: string }>('CONN#' + connectionId, 'S');
      if (c) await announce(deps, c.room, c.sub);
    }
    return { statusCode: 200 };
  } catch (e) {
    await log(deps.store, { level: 'error', kind: 'room', msg: `WebSocket ${eventType} failed: ${(e as Error).message}` });
    return { statusCode: 500 };
  } finally {
    await flushMetrics(deps.store);
  }
}

export async function handler(ev: APIGatewayProxyEventV2 | { simJob: string } | WsEvent): Promise<APIGatewayProxyStructuredResultV2 | void> {
  await setupTelemetry();
  try { return await dispatch(ev); } finally { await flushTelemetry(); }
}

async function dispatch(ev: APIGatewayProxyEventV2 | { simJob: string } | WsEvent): Promise<APIGatewayProxyStructuredResultV2 | void> {
  if ('simJob' in ev) { await runBackground(deps, ev.simJob); return flushMetrics(deps.store, true); }
  if ('eventType' in ev.requestContext) return onSocket(ev as WsEvent);
  const e = ev as APIGatewayProxyEventV2;
  const body = e.body ? (e.isBase64Encoded ? Buffer.from(e.body, 'base64').toString('utf8') : e.body) : null;
  const res = await route({
    method: e.requestContext.http.method,
    path: e.rawPath.replace(/\/+$/, '') || '/',
    query: e.queryStringParameters || {},
    headers: e.headers || {},
    body,
    ip: e.requestContext.http.sourceIp,
  }, deps);
  if (res.status === 204) return { statusCode: 204, headers: res.headers };
  return {
    statusCode: res.status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...res.headers },
    body: JSON.stringify(res.body),
  };
}
