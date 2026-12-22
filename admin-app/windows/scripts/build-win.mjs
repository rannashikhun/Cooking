// Builds the Windows installer: RannaShikhunAppAdmin-Setup-<version>.exe
//
// Steps: admin screens (Expo web export of ../) -> Windows app folder
// (electron-builder, no signing) -> app icon and file details (resedit) ->
// installer (NSIS makensis). Works on Windows, macOS or Linux; needs makensis.
//   node scripts/build-win.mjs             full installer
//   node scripts/build-win.mjs --web-only  only the screens (for `npm start`)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ResEdit from 'resedit';
import * as PELibrary from 'pe-library';

const here = path.dirname(fileURLToPath(import.meta.url));
const winDir = path.resolve(here, '..');
const appRoot = path.resolve(winDir, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(winDir, 'package.json'), 'utf8'));
const version = pkg.version;
const isWin = process.platform === 'win32';
const npx = isWin ? 'npx.cmd' : 'npx';
const EXE = 'RannaShikhunAppAdmin.exe';

const run = (cmd, args, cwd) => {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: isWin, env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });
};

// 1. Admin screens
fs.rmSync(path.join(appRoot, 'dist'), { recursive: true, force: true });
run(npx, ['expo', 'export', '--platform', 'web'], appRoot);
const webOut = path.join(winDir, 'app', 'web');
fs.rmSync(path.join(winDir, 'app'), { recursive: true, force: true });
fs.mkdirSync(path.dirname(webOut), { recursive: true });
fs.cpSync(path.join(appRoot, 'dist'), webOut, { recursive: true });
fs.copyFileSync(path.join(appRoot, 'assets', 'icon.png'), path.join(winDir, 'app', 'icon.png'));
if (process.argv.includes('--web-only')) process.exit(0);

// 2. Windows app folder
fs.rmSync(path.join(winDir, 'dist'), { recursive: true, force: true });
run(npx, ['electron-builder', '--win', '--x64', '--dir'], winDir);
const appDir = path.join(winDir, 'dist', 'win-unpacked');
const exePath = path.join(appDir, EXE);
if (!fs.existsSync(exePath)) throw new Error(`Not found: ${exePath}`);

// 3. Icon and file details on the .exe
const iconPath = path.join(appRoot, 'assets', 'icon.ico');
{
  const exe = PELibrary.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = PELibrary.NtExecutableResource.from(exe);
  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(iconPath));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const groupLang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupId, groupLang, iconFile.icons.map((i) => i.data));
  const [major, minor, patch] = version.split('.').map((n) => Number(n) || 0);
  const infos = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const vi = infos[0] || ResEdit.Resource.VersionInfo.createEmpty();
  const lang = { lang: 1033, codepage: 1200 };
  vi.setFileVersion(major, minor, patch, 0, 1033);
  vi.setProductVersion(major, minor, patch, 0, 1033);
  vi.setStringValues(lang, {
    ProductName: 'Ranna Shikhun App Admin',
    FileDescription: 'Ranna Shikhun App Admin',
    CompanyName: 'Ranna Shikhun',
    LegalCopyright: `© ${new Date().getFullYear()} Ranna Shikhun`,
    OriginalFilename: EXE,
    InternalName: 'RannaShikhunAppAdmin',
    FileVersion: version,
    ProductVersion: version,
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log(`\nIcon and file details set on ${EXE}`);
}

// 4. Installer
const outDir = path.join(winDir, 'dist');
const setupName = `RannaShikhunAppAdmin-Setup-${version}.exe`;
run(
  isWin ? 'makensis.exe' : 'makensis',
  [
    '-V2',
    `-DAPP_VERSION=${version}`,
    `-DAPP_DIR=${appDir}`,
    `-DICON_FILE=${iconPath}`,
    `-DOUT_FILE=${path.join(outDir, setupName)}`,
    path.join(winDir, 'installer', 'installer.nsi'),
  ],
  winDir
);
console.log(`\nDone: ${path.join(outDir, setupName)}`);
