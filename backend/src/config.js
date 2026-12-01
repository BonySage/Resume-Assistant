// Single source of truth for configuration. Every module reads settings from
// here instead of process.env, so defaults and validation live in one place.
// backend/.env is loaded by Node itself (`--env-file-if-exists` in the npm
// scripts); in Docker, docker-compose passes the variables in.

const env = process.env;

const nodeEnv = env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const DEV_JWT_SECRET = 'dev-only-insecure-secret-change-me';

export const config = {
  env: nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: Number(env.PORT) || 3000,
  // Comma-separated list, e.g. "http://localhost:5173,https://forma.example.com"
  clientOrigins: (env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  databaseUrl: env.DATABASE_URL,
  jwtSecret: env.JWT_SECRET || (isProduction ? '' : DEV_JWT_SECRET),
  // Session cookie is HTTPS-only in production (NFR-2.2).
  cookieSecure: isProduction,
  // 'none' when the frontend is on another site (e.g. GitHub Pages calling an
  // API on Render): the browser only sends the cookie cross-site with
  // SameSite=None; Secure. Default 'lax' for same-origin deploys.
  cookieSameSite: (env.COOKIE_SAMESITE || 'lax').toLowerCase(),
  anthropicApiKey: env.ANTHROPIC_API_KEY || '',
  anthropicModel: env.ANTHROPIC_MODEL || 'claude-sonnet-5',
  // Resume and job-posting parsing is plain extraction, so a faster, cheaper
  // model is enough and keeps upload processing near NFR-1.1's 5 seconds.
  anthropicParseModel: env.ANTHROPIC_PARSE_MODEL || 'claude-haiku-5-5',
  // Request body size for JSON APIs. File uploads go through multer, not this.
  jsonLimit: '1mb',
  // Built frontend (frontend/dist) to serve alongside the API, if set.
  staticDir: env.STATIC_DIR || '',
};

// Problems that should stop the server (errors) or just be pointed out (warnings).
export function checkConfig(c = config) {
  const errors = [];
  const warnings = [];
  if (!c.databaseUrl) errors.push('DATABASE_URL is not set — see backend/.env.example.');
  if (c.isProduction && (!c.jwtSecret || c.jwtSecret.startsWith('change-me'))) {
    errors.push('JWT_SECRET must be set to a long random value in production.');
  } else if (c.jwtSecret === DEV_JWT_SECRET) {
    warnings.push('JWT_SECRET is not set — using an insecure development secret.');
  }
  if (!c.anthropicApiKey || c.anthropicApiKey === 'your-key-here') {
    warnings.push('ANTHROPIC_API_KEY is not set — resume/job parsing and bullet generation will fail until it is configured.');
  }
  return { errors, warnings };
}
