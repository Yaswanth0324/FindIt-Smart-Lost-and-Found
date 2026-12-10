import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import ApiError from './utils/ApiError.js';

import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import claimRoutes from './routes/claimRoutes.js';
import handoverRoutes from './routes/handoverRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

const app = express();

// Trust proxy when deployed behind a reverse proxy (e.g., Render, Railway, Nginx)
app.set('trust proxy', 1);

// Security headers (allow cross-origin media rendering between Vite dev server and API)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS configuration — normalize configured origins (strip accidental trailing slashes)
// and always allow the deployed Vercel frontend + local Vite dev server without wildcards.
const normalizeOrigin = (value = '') => value.trim().replace(/\/+$/, '');

const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    'http://localhost:5173',
    'https://find-it-smart-lost-and-found.vercel.app',
    ...envOrigins,
  ])
);

const corsOptions = {
  origin: (origin, callback) => {
    const normalized = origin ? normalizeOrigin(origin) : '';
    if (!normalized || allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `Origin '${origin}' is not allowed by CORS`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204,
};

// Register CORS before rate limiters and routes so OPTIONS preflight never hits downstream blockers
app.use(cors(corsOptions));

// Rate limiting (strict in production, generous in local development/testing)
const isProduction = process.env.NODE_ENV === 'production';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 300 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 30 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
  },
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Body and cookie parsers
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// Health check routes
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    message: 'FindIt API server is running',
  });
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    environment: process.env.NODE_ENV || 'development',
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/handovers', handoverRoutes);

// 404 & Centralized Error Handler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
