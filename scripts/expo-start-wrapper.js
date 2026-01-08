const { spawn } = require('child_process');
const path = require('path');

// Wrapper launcher: sets NODE_OPTIONS to help with ESM specifier resolution on Windows.
// It spawns `npx expo start -c` (or uses provided args) with NODE_OPTIONS set.

const args = process.argv.slice(2);
const expoArgs = args.length ? args : ['start', '-c'];

const env = Object.assign({}, process.env);
// Append the experimental flag which may help ESM specifier resolution on Windows
// This is experimental and may not work in all setups.
env.NODE_OPTIONS = (env.NODE_OPTIONS ? env.NODE_OPTIONS + ' ' : '') + '--experimental-specifier-resolution=node';

const child = spawn('npx', ['expo', ...expoArgs], {
  stdio: 'inherit',
  shell: true,
  env,
});

child.on('exit', (code) => {
  process.exit(code);
});

child.on('error', (err) => {
  console.error('Failed to start Expo via wrapper:', err);
  process.exit(1);
});
