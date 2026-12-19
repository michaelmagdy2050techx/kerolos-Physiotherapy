import 'dotenv/config';

function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: req('JWT_SECRET'),
  fileSecret: req('FILE_SIGNING_SECRET', process.env.JWT_SECRET),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  appUrl: process.env.APP_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:3000',
  storageDriver: process.env.STORAGE_DRIVER ?? (process.env.SUPABASE_URL ? 'supabase' : 'local'),
  supabaseUrl: (process.env.SUPABASE_URL ?? '').replace(/\/+$/, ''),
  supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  supabaseBucket: process.env.SUPABASE_BUCKET ?? 'physio-files',
  uploadDir: process.env.UPLOAD_DIR ?? './uploads',
  routingProvider: process.env.ROUTING_PROVIDER ?? 'none',
  osrmUrl: process.env.OSRM_URL ?? 'https://router.project-osrm.org',
  geocoder: process.env.GEOCODER ?? 'none',
  nominatimUrl: process.env.NOMINATIM_URL ?? 'https://nominatim.openstreetmap.org',
  isProd: process.env.NODE_ENV === 'production',
};
