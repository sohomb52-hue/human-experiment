import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getHealthPayload,
  runAnalyzeExperiment,
  runGenerateConsequence,
  runGenerateExperiment,
  runGenerateStage2,
  runInterrogateTurn,
  toHttpErrorPayload,
} from './server/eveService.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Ensure malformed JSON payloads on /api/* return clean JSON 400 errors instead of HTML.
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (
    req.path.startsWith('/api/') &&
    err &&
    typeof err === 'object' &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  ) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({
      error: 'Invalid JSON request body.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }
  next(err);
});

async function handleApiRoute(
  res: Response,
  logLabel: string,
  fallbackErrorMessage: string,
  fn: () => Promise<unknown> | unknown,
) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const result = await fn();
    res.json(result);
  } catch (err) {
    const mapped = toHttpErrorPayload(err, fallbackErrorMessage);
    if (mapped.retryAfter) {
      res.setHeader('Retry-After', mapped.retryAfter);
    }
    if (mapped.status >= 500 && mapped.body.code !== 'AI_NOT_CONFIGURED') {
      console.error(`[${logLabel}]`, err instanceof Error ? err.message : err);
    }
    res.status(mapped.status).json(mapped.body);
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getHealthPayload());
});

app.post('/api/experiment/generate', (req: Request, res: Response) => {
  void handleApiRoute(res, 'api/experiment/generate', 'Failed to generate experiment.', () =>
    runGenerateExperiment(req.body),
  );
});

app.post('/api/experiment/stage2', (req: Request, res: Response) => {
  void handleApiRoute(
    res,
    'api/experiment/stage2',
    'Failed to generate new information stage.',
    () => runGenerateStage2(req.body),
  );
});

app.post('/api/experiment/consequence', (req: Request, res: Response) => {
  void handleApiRoute(
    res,
    'api/experiment/consequence',
    'Failed to compute consequences.',
    () => runGenerateConsequence(req.body),
  );
});

app.post('/api/experiment/interrogate', (req: Request, res: Response) => {
  void handleApiRoute(
    res,
    'api/experiment/interrogate',
    'E.V.E. interrogation failed.',
    () => runInterrogateTurn(req.body),
  );
});

app.post('/api/experiment/analyze', (req: Request, res: Response) => {
  void handleApiRoute(
    res,
    'api/experiment/analyze',
    'Failed to generate decision analysis.',
    () => runAnalyzeExperiment(req.body),
  );
});

app.all('/api/*', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(404).json({
    error: 'API endpoint not found.',
    code: 'NOT_FOUND',
  });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Human Experiment server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
