// -------------------------------------------------------------
//  SIWE + OPT Demo Frontend
// -------------------------------------------------------------
import { BrowserProvider } from 'ethers';
import { SiweMessage }     from 'siwe';

const apiBase = 'http://localhost:3000';
const origin  = window.location.origin;       // http://localhost:8080
const domain  = window.location.host;         // localhost:8080
const provider = new BrowserProvider(window.ethereum);

// —— helper: GET /nonce ————————————————————————————————
async function fetchNonceAndOpt () {
  const res = await fetch(`${apiBase}/nonce`, { credentials: 'include' });
  if (!res.ok) throw new Error('Cannot get nonce');
  return res.json();                          // {nonce,opt}
}

// —— helper: 构造含 OPT 的 SIWE message ————————————————
function buildSiweMessage (address, nonce, opt) {
  const msg = new SiweMessage({
    domain,
    address,
    statement: 'Sign in with Ethereum to the demo.',
    uri: origin,
    version: '1',
    chainId: 1,
    nonce,
    resources: [`origin-proof:${opt}`]
  });
  return msg.prepareMessage();
}

// —— UI actions ————————————————————————————————
async function connectWallet () {
  await provider.send('eth_requestAccounts', []);
  alert('Wallet connected');
}

async function signInWithEthereum () {
  try {
    // (1) nonce + opt
    const { nonce, opt } = await fetchNonceAndOpt();

    // (2) wallet 签名
    const signer   = await provider.getSigner();
    const address  = await signer.getAddress();
    const message  = buildSiweMessage(address, nonce, opt);
    const signature = await signer.signMessage(message);

    // (3) POST /verify
    const res = await fetch(`${apiBase}/verify`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Origin: apiBase },
      body: JSON.stringify({ message, signature })
    });

    if (res.ok) {
      alert('✅ Logged-in — SIWE & OPT verified');
    } else {
      alert('❌ Login failed: ' + (await res.text()));
    }
  } catch (e) {
    console.error(e);
    alert('Error: ' + e.message);
  }
}

// —— 绑定按钮 ————————————————————————————————
document.getElementById('connectWalletBtn').onclick = connectWallet;
document.getElementById('siweBtn').onclick          = signInWithEthereum;
