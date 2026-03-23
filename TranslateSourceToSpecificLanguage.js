const fs = require('fs');
const path = require('path');

// ================================================================================
// ⚙️ TRANSLATION CONFIG - THAY ĐỔI NGÔN NGỮ NGUỒN TẠI ĐÂY
// ================================================================================
// Chỉnh sửa sourceLang dưới đây rồi chạy script
// Mặc định: 'auto' = tự động detect
//
// Các ngôn ngữ phổ biến:
//   'auto'    = Tự động detect (khuyến nghị)
//   'zh-CN'   = Tiếng Trung Giản Thể
//   'zh-TW'   = Tiếng Trung Phồn Thể
//   'ko'      = Tiếng Hàn
//   'ja'      = Tiếng Nhật
//   'vi'      = Tiếng Việt
//   'th'      = Tiếng Thái
//   'ar'      = Tiếng Ả Rập
//   'fr'      = Tiếng Pháp
//   'es'      = Tiếng Tây Ban Nha
//   'de'      = Tiếng Đức
//   'ru'      = Tiếng Nga

const TRANSLATION_CONFIG = {
  sourceLang: 'auto',    // ← THAY ĐỔI NGÔN NGỮ NGUỒN TẠI ĐÂY
  targetLang: 'en',      // Luôn dịch sang Tiếng Anh
};

// ================================================================================
// ⚠️ UNSAFE IDENTIFIER LANGUAGES - NGÔN NGỮ GÂY LỖI VỚI IDENTIFIER
// ================================================================================
// Những ngôn ngữ này khi có ký tự không-ASCII → identifier sẽ lỗi
// Nếu targetLang là một trong những ngôn ngữ này → tự động bật --no-rename
// (Script sẽ chỉ dịch comments/strings, không rename identifier)
// ================================================================================
const UNSAFE_IDENTIFIER_LANGS = new Set([
  'zh-CN', 'zh-TW',  // Tiếng Trung: CJK characters
  'ko',              // Tiếng Hàn: Hangul characters
  'ja',              // Tiếng Nhật: Kanji/Hiragana/Katakana
  'th',              // Tiếng Thái: Thai script
  'ar',              // Tiếng Ả Rập: Arabic script
  'vi',              // Tiếng Việt: Có dấu (á, à, ả, ã, ạ, etc.)
  'fr',              // Tiếng Pháp: Có dấu (é, è, ê, ç, etc.)
  'es',              // Tiếng Tây Ban Nha: Có dấu (á, é, í, ó, ú, ñ, etc.)
  'pt',              // Tiếng Bồ Đào Nha: Có dấu (ã, õ, ç, etc.)
  'el',              // Tiếng Hy Lạp: Greek characters
  'ru',              // Tiếng Nga: Cyrillic characters
  'he',              // Tiếng Do Thái: Hebrew characters
  'hi',              // Tiếng Ấn Độ: Devanagari characters
  'tr',              // Tiếng Thổ Nhĩ Kỳ: Có dấu (ş, ğ, ı, ü, ö, ç, etc.)
]);

const DEFAULT_EXTS = new Set([
  '.py', '.pyw', '.pyi',
  '.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx',
  '.java',
  '.cs',
  '.c', '.h', '.cpp', '.cc', '.cxx', '.hpp', '.hh', '.hxx',
  '.go', '.rs',
  '.php', '.phtml',
  '.sh', '.bash', '.zsh', '.ps1', '.bat', '.cmd',
]);

const IGNORE_DIRS = new Set([
  '.git', '__pycache__', '.venv', 'venv', 'node_modules', 'dist', 'build', '.next', '.turbo', '.cache', 'coverage',
  '.idea', '.vscode', '.pytest_cache', 'htmlcov', 'env', '.env', '.DS_Store',
  '__tests__', 'tests', 'test', 'spec', 'tmp', 'temp', 'downloads',
]);

const hasChinese = /[\u4e00-\u9fff]/;
const zhChunkRe = /[\u4e00-\u9fff][\u4e00-\u9fffA-Za-z0-9_，。！？、：；（）()《》【】“”‘’·,.!?:;/%+\-]*/g;

const pythonKeywords = new Set([
  'false', 'none', 'true', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
  'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in',
  'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
  'match', 'case',
]);

const jsTsKeywords = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete',
  'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import',
  'in', 'instanceof', 'let', 'new', 'null', 'return', 'super', 'switch', 'this', 'throw', 'true',
  'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'implements', 'interface', 'package',
  'private', 'protected', 'public', 'static', 'as', 'from',
]);

