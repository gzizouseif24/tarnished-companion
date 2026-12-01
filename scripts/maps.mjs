// Runs pipeline/fetch_maps.py with whichever Python 3 is installed (Windows: `py` or `python`; macOS/Linux: `python3`).
import { spawnSync } from 'node:child_process';
const candidates = [['py', ['-3']], ['python3', []], ['python', []]];
for (const [cmd, pre] of candidates) {
  const probe = spawnSync(cmd, [...pre, '-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)'], { stdio: 'ignore', shell: false });
  if (probe.status !== 0) continue;
  const pil = spawnSync(cmd, [...pre, '-c', 'import PIL'], { stdio: 'ignore' });
  if (pil.status !== 0) {
    console.error(`Pillow is not installed for ${cmd}. Run:  ${cmd} ${pre.join(' ')} -m pip install pillow`.replace(/\s+/g, ' '));
    process.exit(1);
  }
  const r = spawnSync(cmd, [...pre, 'pipeline/fetch_maps.py'], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
console.error('Python 3.9+ was not found. Install it from https://www.python.org/downloads/ (tick "Add python.exe to PATH"), then run npm run maps again.');
process.exit(1);
