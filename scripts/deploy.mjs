import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

const pluginFiles = ['manifest.json', 'main.js', 'styles.css'];

async function readJson(filePath) {
  const text = await readFile(filePath, 'utf8');
  return JSON.parse(text);
}

function findOpenVault(vaults) {
  const entries = Object.values(vaults ?? {});
  return entries.find((vault) => vault.open === true) ?? entries.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0))[0];
}

const rootDir = process.cwd();
const manifest = await readJson(path.join(rootDir, 'manifest.json'));
const obsidianConfig = path.join(homedir(), 'Library/Application Support/obsidian/obsidian.json');
const obsidian = await readJson(obsidianConfig);
const vault = findOpenVault(obsidian.vaults);

if (!vault?.path) {
  throw new Error('Could not find an Obsidian vault in obsidian.json.');
}

const targetDir = path.join(vault.path, '.obsidian', 'plugins', manifest.id);
await mkdir(targetDir, { recursive: true });

for (const file of pluginFiles) {
  await copyFile(path.join(rootDir, file), path.join(targetDir, file));
}

console.log(`Deployed ${manifest.id} to ${targetDir}`);
