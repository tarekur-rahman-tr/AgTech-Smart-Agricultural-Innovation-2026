// Connection settings for MySQL, read from environment variables.
// Hosted MySQL services (Aiven, TiDB Cloud, Railway ...) usually need SSL:
// set DB_SSL=true. If the host gives you a CA certificate, put its text in DB_SSL_CA.
export function dbOptions() {
  const options = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  };

  if (String(process.env.DB_SSL).toLowerCase() === 'true') {
    options.ssl = process.env.DB_SSL_CA
      ? { ca: process.env.DB_SSL_CA.replace(/\\n/g, '\n'), rejectUnauthorized: true }
      : { rejectUnauthorized: true };
  }

  return options;
}
