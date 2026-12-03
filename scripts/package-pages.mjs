import { copyFile } from 'node:fs/promises';
await Promise.all(['_worker.js', '_routes.json', '_headers'].map(name => copyFile('pages/' + name, 'dist/' + name)));
