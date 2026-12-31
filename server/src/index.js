import { once } from 'node:events';
import { app } from './app.js';
import { connect } from './db.js';
import { config } from './config.js';

try {
  await connect();
} catch (error) {
  if (['querySrv', 'queryTxt'].includes(error.syscall)) {
    const code = /^[A-Z][A-Z0-9_]+$/.test(error.code) ? ` (${error.code})` : '';
    console.error(`Could not resolve the MongoDB DNS records${code}. Check your DNS connection and MONGODB_URI in server/.env.`);
  } else if (error.code === 18 || error.codeName === 'AuthenticationFailed') {
    console.error('MongoDB rejected authentication. Check the database credentials in MONGODB_URI in server/.env.');
  } else if (error.name === 'MongooseServerSelectionError') {
    console.error('Could not reach a MongoDB server. Check that the database is online and that your network can reach it. For Atlas, check the project IP access list.');
  } else {
    console.error('Could not connect to MongoDB. Check MONGODB_URI in server/.env and database connectivity.');
  }
  process.exit(1);
}

const server = app.listen(config.PORT, config.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.keepAliveTimeout = 5000;
server.maxRequestsPerSocket = 1000;

try {
  await once(server, 'listening');
} catch (error) {
  console.error(error.code === 'EADDRINUSE'
    ? `The API port ${config.PORT} is already in use. Free the port or set a different PORT in server/.env.`
    : `Could not listen on API port ${config.PORT}.`);
  process.exit(1);
}

console.log(`MySystem API ready on port ${config.PORT}`);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
