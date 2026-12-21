// OpenTelemetry: traces and logs sent to Grafana (any OTLP/HTTP endpoint works).
//
// It is off until an endpoint is configured, and the app works the same without it. Trace ids
// are still made, so the log in the table (obs.ts) can name the trace of each entry.
//
// Cost: the exporter only sends what is worth reading. A trace is kept when it failed, was
// slow, had a warning or error logged during it, or by chance (TRACE_SAMPLE, default 10%).
// Every log entry is sent, and those are already limited by the admin's "log requests" setting.
//
// Where the endpoint comes from:
//   AWS    SSM parameters <KEY_PARAM_PREFIX>/otlp_endpoint and /otlp_auth (the deploy workflow
//          writes them from GitHub secrets, like the AI keys)
//   local  OTEL_EXPORTER_OTLP_ENDPOINT and OTEL_EXPORTER_OTLP_HEADERS, the standard variables
// The endpoint is the OTLP base URL, e.g. https://otlp-gateway-prod-us-east-0.grafana.net/otlp.
// The auth value is the whole Authorization header, e.g. "Basic <base64 of instance:token>".
import { context, trace, SpanStatusCode, type Attributes, type Span } from '@opentelemetry/api';
import { SeverityNumber, type Logger } from '@opentelemetry/api-logs';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BasicTracerProvider, type ReadableSpan, type SpanExporter, type SpanProcessor } from '@opentelemetry/sdk-trace-base';
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { SSMClient, GetParametersCommand } from '@aws-sdk/client-ssm';

const KEEP = 'mcn.keep';
const MAX_TRACES = 200;
const FLUSH_MS = 2500;
const RETRY_MS = 5 * 60_000;

export interface OtlpConfig { endpoint: string; auth?: string }

/**
 * Decides, when a trace's first local span ends, whether to send the trace. Spans wait here
 * until then, so the decision sees the whole request (a "tail" sampler).
 */
export class TailSampler implements SpanProcessor {
  private traces = new Map<string, ReadableSpan[]>();
  private inflight = new Set<Promise<unknown>>();
  sink: SpanExporter | null = null;
  constructor(private ratio: () => number, private random: () => number = Math.random) {}

  onStart(): void {}
  onEnd(span: ReadableSpan): void {
    if (!this.sink) return;
    const id = span.spanContext().traceId;
    const spans = this.traces.get(id) || [];
    spans.push(span);
    const isRoot = !span.parentSpanContext || span.parentSpanContext.isRemote;
    if (!isRoot) {
      this.traces.set(id, spans);
      if (this.traces.size > MAX_TRACES) this.traces.delete(this.traces.keys().next().value!); // a trace that never ended
      return;
    }
    this.traces.delete(id);
    const worth = spans.some((s) => s.status.code === SpanStatusCode.ERROR || s.attributes[KEEP]);
    if (!worth && this.random() >= this.ratio()) return;
    const p = new Promise<void>((done) => this.sink!.export(spans, () => done())).finally(() => this.inflight.delete(p));
    this.inflight.add(p);
    dirty = true;
  }
  async forceFlush(): Promise<void> { await Promise.all([...this.inflight]); }
  async shutdown(): Promise<void> { await this.forceFlush(); }
}

const sampler = new TailSampler(() => {
  const r = Number(process.env.TRACE_SAMPLE);
  return Number.isFinite(r) && process.env.TRACE_SAMPLE !== undefined && process.env.TRACE_SAMPLE !== '' ? Math.min(1, Math.max(0, r)) : 0.1;
});
let dirty = false;
let logProvider: LoggerProvider | null = null;
let logger: Logger | null = null;

// One tracer provider for the life of the process. Without an endpoint its spans are dropped
// as they end; they still carry ids.
context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
const resource = resourceFromAttributes({
  'service.name': 'mycoolnurse-api',
  'service.version': process.env.AWS_LAMBDA_FUNCTION_VERSION || 'dev',
  'deployment.environment.name': process.env.KEY_PARAM_PREFIX ? 'production' : 'local',
});
trace.setGlobalTracerProvider(new BasicTracerProvider({ resource, spanProcessors: [sampler] }));
const tracer = trace.getTracer('mycoolnurse');

