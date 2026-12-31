import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {
  AnalyzeRequestSchema,
  type AnalyzeResponse,
  type HealthResponse,
} from '../shared/schemas.js';
import { runEvidenceGate } from '../shared/evidenceGate.js';
import { config, isGeminiConfigured } from './config.js';
import {
  analyzeWithGemini,
  GeminiServiceError,
  type ModelAnalyzer,
} from './gemini.js';

export interface CreateAppOptions {
  analyzer?: ModelAnalyzer;
  rateLimitMax?: number;
  allowedOrigins?: readonly string[];
  aiConfiguredOverride?: boolean;
}

export function createApp(options: CreateAppOptions = {}) {
  const analyzer = options.analyzer ?? analyzeWithGemini;
  const allowedOrigins = options.allowedOrigins ?? config.allowedOrigins;
  const rateLimitMax = options.rateLimitMax ?? config.analyzeRateLimitMax;

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  // Scope strict CORS allowlist to /api routes only (never block same-origin static assets).
  app.use(
    '/api',
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'OPTIONS'],
          allowedHeaders: ['Content-Type'],
        });
        return;
      }
      try {
        const originUrl = new URL(origin);
        if (req.headers.host && originUrl.host === req.headers.host) {
          callback(null, {
            origin: true,
            methods: ['GET', 'POST', 'OPTIONS'],
            allowedHeaders: ['Content-Type'],
          });
          return;
        }
      } catch {
        // Invalid Origin header — fall through to reject
      }
      callback(new Error('Origin not allowed by CORS policy'));
    })
  );

  // Cap incoming JSON payload size (15k chars fits well within 64kb).
  app.use(express.json({ limit: '64kb' }));

  const analyzeRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many analysis requests. Please wait a few minutes and try again.',
      code: 'rate_limited',
    },
  });

  app.get('/api/health', (_req: Request, res: Response<HealthResponse>) => {
    const aiConfigured =
      options.aiConfiguredOverride ?? isGeminiConfigured();

    res.json({
      status: 'ok',
      service: 'briefready-api',
      team: 'Team ScopeSignal',
      phase: 3,
      aiConfigured,
      model: aiConfigured ? config.geminiModel : null,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/analyze', analyzeRateLimiter, async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const parsedRequest = AnalyzeRequestSchema.safeParse(req.body);

    if (!parsedRequest.success) {
      const firstIssue =
        parsedRequest.error.issues[0]?.message ?? 'Invalid request payload.';
      res.status(400).json({
        error: firstIssue,
        code: 'validation_error',
        issues: parsedRequest.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
      return;
    }

    const { requestText } = parsedRequest.data;

    try {
      const modelResult = await analyzer(requestText);
      const gateResult = runEvidenceGate(requestText, modelResult.candidate);

      const responseBody: AnalyzeResponse = {
        analysisId: crypto.randomUUID(),
        engine: modelResult.engine,
        model: modelResult.model,
        analyzedAt: new Date().toISOString(),
        sourceText: requestText,
        projectSummary: modelResult.candidate.projectSummary.trim(),
        requirements: gateResult.requirements,
        conflicts: gateResult.conflicts,
        rejectedRequirements: gateResult.rejectedRequirements,
        verificationReport: gateResult.verificationReport,
      };

      // Operational metadata only — raw client requests are never logged or stored.
      console.info(
        JSON.stringify({
          event: 'analyze_complete',
          engine: responseBody.engine,
          chars: requestText.length,
          accepted: gateResult.verificationReport.acceptedCount,
          rejected: gateResult.verificationReport.rejectedCount,
          downgraded: gateResult.verificationReport.downgradedCount,
          conflicts: gateResult.conflicts.length,
          durationMs: Date.now() - startedAt,
        })
      );

      res.json(responseBody);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        console.warn(
          JSON.stringify({
            event: 'analyze_failed',
            code: err.code,
            status: err.httpStatus,
            chars: requestText.length,
            durationMs: Date.now() - startedAt,
          })
        );

        res.status(err.httpStatus).json({
          error: err.message,
          code: err.code,
        });
        return;
      }

      console.error(
        JSON.stringify({
          event: 'analyze_unexpected_error',
          durationMs: Date.now() - startedAt,
        })
      );

      res.status(500).json({
        error: 'An unexpected server error occurred while analysing the request.',
        code: 'internal_error',
      });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'API endpoint not found.',
      code: 'not_found',
    });
  });

  // Optionally serve the built Vite frontend from this process (always after /api routes).
  if (config.serveStatic) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const distPath = path.resolve(__dirname, '../../dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Safe error handler — never leaks stack traces, raw input, or credentials.
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if ('status' in err && (err as { status?: number }).status === 413) {
      res.status(413).json({
        error: 'Request payload is too large.',
        code: 'payload_too_large',
      });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        error: 'Malformed JSON request body.',
        code: 'invalid_json_body',
      });
      return;
    }
    if (err.message === 'Origin not allowed by CORS policy') {
      res.status(403).json({
        error: 'Origin is not permitted by CORS policy.',
        code: 'cors_blocked',
      });
      return;
    }

    res.status(500).json({
      error: 'Internal server error.',
      code: 'internal_error',
    });
  });

  return app;
}