const javaKeywords = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const',
  'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'false', 'final', 'finally',
  'float', 'for', 'goto', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long',
  'native', 'new', 'null', 'package', 'private', 'protected', 'public', 'return', 'short', 'static',
  'strictfp', 'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient', 'true',
  'try', 'void', 'volatile', 'while',
]);

const cppKeywords = new Set([
  'alignas', 'alignof', 'and', 'and_eq', 'asm', 'auto', 'bitand', 'bitor', 'bool', 'break', 'case',
  'catch', 'char', 'char8_t', 'char16_t', 'char32_t', 'class', 'compl', 'concept', 'const',
  'consteval', 'constexpr', 'constinit', 'const_cast', 'continue', 'co_await', 'co_return',
  'co_yield', 'decltype', 'default', 'delete', 'do', 'double', 'dynamic_cast', 'else', 'enum',
  'explicit', 'export', 'extern', 'false', 'float', 'for', 'friend', 'goto', 'if', 'inline', 'int',
  'long', 'mutable', 'namespace', 'new', 'noexcept', 'not', 'not_eq', 'nullptr', 'operator', 'or',
  'or_eq', 'private', 'protected', 'public', 'register', 'reinterpret_cast', 'requires', 'return',
  'short', 'signed', 'sizeof', 'static', 'static_assert', 'static_cast', 'struct', 'switch',
  'template', 'this', 'thread_local', 'throw', 'true', 'try', 'typedef', 'typeid', 'typename',
  'union', 'unsigned', 'using', 'virtual', 'void', 'volatile', 'wchar_t', 'while', 'xor', 'xor_eq',
]);

const csharpKeywords = new Set([
  'abstract', 'as', 'base', 'bool', 'break', 'byte', 'case', 'catch', 'char', 'checked', 'class',
  'const', 'continue', 'decimal', 'default', 'delegate', 'do', 'double', 'else', 'enum', 'event',
  'explicit', 'extern', 'false', 'finally', 'fixed', 'float', 'for', 'foreach', 'goto', 'if',
  'implicit', 'in', 'int', 'interface', 'internal', 'is', 'lock', 'long', 'namespace', 'new',
  'null', 'object', 'operator', 'out', 'override', 'params', 'private', 'protected', 'public',
  'readonly', 'ref', 'return', 'sbyte', 'sealed', 'short', 'sizeof', 'stackalloc', 'static',
  'string', 'struct', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'uint', 'ulong',
  'unchecked', 'unsafe', 'ushort', 'using', 'virtual', 'void', 'volatile', 'while', 'yield',
]);

const goKeywords = new Set([
  'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough', 'for',
  'func', 'go', 'goto', 'if', 'import', 'interface', 'map', 'package', 'range', 'return', 'select',
  'struct', 'switch', 'type', 'var',
]);

const rustKeywords = new Set([
  'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern',
  'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub',
  'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe',
  'use', 'where', 'while',
]);

const phpKeywords = new Set([
  'abstract', 'and', 'array', 'as', 'break', 'callable', 'case', 'catch', 'class', 'clone',
  'const', 'continue', 'declare', 'default', 'die', 'do', 'echo', 'else', 'elseif', 'empty',
  'enddeclare', 'endfor', 'endforeach', 'endif', 'endswitch', 'endwhile', 'enum', 'eval', 'exit',
  'extends', 'final', 'finally', 'fn', 'for', 'foreach', 'function', 'global', 'goto', 'if',
  'implements', 'include', 'include_once', 'instanceof', 'insteadof', 'interface', 'isset', 'list',
  'match', 'namespace', 'new', 'or', 'print', 'private', 'protected', 'public', 'readonly',
  'require', 'require_once', 'return', 'static', 'switch', 'throw', 'trait', 'try', 'unset',
  'use', 'var', 'while', 'xor', 'yield',
]);

const args = new Set(process.argv.slice(2));
const showRename = args.has('--show-renames');
let skipRename = args.has('--no-rename');