/** An endpoint is a plain https address (http only for this computer); anything else is ignored. */
export function parseEndpoint(v: string | undefined): string | null {
  if (!v) return null;
  try {
    const u = new URL(v.trim());
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return null;
    if (u.username || u.password) return null;
    return u.origin + u.pathname.replace(/\/+$/, '');
  } catch { return null; }
}

/** Starts sending to this endpoint. Calling it again with the same endpoint does nothing. */
export function configure(c: OtlpConfig | null) {
  if (!c) return;
  const base = parseEndpoint(c.endpoint);
  if (!base || sampler.sink) return;
  const headers = c.auth ? { Authorization: c.auth } : undefined;
  sampler.sink = new OTLPTraceExporter({ url: base + '/v1/traces', headers });
  logProvider = new LoggerProvider({
    resource,
    processors: [new BatchLogRecordProcessor({ exporter: new OTLPLogExporter({ url: base + '/v1/logs', headers }), scheduledDelayMillis: 1000, exportTimeoutMillis: FLUSH_MS })],
  });
  logger = logProvider.getLogger('mycoolnurse');
}

let loaded = 0;
/** Reads the configuration once per container (again after a few minutes if there was none). Never throws. */
export async function setupTelemetry(): Promise<void> {
  if (sampler.sink || Date.now() - loaded < RETRY_MS) return;
  loaded = Date.now();
  try {
    const prefix = process.env.KEY_PARAM_PREFIX;
    if (prefix) {
      const r = await new SSMClient({}).send(new GetParametersCommand({ Names: [`${prefix}/otlp_endpoint`, `${prefix}/otlp_auth`], WithDecryption: true }));
      const val = (n: string) => r.Parameters?.find((p) => p.Name === `${prefix}/${n}`)?.Value;
      const endpoint = val('otlp_endpoint'), auth = val('otlp_auth');
      if (endpoint && endpoint !== 'unset') configure({ endpoint, auth: auth && auth !== 'unset' ? auth : undefined });
    } else if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
      const h = process.env.OTEL_EXPORTER_OTLP_HEADERS?.match(/^authorization=(.+)$/i);
      configure({ endpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT, auth: h?.[1] });
    }
  } catch (e) {
    console.error('telemetry not set up:', (e as Error).message); // no permission yet, or no such parameter
  }
}

/** Whether logs and traces are being sent to an endpoint. */
export const telemetryOn = () => !!sampler.sink;

/** Sends what is waiting. A slow or unreachable endpoint costs a request at most a couple of seconds. */
export async function flushTelemetry(): Promise<void> {
  if (!sampler.sink || !dirty) return;
  dirty = false;
  const work = Promise.all([sampler.forceFlush(), logProvider?.forceFlush()]).catch((e) => console.error('telemetry flush', (e as Error).message));
  await Promise.race([work, new Promise((r) => setTimeout(r, FLUSH_MS).unref())]);
}

/**
 * Runs `fn` inside a span. A thrown error marks the span failed, which keeps its trace.
 * `root` starts a trace of its own even inside another (a background job outlives the request that began it).
 */
export function span<T>(name: string, attributes: Attributes, fn: (s: Span) => Promise<T>, root = false): Promise<T> {
  return tracer.startActiveSpan(name, { attributes, root }, async (s) => {
    try { return await fn(s); }
    catch (e) {
      s.recordException(e as Error);
      s.setStatus({ code: SpanStatusCode.ERROR, message: String((e as Error)?.message || e).slice(0, 200) });
      throw e;
    } finally { s.end(); }
  });
}

/** Marks the current trace as one to send whatever the chance (it was slow, or something was logged). */
export function keepTrace(s: Span | undefined = trace.getActiveSpan()) { s?.setAttribute(KEEP, true); }

/** The current trace's id, to put on a log entry. */
export function traceId(): string | undefined {
  const c = trace.getActiveSpan()?.spanContext();
  return c && trace.isSpanContextValid(c) ? c.traceId : undefined;
}

const SEVERITY = { info: SeverityNumber.INFO, warn: SeverityNumber.WARN, error: SeverityNumber.ERROR } as const;

/** Sends one log entry to the endpoint (if there is one), tied to the current trace. */
export function emitLog(level: keyof typeof SEVERITY, body: string, attributes: Attributes) {
  if (!logger) return;
  logger.emit({ severityNumber: SEVERITY[level], severityText: level.toUpperCase(), body, attributes, context: context.active() });
  dirty = true;
}
