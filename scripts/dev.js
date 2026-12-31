import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

console.log('Waiting for the MySystem API before starting Vite…');
const api = spawn(process.execPath, ['--watch-path=server/src', 'server/src/index.js'], {
  stdio: ['inherit', 'pipe', 'inherit'],
});
let frontend;
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  frontend?.kill();
  api.kill();
  process.exitCode = code;
}

function watchExit(child, name) {
  child.once('error', error => {
    console.error(`Could not launch ${name} (${error.code ?? 'startup error'}).`);
    stop(1);
  });
  child.once('exit', code => stop(code ?? 1));
}

watchExit(api, 'the MySystem API');
createInterface({ input: api.stdout }).on('line', line => {
  console.log(line);
  const ready = /^MySystem API ready on port (\d+)$/.exec(line);
  if (stopping || frontend || !ready) return;
  frontend = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', 'client/vite.config.js', '--host', '127.0.0.1', 'client'], {
    stdio: 'inherit',
    env: { ...process.env, MYSYSTEM_DEV_API_PORT: ready[1] },
  });
  watchExit(frontend, 'Vite');
});

process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));
