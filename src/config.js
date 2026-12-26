// All settings come from environment variables. On Cloud Run, secrets are mapped
// from Secret Manager to env vars at deploy time (see .github/workflows/deploy.yml).
const list = v => String(v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 8080,
  production: process.env.NODE_ENV === 'production',

  // Database: "firestore" (default, used on Cloud Run) or "memory" (local testing, data resets on restart)
  db: process.env.DB_MODE === 'memory' ? 'memory' : 'firestore',
  gcpProject: process.env.GOOGLE_CLOUD_PROJECT || undefined,

  // Team sign-in with Google
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  teamEmails: list(process.env.TEAM_EMAILS),          // exact addresses allowed to manage the site
  teamDomain: String(process.env.TEAM_DOMAIN || '').trim().toLowerCase(), // or a whole Google Workspace domain
  sessionSecret: process.env.SESSION_SECRET || '',
  sessionHours: Number(process.env.SESSION_HOURS) || 8,       // owner / team sign-in
  userSessionDays: Number(process.env.USER_SESSION_DAYS) || 30, // students and other signed-up users

  // Other sites allowed to call this API with cookies (the owner's admin portal, which proxies /api here)
  allowedOrigins: list(process.env.ALLOWED_ORIGINS),
  // Public address of the main website (used in password reset links)
  siteUrl: String(process.env.SITE_URL || process.env.URL || '').replace(/\/$/, ''),

  // AI assistant
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  claudeModel: process.env.CLAUDE_MODEL || 'claude-opus-5-6',
  aiPerVisitorPer10Min: Number(process.env.AI_RATE_LIMIT) || 40,

  // Ops Bot: a scheduler (GitHub Actions or Cloud Scheduler) sends this key to run the daily work.
  // Leave empty to run it only from the Ops console. Use 32+ random characters.
  opsCronKey: String(process.env.OPS_CRON_KEY || '').length >= 32 ? process.env.OPS_CRON_KEY : '',

  // Local only: sign in as this email without Google (ignored in production)
  devLoginEmail: process.env.NODE_ENV === 'production' ? '' : String(process.env.DEV_LOGIN_EMAIL || '').trim().toLowerCase()
};

export function checkConfig(log = console) {
  const missing = [];
  if (!config.sessionSecret || config.sessionSecret.length < 32) missing.push('SESSION_SECRET (32+ random characters)');
  if (!config.googleClientId && !config.devLoginEmail) missing.push('GOOGLE_CLIENT_ID');
  if (!config.teamEmails.length && !config.teamDomain && !config.devLoginEmail) missing.push('TEAM_EMAILS or TEAM_DOMAIN');
  if (!config.anthropicKey) log.warn('ANTHROPIC_API_KEY is not set: the AI assistant will answer "unavailable".');
  if (missing.length) {
    const msg = 'Missing settings: ' + missing.join(', ');
    if (config.production) throw new Error(msg);
    log.warn(msg + ' (team sign-in will not work until they are set)');
  }
}
