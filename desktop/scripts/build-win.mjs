// Builds the Windows installer: RannaShikhunAdmin-Setup-<version>.exe
//
// Steps: admin screens (vite) -> Windows app folder (electron-builder, no
// signing) -> app icon and file details (resedit) -> installer (NSIS makensis).
// Works on Windows, macOS or Linux; needs makensis on the PATH.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ResEdit from 'resedit';
import * as PELibrary from 'pe-library';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.resolve(here, '..');
const repoDir = path.resolve(desktopDir, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
const version = pkg.version;
const isWin = process.platform === 'win32';
const npx = isWin ? 'npx.cmd' : 'npx';

const run = (cmd, args, cwd) => {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: isWin, env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });
};

// 1. Admin screens
run(npx, ['vite', 'build', '--config', 'desktop/vite.config.ts'], repoDir);
fs.copyFileSync(path.join(desktopDir, 'build', 'icon.png'), path.join(desktopDir, 'app', 'icon.png'));

// 2. Windows app folder
fs.rmSync(path.join(desktopDir, 'dist'), { recursive: true, force: true });
run(npx, ['electron-builder', '--win', '--x64', '--dir'], desktopDir);
const appDir = path.join(desktopDir, 'dist', 'win-unpacked');
const exePath = path.join(appDir, 'RannaShikhunAdmin.exe');
if (!fs.existsSync(exePath)) throw new Error(`Not found: ${exePath}`);

// 3. Icon and file details on the .exe
{
  const exe = PELibrary.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = PELibrary.NtExecutableResource.from(exe);
  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(desktopDir, 'build', 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const groupLang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    groupId,
    groupLang,
    iconFile.icons.map((i) => i.data)
  );
  const [major, minor, patch] = version.split('.').map((n) => Number(n) || 0);
  const infos = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const vi = infos[0] || ResEdit.Resource.VersionInfo.createEmpty();
  const lang = { lang: 1033, codepage: 1200 };
  vi.setFileVersion(major, minor, patch, 0, 1033);
  vi.setProductVersion(major, minor, patch, 0, 1033);
  vi.setStringValues(lang, {
    ProductName: 'Ranna Shikhun Admin',
    FileDescription: 'Ranna Shikhun Admin',
    CompanyName: 'Ranna Shikhun',
    LegalCopyright: `© ${new Date().getFullYear()} Ranna Shikhun`,
    OriginalFilename: 'RannaShikhunAdmin.exe',
    InternalName: 'RannaShikhunAdmin',
    FileVersion: version,
    ProductVersion: version,
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('\nIcon and file details set on RannaShikhunAdmin.exe');
}

// 4. Installer
const outDir = path.join(desktopDir, 'dist');
const setupName = `RannaShikhunAdmin-Setup-${version}.exe`;
run(
  isWin ? 'makensis.exe' : 'makensis',
  [
    '-V2',
    `-DAPP_VERSION=${version}`,
    `-DAPP_DIR=${appDir}`,
    `-DICON_FILE=${path.join(desktopDir, 'build', 'icon.ico')}`,
    `-DOUT_FILE=${path.join(outDir, setupName)}`,
    path.join(desktopDir, 'installer', 'installer.nsi'),
  ],
  desktopDir
);
console.log(`\nDone: ${path.join(outDir, setupName)}`);
