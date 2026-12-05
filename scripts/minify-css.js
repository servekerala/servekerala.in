const fs = require('fs');
const path = require('path');

const cssDir = path.join(__dirname, '..', 'assets', 'css');
const srcPath = path.join(cssDir, 'main.src.css');
const outPath = path.join(cssDir, 'main.css');

if (!fs.existsSync(srcPath)) {
  fs.copyFileSync(outPath, srcPath);
}

const raw = fs.readFileSync(srcPath, 'utf8');

const minified = raw
  // Strip CSS comments
  .replace(/\/\*[\s\S]*?\*\//g, '')
  // Collapse whitespace
  .replace(/\s+/g, ' ')
  // Remove spaces around delimiters (preserve space after ':' only if needed? No, space after ':' is optional in CSS, and space before '(' in @media/and is preserved)
  .replace(/\s*([{};,])\s*/g, '$1')
  .replace(/:\s+/g, ':')
  .replace(/;}/g, '}')
  .trim();

fs.writeFileSync(outPath, minified, 'utf8');
console.log(`Minified main.css: ${raw.length} bytes -> ${minified.length} bytes (${Math.round((1 - minified.length / raw.length) * 100)}% smaller)`);