// ⚠️ AUTO-DETECT: Nếu targetLang là unsafe language → tự động bật skipRename
if (!skipRename && UNSAFE_IDENTIFIER_LANGS.has(TRANSLATION_CONFIG.targetLang)) {
  skipRename = true;
  console.log(`[AUTO] Target language "${TRANSLATION_CONFIG.targetLang}" có ký tự không-ASCII → Tự động bật --no-rename`);
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitWords(s) {
  return (s || '')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function toCamelCase(s) {
  const words = splitWords(s);
  if (words.length === 0) return 'translatedName';
  return words
    .map((w, i) => {
      const lower = w.toLowerCase();
      return i === 0 ? lower : lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join('');
}

function toPascalCase(s) {
  const words = splitWords(s);
  if (words.length === 0) return 'TranslatedName';
  return words
    .map((w) => {
      const lower = w.toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join('');
}

function resolveProjectRoot() {
  const markers = ['.git', 'main.py', 'src', 'package.json', 'pyproject.toml', 'requirements.txt'];

  function scoreDir(dir) {
    let score = 0;
    for (const m of markers) {
      if (fs.existsSync(path.join(dir, m))) score += 1;
    }
    return score;
  }

  function climb(start) {
    let cur = path.resolve(start);
    let best = { dir: cur, score: scoreDir(cur) };
    while (true) {
      const parent = path.dirname(cur);
      if (parent === cur) break;
      cur = parent;
      const score = scoreDir(cur);
      if (score > best.score) best = { dir: cur, score };
    }
    return best;
  }

  const fromCwd = climb(process.cwd());
  const fromScript = climb(path.resolve(__dirname, '..'));
  return fromScript.score > fromCwd.score ? fromScript.dir : fromCwd.dir;
}

function listTargets(root) {
  const out = [];

  function walk(dir) {
    for (const name of fs.readdirSync(dir)) {
      if (IGNORE_DIRS.has(name)) continue;

      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) {
        walk(full);
        continue;
      }

      if (!st.isFile()) continue;
      const ext = path.extname(name).toLowerCase();
      if (!DEFAULT_EXTS.has(ext)) continue;
      out.push({ full, rel: path.relative(root, full).replace(/\\/g, '/'), ext });
    }
  }

  walk(root);
  return out;
}

async function translateOne(input, retries = 3) {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + 
    TRANSLATION_CONFIG.sourceLang + '&tl=' + TRANSLATION_CONFIG.targetLang + 
    '&dt=t&q=' + encodeURIComponent(input);

  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      const out = (j?.[0] || []).map((x) => (x?.[0] || '')).join('');
      return out || input;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 300 * Math.pow(2, i)));
    }
  }
  throw lastErr;
}

function collectChineseChunks(text, bucket) {
  const chunks = text.match(zhChunkRe) || [];
  for (const c of chunks) if (hasChinese.test(c)) bucket.add(c);
}

function replaceChineseInText(text, translationMap) {
  return text.replace(zhChunkRe, (m) => translationMap.get(m) || m);
}

function sanitizeIdentifier(name, kind, lang) {
  const style = kind === 'class' ? toPascalCase(name) : toCamelCase(name);
  let cleaned = style.replace(/[^A-Za-z0-9_$]/g, '') || (kind === 'class' ? 'TranslatedName' : 'translatedName');

  if (/^[0-9]/.test(cleaned)) cleaned = `n${cleaned}`;

  const lower = cleaned.toLowerCase();
  const keywordSet = getKeywordSetForLang(lang);
  if (keywordSet.has(lower)) cleaned = `${cleaned}Var`;

  return cleaned;
}

function getKeywordSetForLang(lang) {
  switch (lang) {
    case 'py': return pythonKeywords;
    case 'java': return javaKeywords;
    case 'cpp': return cppKeywords;
    case 'cs': return csharpKeywords;
    case 'go': return goKeywords;
    case 'rust': return rustKeywords;
    case 'php': return phpKeywords;
    default: return jsTsKeywords;
  }
}

function getIdentifierRenamesPy(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = sanitizeIdentifier(translated, kind, 'py');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/^\s*(?:async\s+)?def\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/^\s*class\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*[:(]/gm)) addRename(m[1], 'class');
  for (const m of content.matchAll(/^\s*([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*=\s*/gm)) addRename(m[1], 'variable');
  for (const m of content.matchAll(/\bfor\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s+in\b/gm)) addRename(m[1], 'variable');
  for (const m of content.matchAll(/\bwith\b[^\n]*?\bas\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)/gm)) addRename(m[1], 'variable');
  for (const m of content.matchAll(/\bexcept\b[^\n]*?\bas\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)/gm)) addRename(m[1], 'variable');

  for (const m of content.matchAll(/^\s*(?:async\s+)?def\s+[A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*\s*\(([^)]*)\)/gm)) {
    const params = m[1]
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => x.replace(/^\*\*?/, '').split(':')[0].split('=')[0].trim())
      .filter(Boolean);
    for (const p of params) addRename(p, 'variable');
  }

  return renames;
}

