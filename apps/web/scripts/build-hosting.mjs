import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const webRoot = process.cwd();
const apiDir = path.join(webRoot, 'src', 'app', 'api');
const backupDir = path.join(webRoot, 'src', 'app', '_api_static_bak');
const nextDir = path.join(webRoot, '.next');

let movedApi = false;
try {
  if (fs.existsSync(apiDir)) {
    if (fs.existsSync(backupDir)) {
      fs.rmSync(backupDir, { recursive: true, force: true });
    }
    fs.renameSync(apiDir, backupDir);
    movedApi = true;
  }
  if (fs.existsSync(nextDir)) {
    fs.rmSync(nextDir, { recursive: true, force: true });
  }

  execSync('npx next build', {
    cwd: webRoot,
    stdio: 'inherit',
    env: { ...process.env, STATIC_EXPORT: '1' },
  });
} finally {
  if (movedApi && fs.existsSync(backupDir)) {
    fs.renameSync(backupDir, apiDir);
  }
}
