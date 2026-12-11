import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function safeMinifyCss(css) {
  // Remove comentários /* ... */ preservando conteúdo dentro de aspas
  let out = '';
  let i = 0;
  const n = css.length;
  let quote = null;
  while (i < n) {
    const ch = css[i];
    const next = css[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < n) out += css[++i];
      else if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(css[i] === '*' && css[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function safeMinifyJs(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  let state = 'code';
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    if (state === 'single') {
      out += ch;
      if (ch === '\\' && i + 1 < n) out += code[++i];
      else if (ch === "'") state = 'code';
      i++;
      continue;
    }
    if (state === 'double') {
      out += ch;
      if (ch === '\\' && i + 1 < n) out += code[++i];
      else if (ch === '"') state = 'code';
      i++;
      continue;
    }
    if (state === 'template') {
      out += ch;
      if (ch === '\\' && i + 1 < n) out += code[++i];
      else if (ch === '`') state = 'code';
      i++;
      continue;
    }
    if (ch === "'") { state = 'single'; out += ch; i++; continue; }
    if (ch === '"') { state = 'double'; out += ch; i++; continue; }
    if (ch === '`') { state = 'template'; out += ch; i++; continue; }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (ch === '/' && next === '/') {
      const lastNl = out.lastIndexOf('\n');
      const linePrefix = out.slice(lastNl + 1);
      if (/^\s*$/.test(linePrefix)) {
        while (i < n && code[i] !== '\n') i++;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .join('\n');
}

// 1. Valida fonte única de catálogo
const catalogPath = path.join(rootDir, 'data', 'catalogo.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
if (!catalog.pricing_table || !catalog.pricing_table['Kit Riviera']) {
  throw new Error('data/catalogo.json inválido: pricing_table incompleta.');
}

// 2. Minifica CSS
const cssRaw = fs.readFileSync(path.join(rootDir, 'styles.css'), 'utf8');
const cssMin = safeMinifyCss(cssRaw);
fs.writeFileSync(path.join(rootDir, 'styles.min.css'), cssMin, 'utf8');

// 3. Minifica JS
const jsRaw = fs.readFileSync(path.join(rootDir, 'script.js'), 'utf8');
const jsMin = safeMinifyJs(jsRaw);
fs.writeFileSync(path.join(rootDir, 'script.min.js'), jsMin, 'utf8');

// 4. Valida sintaxe de todos os arquivos JS (frontend + APIs serverless)
const apiDir = path.join(rootDir, 'api');
const apiFiles = fs.readdirSync(apiDir).filter(f => f.endsWith('.js')).map(f => path.join('api', f));
const jsFiles = ['script.js', 'script.min.js', ...apiFiles];
for (const rel of jsFiles) {
  execFileSync(process.execPath, ['--check', path.join(rootDir, rel)], { stdio: 'inherit' });
}

console.log(`Build Dom Duarte concluído com sucesso!`);
console.log(`- styles.css (${cssRaw.length} B) -> styles.min.css (${cssMin.length} B)`);
console.log(`- script.js (${jsRaw.length} B) -> script.min.js (${jsMin.length} B)`);
console.log(`- Catálogo validado: v${catalog.versao} (${Object.keys(catalog.pricing_table).length} itens)`);
console.log(`- Sintaxe verificada em ${jsFiles.length} arquivos JS.`);
