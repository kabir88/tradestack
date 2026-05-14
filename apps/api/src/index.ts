import app from './app';

const PORT = parseInt(process.env['PORT'] ?? '3001', 10);

app.listen(PORT, () => {
  console.log(`[API] Running on http://localhost:${PORT}`);
  console.log(`[API] NODE_ENV: ${process.env['NODE_ENV'] ?? 'development'}`);
});
