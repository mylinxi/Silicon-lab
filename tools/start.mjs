import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
const port = Number(process.env.PORT || 4178);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('PORT 必须在 1024 到 65535 之间');
const address = 'http://127.0.0.1:' + port + '/';
const server = http.createServer(async (req, res) => {
  if (
    !['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host) ||
    !['GET', 'HEAD'].includes(req.method)
  )
    return res.writeHead(403).end();
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) return res.writeHead(404).end();
  try {
    const file = await readFile(new URL('../public/index.html', import.meta.url));
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
    });
    res.end(req.method === 'HEAD' ? undefined : file);
  } catch {
    res.writeHead(503).end('Run npm run build');
  }
});
server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? '本机端口 ' + port + ' 已被占用。请先查看是否已启动硅阶实验室，或关闭原来的服务再重试。'
      : error.message,
  );
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log(
    '\n硅阶实验室 · 本机服务\n\n' +
      address +
      '\n\n请保留此窗口。结束学习时，先在网页里退出账号，再在这里按 Control + C 关闭本机服务。\n',
  );
  if (process.argv.includes('--open') && process.platform === 'darwin') {
    const opener = spawn('/usr/bin/open', [address], { stdio: 'ignore', shell: false });
    opener.on('error', () => console.error('请复制上方本机地址到浏览器打开。'));
  }
});
