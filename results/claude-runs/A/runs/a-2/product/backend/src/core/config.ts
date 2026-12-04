import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const envFile = path.join(backendRoot, '.env');

// Real environment variables win: process.loadEnvFile never overrides a variable that is already set.
if (existsSync(envFile)) process.loadEnvFile(envFile);

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Environment variable ${name} is not set`);
  return value;
}

export interface AppConfig {
  databaseUrl: string;
  port: number;
  corsOrigins: string[];
  trustProxy: string[];
  uploadsDir: string;
  mailLogFile: string;
  firstAdmin: { email: string; password: string; firstName: string; lastName: string };
}

export function loadConfig(): AppConfig {
  return {
    databaseUrl: required('DATABASE_URL'),
    port: Number(process.env.PORT ?? 3311),
    corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:4411')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    trustProxy: (process.env.TRUST_PROXY ?? '')
      .split(',')
      .map((address) => address.trim())
      .filter(Boolean),
    uploadsDir: process.env.UPLOADS_DIR ?? path.join(backendRoot, 'var/uploads'),
    mailLogFile: process.env.MAIL_LOG_FILE ?? path.join(backendRoot, 'var/mail.log'),
    firstAdmin: {
      email: process.env.ADMIN_EMAIL ?? 'admin@yourchoice.ua',
      password: process.env.ADMIN_PASSWORD ?? 'Admin12345',
      firstName: process.env.ADMIN_FIRST_NAME ?? 'Адміністратор',
      lastName: process.env.ADMIN_LAST_NAME ?? 'YourChoice',
    },
  };
}

export { backendRoot };
