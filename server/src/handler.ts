// AWS Lambda entry point (API Gateway HTTP API, payload format 2.0).
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { route } from './app.js';
import { DynamoStore } from './store.js';
import { CognitoUsers } from './users.js';
import { answer } from './ai/engine.js';
import { completeJson } from './ai/json.js';

const deps = { store: new DynamoStore(process.env.TABLE_NAME!), users: new CognitoUsers(process.env.USER_POOL_ID!), answer, json: completeJson };

export async function handler(ev: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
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
