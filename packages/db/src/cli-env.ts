const env = process.env;

// Never fill in a partially specified external target with Compose credentials.
const hasPgTarget =
  env.PGHOST !== undefined ||
  env.PGDATABASE !== undefined ||
  env.PGUSER !== undefined;

if (!hasPgTarget && env.POSTGRES_DB && env.POSTGRES_USER) {
  env.PGHOST = "127.0.0.1";
  env.PGDATABASE = env.POSTGRES_DB;
  env.PGUSER = env.POSTGRES_USER;
  env.PGPORT ??= env.POSTGRES_PORT || "5432";
  if (env.POSTGRES_PASSWORD) env.PGPASSWORD ??= env.POSTGRES_PASSWORD;
}