function getIdentifierRenamesJsTs(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = sanitizeIdentifier(translated, kind, 'js');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/\b(?:async\s+)?function\s+([A-Za-z_$\u4e00-\u9fff][A-Za-z0-9_$\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/\bclass\s+([A-Za-z_$\u4e00-\u9fff][A-Za-z0-9_$\u4e00-\u9fff]*)\b/gm)) addRename(m[1], 'class');
  for (const m of content.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$\u4e00-\u9fff][A-Za-z0-9_$\u4e00-\u9fff]*)\b/gm)) addRename(m[1], 'variable');
  for (const m of content.matchAll(/\bfor\s*\([^)]*?\b(?:const|let|var)?\s*([A-Za-z_$\u4e00-\u9fff][A-Za-z0-9_$\u4e00-\u9fff]*)\s+(?:in|of)\b/gm)) addRename(m[1], 'variable');

  return renames;
}

function getIdentifierRenamesJava(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = sanitizeIdentifier(translated, kind, 'java');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/\b(?:public|private|protected|static)?\s*(?:class|interface|enum)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\b/gm)) addRename(m[1], 'class');
  for (const m of content.matchAll(/\b(?:public|private|protected|static)?\s*(?:synchronized)?\s*(?:void|int|boolean|String|double|float|long|[\w\u4e00-\u9fff]+)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/\b(?:final|static)?\s*(?:[\w\u4e00-\u9fff]+)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*[=;,]/gm)) addRename(m[1], 'variable');

  return renames;
}

function getIdentifierRenamesCpp(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = sanitizeIdentifier(translated, kind, 'cpp');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/\b(?:class|struct|enum)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\b/gm)) addRename(m[1], 'class');
  for (const m of content.matchAll(/\b(?:inline|virtual|static)?\s*(?:[\w:]+)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/\b(?:const|volatile|static)?\s*(?:[\w:]+)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*[=;,]/gm)) addRename(m[1], 'variable');

  return renames;
}

function getIdentifierRenamesCSharp(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = sanitizeIdentifier(translated, kind, 'cs');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/\b(?:public|private|protected|internal)?\s*(?:class|struct|interface|enum)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\b/gm)) addRename(m[1], 'class');
  for (const m of content.matchAll(/\b(?:public|private|protected|internal|static|async)?\s*(?:void|int|bool|string|double|[\w\u4e00-\u9fff]+)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/\b(?:const|readonly|static)?\s*[\w\u4e00-\u9fff]+\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*[=;,]/gm)) addRename(m[1], 'variable');

  return renames;
}

function getIdentifierRenamesGo(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = kind === 'type' ? toPascalCase(translated) : toCamelCase(translated);
    candidate = sanitizeIdentifier(translated, kind, 'go');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/\b(?:type|struct|interface)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\b/gm)) addRename(m[1], 'type');
  for (const m of content.matchAll(/\bfunc\s+(?:\([^)]*\))?\s*([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/\b:?=\s*(?:[\w\u4e00-\u9fff]+\s*)?([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)/gm)) addRename(m[1], 'variable');

  return renames;
}

function getIdentifierRenamesRust(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = kind === 'type' ? toPascalCase(translated) : toCamelCase(translated);
    candidate = sanitizeIdentifier(translated, kind, 'rust');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/\b(?:pub\s+)?(?:struct|enum|trait|type)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)/gm)) addRename(m[1], 'type');
  for (const m of content.matchAll(/\b(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/\b(?:let|const|static|mut)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)/gm)) addRename(m[1], 'variable');

  return renames;
}

