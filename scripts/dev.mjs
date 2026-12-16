import { spawn } from 'node:child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const procs = [
  spawn(npmCmd, ['run', 'dev:api'], { stdio: 'inherit', shell: true }),
  spawn(npmCmd, ['run', 'dev:web'], { stdio: 'inherit', shell: true }),
];

function shutdown(signal) {
  for (const child of procs) {
    if (!child.killed) child.kill(signal);
  }
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
