import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import morgan from 'morgan';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { corsOriginCallback, getEnv } from './config/env.js';
import { generalLimiter } from './middleware/rateLimitAndAudit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { clustersRouter } from './modules/clusters/clusters.routes.js';
import { attendanceWorklogsRouter } from './modules/attendanceWorklogs/attendanceWorklogs.routes.js';
import { productionInventoryRouter } from './modules/productionInventory/productionInventory.routes.js';
import { crmCatalogSalesRouter } from './modules/crmCatalogSales/crmCatalogSales.routes.js';
import { qualityPayrollFinanceRouter } from './modules/qualityPayrollFinance/qualityPayrollFinance.routes.js';
import { platformRouter } from './modules/platform/platform.routes.js';

export function getSwaggerSpec() {
  return swaggerJsdoc({
    definition: {
      openapi: '3.0.3',
      info: {
        title: 'ArtisanFlow ERP API',
        version: '1.0.0',
        description: 'REST API for ArtisanFlow Village Artisan Cluster ERP (/api/v1)',
      },
      servers: [{ url: '/api/v1' }],
    },
    apis: ['./src/modules/**/*.ts'],
  });
}

function resolveWebDistDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'apps/web/dist'),
    path.resolve(process.cwd(), '../apps/web/dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

export function createApp() {
  const env = getEnv();
  const app = express();

  // Required behind Render / reverse proxies for express-rate-limit & secure cookies
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  const corsOptions = {
    origin: corsOriginCallback,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-CSRF-Token', 'X-Simulate-Failure'],
  };
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(mongoSanitize());

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('short'));
  }
  app.use(generalLimiter);

  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

  const swaggerSpec = getSwaggerSpec();
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', clustersRouter);
  app.use('/api/v1', attendanceWorklogsRouter);
  app.use('/api/v1', productionInventoryRouter);
  app.use('/api/v1', crmCatalogSalesRouter);
  app.use('/api/v1', qualityPayrollFinanceRouter);
  app.use('/api/v1', platformRouter);

  const webDistDir = resolveWebDistDir();
  if (webDistDir && env.NODE_ENV === 'production') {
    app.use(express.static(webDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        return next();
      }
      return res.sendFile(path.join(webDistDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        success: true,
        data: { status: 'ok', service: 'ArtisanFlow ERP API', health: '/api/v1/system/health', docs: '/api/docs' },
        meta: null,
        error: null,
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
