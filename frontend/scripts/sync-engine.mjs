// Copies the pricing engine from the backend so the in-browser fallback matches the API exactly.
import fs from 'node:fs';
fs.cpSync('../backend/src/engine', 'src/engine', { recursive: true });
fs.copyFileSync('../backend/src/data/samples.js', 'src/data/samples.js');
console.log('Engine synced from backend.');
