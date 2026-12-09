import { developmentRuntime, type Environment } from './dev-target.js';

export function localBrowserMode(env: Environment): boolean {
  if (!env.HC_DEV_DATABASE) return false;
  if (env.HC_DEV_DATABASE !== 'phase3') throw new Error('Invalid local mode.');
  developmentRuntime(env);
  if ((env.FRONTEND_URL && env.FRONTEND_URL !== 'http://localhost:3000') ||
      (env.PORT && env.PORT !== '3001')) throw new Error('Local browser address mismatch.');
  const forbidden = /^(DATABASE_URL|PGHOST|PGPORT|PGDATABASE|PGUSER|PGPASSWORD|PGSERVICE|PGSERVICEFILE|SMTP_.*|GEMINI_.*|GOOGLE_.*|OPENAI_.*|ANTHROPIC_.*|AZURE_.*|AWS_.*|SUPABASE_.*|RAILWAY_.*|VERCEL.*|RENDER.*|NODE_OPTIONS)$/;
  if (Object.entries(env).some(([key, value]) => value && forbidden.test(key))) {
    throw new Error('Local browser mode rejects inherited service or deployment configuration.');
  }
  return true;
}
