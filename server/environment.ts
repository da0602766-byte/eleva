import dotenv from 'dotenv';

export function loadServerEnvironment(): NodeJS.ProcessEnv {
  dotenv.config({ path: ['.env.local', '.env'], quiet: true });
  return process.env;
}
