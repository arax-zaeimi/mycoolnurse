// AWS Lambda entry point (API Gateway HTTP API, payload format 2.0).
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { route } from './app.js';
import { DynamoStore } from './store.js';
import { CognitoUsers } from './users.js';
import { answer } from './ai/engine.js';
import { completeJson } from './ai/json.js';
import { runJob } from './routes/sim.js';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';
import type { Deps } from './http.js';

const lambda = new LambdaClient({});

/**
 * A case's AI job runs in a second, asynchronous invocation of this same function, which
 * can last minutes (the web request it came from must answer within 30 s). If that can't be
 * started (no permission yet), the job runs here instead, inside the request's time.
 */
async function defer(simId: string) {
  try {
    await lambda.send(new InvokeCommand({
      FunctionName: process.env.AWS_LAMBDA_FUNCTION_NAME, InvocationType: 'Event',
      Payload: Buffer.from(JSON.stringify({ simJob: simId })),
    }));
  } catch (e) {
    console.error('background job could not start, running it inline:', (e as Error).message);
    await runJob(deps, simId);
  }
}

const deps: Deps = { store: new DynamoStore(process.env.TABLE_NAME!), users: new CognitoUsers(process.env.USER_POOL_ID!), answer, json: completeJson, defer };

export async function handler(ev: APIGatewayProxyEventV2 | { simJob: string }): Promise<APIGatewayProxyStructuredResultV2 | void> {
  if ('simJob' in ev) return runJob(deps, ev.simJob);
  const body = ev.body ? (ev.isBase64Encoded ? Buffer.from(ev.body, 'base64').toString('utf8') : ev.body) : null;
  const res = await route({
    method: ev.requestContext.http.method,
    path: ev.rawPath.replace(/\/+$/, '') || '/',
    query: ev.queryStringParameters || {},
    headers: ev.headers || {},
    body,
    ip: ev.requestContext.http.sourceIp,
  }, deps);
  if (res.status === 204) return { statusCode: 204, headers: res.headers };
  return {
    statusCode: res.status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...res.headers },
    body: JSON.stringify(res.body),
  };
}
