import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const DEPLOY_FILES = [
  'index.html',
  'vercel.json',
  'assets/favicon.svg',
  'styles/tokens.css',
  'styles/main.css',
  'src/main.js',
  'src/utils/math.js',
  'src/audio/cosmicAudio.js',
  'src/cosmos/sprites.js',
  'src/cosmos/worldData.js',
  'src/cosmos/renderer.js',
  'src/cosmos/blackHoleWebGL.js',
  'src/interaction/gravityCursor.js'
];

async function deploy() {
  const token = process.env.VERCEL_TOKEN;
  if (!token) {
    console.error('Fehler: VERCEL_TOKEN ist nicht gesetzt.');
    process.exit(1);
  }

  const files = await Promise.all(
    DEPLOY_FILES.map(async (relPath) => {
      const fullPath = path.join(ROOT, relPath);
      const data = await fs.readFile(fullPath, 'utf8');
      return { file: relPath, data };
    })
  );

  const projectName = process.env.VERCEL_PROJECT_NAME || 'ereignishorizont-demo';
  const teamQuery = process.env.VERCEL_TEAM_ID
    ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}`
    : '';

  const res = await fetch(`https://api.vercel.com/v13/deployments${teamQuery}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: projectName,
      files,
      target: 'production',
      projectSettings: {
        framework: null
      }
    })
  });

  const payload = await res.json();
  if (!res.ok) {
    console.error('Vercel Deployment fehlgeschlagen:', JSON.stringify(payload, null, 2));
    process.exit(1);
  }

  const url = payload.url ? `https://${payload.url}` : '(keine URL zurückgegeben)';
  console.log('Deployment erfolgreich erstellt!');
  console.log('Deployment ID:', payload.id);
  console.log('Status:', payload.readyState);
  console.log('URL:', url);
  if (Array.isArray(payload.alias) && payload.alias.length > 0) {
    console.log('Alias:', payload.alias.map((a) => `https://${a}`).join(', '));
  }
}

deploy().catch((err) => {
  console.error('Unerwarteter Fehler beim Deployment:', err);
  process.exit(1);
});
