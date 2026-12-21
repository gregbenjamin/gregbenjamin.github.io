// electron-builder afterSign hook: ad-hoc sign every macOS build (arm64 and x64) so that macOS treats the
// unsigned download as "unidentified developer" (right-click → Open) rather than "damaged".
const { execFileSync } = require('node:child_process');
const path = require('node:path');

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app], { stdio: 'inherit' });
  console.log(`ad-hoc signed and verified: ${app}`);
};
