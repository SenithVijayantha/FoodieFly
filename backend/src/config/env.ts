type RequiredSetting = "DATABASE_URL" | "JWT_SECRET" | "STRIPE_SECRET_KEY";

declare global {
  namespace NodeJS {
    interface ProcessEnv extends Partial<Record<RequiredSetting, string>> {
      PORT?: string;
      FRONTEND_URL?: string;
      ADMIN_URL?: string;
      NODE_ENV?: string;
    }
  }
}

export function requiredEnv(name: RequiredSetting): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} not set`);
  return value;
}
