import http from 'http'; import fs from 'fs'; import path from 'path';
const [dir, port] = [process.argv[2], Number(process.argv[3])];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
http.createServer((q, s) => { let p = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(dir, 'index.html'); s.setHeader('Content-Type', mime[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(s); }).listen(port, () => console.log('serving', dir, port));
