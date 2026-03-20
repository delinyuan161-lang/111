import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 修复路径：直接指向项目根目录下的 .env
const envPath = path.resolve(process.cwd(), '.env');

console.log("================ 🔍 环境变量终极诊断 ================");
console.log("1. 我正在寻找的 .env 绝对路径是：", envPath);
console.log("2. 这个路径下有文件吗？", fs.existsSync(envPath) ? "✅ 存在" : "❌ 不存在 (找错地方了！)");

dotenv.config({ path: envPath, override: true });

console.log("3. 加载完毕后，内存里的 GEMINI_API_KEY 是：", process.env.GEMINI_API_KEY ? "✅ 成功读到" : "❌ 还是 undefined");
if (process.env.GEMINI_API_KEY) {
    console.log("4. 读到的 Key 前6位是:", process.env.GEMINI_API_KEY.substring(0, 6));
}
console.log("====================================================");

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API routes
  // app.use("/api", apiRoutes); // Removed

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
      root: path.join(process.cwd(), 'frontend'),
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'frontend', 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
