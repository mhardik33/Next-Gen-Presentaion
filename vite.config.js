import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'production-save-plugin',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (req.url === '/api/save-edits' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk.toString(); });
            req.on('end', async () => {
              try {
                const { edits } = JSON.parse(body);
                if (!edits || edits.length === 0) {
                  res.statusCode = 200;
                  return res.end(JSON.stringify({ success: true, savedCount: 0, message: 'No edits to save.' }));
                }

                const filePath = path.resolve(__dirname, 'src/slidesContent.js');
                let content = fs.readFileSync(filePath, 'utf-8');

                // === ATOMIC WRITE: Create timestamped backup ===
                const backupDir = path.resolve(__dirname, 'backups');
                if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const backupPath = path.join(backupDir, `slidesContent.backup.${timestamp}.js`);
                fs.writeFileSync(backupPath, content, 'utf-8');

                // Clean up old backups (keep last 10)
                const backups = fs.readdirSync(backupDir)
                  .filter(f => f.startsWith('slidesContent.backup.'))
                  .sort()
                  .reverse();
                for (let i = 10; i < backups.length; i++) {
                  fs.unlinkSync(path.join(backupDir, backups[i]));
                }

                let savedCount = 0;
                let failCount = 0;
                const errors = [];

                for (const edit of edits) {
                  const { editId, originalText, newText } = edit;

                  if (!editId || newText === undefined) {
                    failCount++;
                    errors.push(`Invalid edit: missing editId or newText`);
                    continue;
                  }

                  // Safety: reject edits that could inject code
                  if (typeof newText === 'string' && newText.match(/<(script|iframe)/i)) {
                    failCount++;
                    errors.push(`Edit for ${editId} rejected: unsafe content detected.`);
                    continue;
                  }

                  // === KEY-VALUE REPLACEMENT ===
                  // Find the pattern: "editId": "value"  or  "editId":  "value"
                  // We need to match the key and replace just the value

                  // Escape the editId for regex
                  const escapedId = editId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

                  // Build regex to find: "key":  "old value",
                  // Supports both single-line and values with escaped quotes
                  const keyPattern = new RegExp(
                    `("${escapedId}":\\s*)"((?:[^"\\\\]|\\\\.)*)"`,
                    'g'
                  );

                  const matches = content.match(keyPattern);

                  if (matches && matches.length === 1) {
                    // Escape the new text for JS string (handle quotes, backslashes, newlines)
                    const escapedNewText = newText
                      .replace(/\\/g, '\\\\')
                      .replace(/"/g, '\\"')
                      .replace(/\n/g, '\\n')
                      .replace(/\r/g, '\\r')
                      .replace(/\t/g, '\\t');

                    content = content.replace(keyPattern, `$1"${escapedNewText}"`);
                    savedCount++;
                  } else if (matches && matches.length > 1) {
                    failCount++;
                    errors.push(`Edit for ${editId}: AMBIGUOUS — found ${matches.length} matches. Skipped for safety.`);
                  } else {
                    failCount++;
                    errors.push(`Edit for ${editId}: key not found in slidesContent.js.`);
                  }
                }

                if (savedCount > 0) {
                  // === VALIDATE before writing ===
                  // Quick check: file should still be valid JS (all quotes balanced)
                  try {
                    // Simple syntax check - try to parse as a module would
                    // We check that the structure is intact by verifying bracket/brace matching
                    let braces = 0, brackets = 0, inString = false, escapeNext = false;
                    for (const ch of content) {
                      if (escapeNext) { escapeNext = false; continue; }
                      if (ch === '\\') { escapeNext = true; continue; }
                      if (ch === '"' && !inString) { inString = true; continue; }
                      if (ch === '"' && inString) { inString = false; continue; }
                      if (!inString) {
                        if (ch === '{') braces++;
                        if (ch === '}') braces--;
                        if (ch === '[') brackets++;
                        if (ch === ']') brackets--;
                      }
                    }
                    if (braces !== 0 || brackets !== 0 || inString) {
                      throw new Error(`Syntax validation failed: unbalanced structure (braces: ${braces}, brackets: ${brackets})`);
                    }
                  } catch (validationError) {
                    // ROLLBACK: restore from backup
                    fs.writeFileSync(filePath, fs.readFileSync(backupPath, 'utf-8'), 'utf-8');
                    res.statusCode = 500;
                    return res.end(JSON.stringify({
                      success: false,
                      error: `Save aborted and rolled back: ${validationError.message}`
                    }));
                  }

                  // Write the validated content
                  fs.writeFileSync(filePath, content, 'utf-8');
                }

                res.statusCode = 200;
                res.end(JSON.stringify({
                  success: true,
                  savedCount,
                  failCount,
                  errors,
                  message: `Saved ${savedCount} edits. ${failCount > 0 ? `Failed ${failCount}.` : ''}`
                }));

              } catch (e) {
                console.error('Save plugin error:', e);
                res.statusCode = 500;
                res.end(JSON.stringify({ success: false, error: e.message }));
              }
            });
          } else {
            next();
          }
        });
      }
    }
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
