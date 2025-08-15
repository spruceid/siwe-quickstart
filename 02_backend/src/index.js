// -------------------------------------------------------------
//  SIWE + Origin-Proof-Token (OPT) Demo Backend
// -------------------------------------------------------------
import cors from 'cors';
import express from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import { generateNonce, SiweMessage } from 'siwe';

const app = express();

// ─── Middlewares ─────────────────────────────────────────────
app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: true,           // 调试期允许任意来源
    credentials: true       // 发送 / 接收 cookie
  })
);

// ─── 常量 ─────────────────────────────────────────────────────
const OPT_SECRET = process.env.OPT_SECRET || 'CHANGE_THIS_SECRET';

// ─── GET /nonce ──────────────────────────────────────────────
// 1) 生成 nonce                  2) 计算 OPT = HMAC(origin+nonce)
// 3) Set-Cookie: siwe_opt=...    4) 返回 {nonce,opt}
app.get('/nonce', (req, res) => {
  const nonce  = generateNonce();
  const origin = req.headers.origin || '';

  const opt = crypto
    .createHmac('sha256', OPT_SECRET)
    .update(origin + nonce)
    .digest('hex');

  // SameSite=Lax 便于跨端口调试；生产建议 Strict + HTTPS + Secure
  res.cookie('siwe_opt', opt, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: false
  });

  res.json({ nonce, opt });
});

// ─── POST /verify ────────────────────────────────────────────
app.post('/verify', async (req, res) => {
  try {
    const { message, signature } = req.body;
    const siweMsg = new SiweMessage(message);

    const { domain, nonce } = siweMsg;
    const origin     = req.headers.origin || '';
    const optCookie  = req.cookies.siwe_opt || '';

    const expectedOpt = crypto
      .createHmac('sha256', OPT_SECRET)
      .update(origin + nonce)
      .digest('hex');

    // 1. 校验 OPT：cookie 要存在、且 message.resources 里要包含
    if (!optCookie || optCookie !== expectedOpt || !message.includes(expectedOpt)) {
      return res.status(401).json({ success: false, error: 'Invalid OPT' });
    }

    // 2. 校验 SIWE 签名 + 域名 + nonce
    await siweMsg.verify({ signature, domain, nonce });

    // 3. 登录成功
    return res.json({ success: true, address: siweMsg.address });
  } catch (err) {
    return res
      .status(401)
      .json({ success: false, error: err.message || 'Verification failed' });
  }
});

// ─── 启动 ────────────────────────────────────────────────────
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ Backend listening on http://localhost:${PORT}`);
});
