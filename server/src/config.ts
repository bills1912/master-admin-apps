const env = process.env;

export const config = {
  port: Number(env.PORT || 3000),
  isProd: env.NODE_ENV === 'production',
  databaseUrl: env.DATABASE_URL || '',
  adminUsername: (env.ADMIN_USERNAME || 'master').toLowerCase(),
  adminPassword: env.ADMIN_PASSWORD || '',
  resetAdminPassword: env.RESET_ADMIN_PASSWORD || '',
  kunciEnkripsi: env.KUNCI_ENKRIPSI || '',
  turnstileSiteKey: env.TURNSTILE_SITE_KEY || '',
  turnstileSecret: env.TURNSTILE_SECRET_KEY || '',
  allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  idleMinutes: Number(env.SESSION_IDLE_MINUTES || 20),
  maxSessionHours: Number(env.SESSION_MAX_HOURS || 8),
  maxLoginFailures: 5,
  lockMinutes: 15,
};

export const turnstileEnabled = () => Boolean(config.turnstileSiteKey && config.turnstileSecret);