function getIdentifierRenamesPhp(content, translationMap) {
  const used = new Set();
  const renames = new Map();

  function addRename(oldName, kind) {
    if (!hasChinese.test(oldName) || renames.has(oldName)) return;
    const translated = translationMap.get(oldName) || oldName;
    let candidate = sanitizeIdentifier(translated, kind, 'php');
    let i = 2;
    while (used.has(candidate) || candidate === oldName) {
      candidate = `${candidate}${i}`;
      i += 1;
    }
    used.add(candidate);
    renames.set(oldName, candidate);
  }

  for (const m of content.matchAll(/\b(?:final|abstract)?\s*(?:class|interface|enum)\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\b/gm)) addRename(m[1], 'class');
  for (const m of content.matchAll(/\b(?:public|private|protected|static)?\s*function\s+([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*\(/gm)) addRename(m[1], 'function');
  for (const m of content.matchAll(/\b(?:\$|public|private|protected|static)?\$?([A-Za-z_\u4e00-\u9fff][A-Za-z0-9_\u4e00-\u9fff]*)\s*[=;,]/gm)) addRename(m[1], 'variable');

  return renames;
}

function applyIdentifierRenames(content, renames) {
  const items = [...renames.entries()].sort((a, b) => b[0].length - a[0].length);
  let out = content;
  for (const [oldName, newName] of items) {
    const re = new RegExp(`(?<![A-Za-z0-9_$\\u4e00-\\u9fff])${escapeRegExp(oldName)}(?![A-Za-z0-9_$\\u4e00-\\u9fff])`, 'gu');
    out = out.replace(re, newName);
  }
  return out;
}

function tokenizePy(content, tokenPrefix) {
  const strings = [];
  const comments = [];

  const stringRe = /([rRuUbBfF]{0,2})("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g;
  let tokenized = content.replace(stringRe, (full, prefix) => {
    const idx = strings.length;
    strings.push({ text: full, prefix: prefix || '' });
    return `${tokenPrefix}STR_${idx}__`;
  });

  tokenized = tokenized.replace(/#.*$/gm, (full) => {
    const idx = comments.length;
    comments.push(full);
    return `${tokenPrefix}CMT_${idx}__`;
  });

  return { codeOnly: tokenized, strings, comments };
}

function tokenizeJsTs(content, tokenPrefix) {
  const strings = [];
  const comments = [];

  const mixedRe = /\/\*[\s\S]*?\*\/|\/\/.*$|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gm;
  const tokenized = content.replace(mixedRe, (full) => {
    if (full.startsWith('//') || full.startsWith('/*')) {
      const idx = comments.length;
      comments.push(full);
      return `${tokenPrefix}CMT_${idx}__`;
    }
    const idx = strings.length;
    strings.push({ text: full, isTemplate: full.startsWith('`') });
    return `${tokenPrefix}STR_${idx}__`;
  });

  return { codeOnly: tokenized, strings, comments };
}

function tokenizeHashStyle(content, tokenPrefix) {
  const strings = [];
  const comments = [];

  const stringRe = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;
  let tokenized = content.replace(stringRe, (full) => {
    const idx = strings.length;
    strings.push({ text: full, isTemplate: false });
    return `${tokenPrefix}STR_${idx}__`;
  });

  tokenized = tokenized.replace(/#.*$/gm, (full) => {
    const idx = comments.length;
    comments.push(full);
    return `${tokenPrefix}CMT_${idx}__`;
  });

  return { codeOnly: tokenized, strings, comments };
}

function detectLangProfile(ext) {
  const pyExts = new Set(['.py', '.pyw', '.pyi']);
  const jsTsExts = new Set(['.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx']);
  const javaExts = new Set(['.java']);
  const cppExts = new Set(['.c', '.h', '.cpp', '.cc', '.cxx', '.hpp', '.hh', '.hxx']);
  const csExts = new Set(['.cs']);
  const goExts = new Set(['.go']);
  const rustExts = new Set(['.rs']);
  const phpExts = new Set(['.php', '.phtml']);
  const hashStyleExts = new Set(['.sh', '.bash', '.zsh', '.ps1', '.bat', '.cmd']);

  if (pyExts.has(ext)) return 'py';
  if (jsTsExts.has(ext)) return 'js';
  if (javaExts.has(ext)) return 'java';
  if (cppExts.has(ext)) return 'cpp';
  if (csExts.has(ext)) return 'cs';
  if (goExts.has(ext)) return 'go';
  if (rustExts.has(ext)) return 'rust';
  if (phpExts.has(ext)) return 'php';
  if (hashStyleExts.has(ext)) return 'hash';
  return 'js';
}

function restoreTokens(content, strings, comments, tokenPrefix) {
  let out = content;
  out = out.replace(new RegExp(`${escapeRegExp(tokenPrefix)}CMT_(\\d+)__`, 'g'), (_, i) => comments[Number(i)] ?? _);
  out = out.replace(new RegExp(`${escapeRegExp(tokenPrefix)}STR_(\\d+)__`, 'g'), (_, i) => {
    const item = strings[Number(i)];
    return item && typeof item === 'object' ? item.text : item ?? _;
  });
  return out;
}

function translatePyStrings(items, translationMap) {
  return items.map((item) => {
    const prefix = (item.prefix || '').toLowerCase();
    if (prefix.includes('f')) return item;
    return { ...item, text: replaceChineseInText(item.text, translationMap) };
  });
}

function translateJsTsStrings(items, translationMap) {
  return items.map((item) => {
    if (item.isTemplate && item.text.includes('${')) return item;
    return { ...item, text: replaceChineseInText(item.text, translationMap) };
  });
}

async function translateAll(chunks) {
  const translationMap = new Map();
  let done = 0;
  let ok = 0;
  let cursor = 0;
  const concurrency = 20;

  async function worker() {
    while (true) {
      const i = cursor;
      cursor += 1;
      if (i >= chunks.length) return;

      const src = chunks[i];
      try {
        const translated = await translateOne(src);
        translationMap.set(src, translated);
        ok += 1;
      } catch {
        translationMap.set(src, src);
      }

      done += 1;
      if (done % 200 === 0 || done === chunks.length) {
        console.log(`Translated ${done}/${chunks.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { translationMap, ok };
}

(async () => {
  const root = resolveProjectRoot();
  const targets = listTargets(root);

  const chunkSet = new Set();
  for (const t of targets) {
    const content = fs.readFileSync(t.full, 'utf8');
    collectChineseChunks(content, chunkSet);
  }

  const chunks = [...chunkSet];

  console.log(`Project root: ${root}`);
  console.log(`Source language: ${TRANSLATION_CONFIG.sourceLang}`);
  console.log(`Target language: ${TRANSLATION_CONFIG.targetLang}`);
  console.log(`Rename identifiers: ${skipRename ? '❌ No' : '✅ Yes'}${UNSAFE_IDENTIFIER_LANGS.has(TRANSLATION_CONFIG.targetLang) && skipRename ? ' (auto-detected unsafe language)' : ''}`);
  console.log(`Files: ${targets.length}`);
  console.log(`Unique chunks detected: ${chunks.length}`);

  const { translationMap, ok } = await translateAll(chunks);

  let changedFiles = 0;
  for (const t of targets) {
    const before = fs.readFileSync(t.full, 'utf8');
    const localTokenPrefix = `__TOK_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}__`;
    const profile = detectLangProfile(t.ext);

    let parsed;
    if (profile === 'py') parsed = tokenizePy(before, localTokenPrefix);
    else if (profile === 'hash') parsed = tokenizeHashStyle(before, localTokenPrefix);
    else parsed = tokenizeJsTs(before, localTokenPrefix);

    let { codeOnly, comments, strings } = parsed;

    let renames;
    if (profile === 'py') renames = getIdentifierRenamesPy(codeOnly, translationMap);
    else if (profile === 'java') renames = getIdentifierRenamesJava(codeOnly, translationMap);
    else if (profile === 'cpp') renames = getIdentifierRenamesCpp(codeOnly, translationMap);
    else if (profile === 'cs') renames = getIdentifierRenamesCSharp(codeOnly, translationMap);
    else if (profile === 'go') renames = getIdentifierRenamesGo(codeOnly, translationMap);
    else if (profile === 'rust') renames = getIdentifierRenamesRust(codeOnly, translationMap);
    else if (profile === 'php') renames = getIdentifierRenamesPhp(codeOnly, translationMap);
    else renames = getIdentifierRenamesJsTs(codeOnly, translationMap);

    if (showRename && renames.size > 0) {
      console.log(`\n[${t.rel}] renames:`);
      for (const [a, b] of renames) console.log(`  ${a} -> ${b}`);
    }

    // Skip rename nếu dùng --no-rename flag (an toàn cho ngôn ngữ phi-ASCII như Tiếng Việt)
    if (skipRename) {
      renames.clear();
    }

    codeOnly = applyIdentifierRenames(codeOnly, renames);
    const translatedComments = comments.map((line) => replaceChineseInText(line, translationMap));
    const translatedStrings = profile === 'py'
      ? translatePyStrings(strings, translationMap)
      : (profile === 'js' || profile === 'hash')
      ? strings.map((item) => ({...item, text: replaceChineseInText(item.text, translationMap)}))
      : translateJsTsStrings(strings, translationMap);

    const after = restoreTokens(codeOnly, translatedStrings, translatedComments, localTokenPrefix);

    if (after !== before) {
      changedFiles += 1;
      fs.writeFileSync(t.full, after, 'utf8');
    }
  }

  console.log(`Translated chunks fetched from API: ${ok}`);
  console.log(`Changed files: ${changedFiles}`);
  console.log('Done. Changes written.');
})();
