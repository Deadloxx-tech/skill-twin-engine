import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function launch(name, npmArgs) {
  const cmd = process.platform === 'win32' ? 'cmd.exe' : 'npm';
  const args = process.platform === 'win32' ? ['/c', 'npm', ...npmArgs] : npmArgs;
  const child = spawn(cmd, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: false,
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return child;
}

const serverProc = launch('SERVER-LB', ['--prefix', 'server', 'run', 'dev:cluster']);
const clientProc = launch('CLIENT', ['--prefix', 'client', 'run', 'dev']);

const cleanup = () => {
  serverProc.kill('SIGINT');
  clientProc.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
