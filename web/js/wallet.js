// Adena: the Gno.land browser wallet (https://adena.app).
import { CHAIN_ID, CHAIN_NAME, RPC, REALM } from './config.js';
import { emit } from './bus.js';

const KEY = 'balablu.adena';
let addr = null;
try { addr = localStorage.getItem(KEY); } catch { /* private mode */ }

export const installed = () => typeof window !== 'undefined' && !!window.adena;
export const account = () => addr;

function set(a) {
  addr = a;
  try { a ? localStorage.setItem(KEY, a) : localStorage.removeItem(KEY); } catch { /* ignore */ }
  emit('wallet', a);
}

async function onChain() {
  const net = await window.adena.GetNetwork().catch(() => null);
  if (net?.data?.chainId === CHAIN_ID) return;
  let r = await window.adena.SwitchNetwork(CHAIN_ID);
  if (r.status !== 'success' && /UNADDED/i.test(r.type || '')) {
    await window.adena.AddNetwork({ chainId: CHAIN_ID, chainName: CHAIN_NAME, rpcUrl: RPC });
    r = await window.adena.SwitchNetwork(CHAIN_ID);
  }
}

export async function connect() {
  if (!installed()) throw new Error('Adena is not installed. Get it at adena.app, then reload this page.');
  const r = await window.adena.AddEstablish('BalaBlu');
  if (r.status !== 'success' && r.code !== 4001) throw new Error(r.message || 'The wallet did not connect.');
  await onChain();
  const acc = await window.adena.GetAccount();
  if (acc.status !== 'success') throw new Error(acc.message || 'Could not read your wallet address.');
  set(acc.data.address);
  return acc.data.address;
}

export function disconnect() { set(null); }

/** Call a realm function with the connected wallet. */
export async function call(func, args) {
  if (!addr) throw new Error('Connect your wallet first.');
  const r = await window.adena.DoContract({
    messages: [{ type: '/vm.m_call', value: { caller: addr, send: '', pkg_path: REALM, func, args: args.map(String) } }],
    networkInfo: { chainId: CHAIN_ID, rpcUrl: RPC },
  });
  if (r.status !== 'success') throw new Error(r.message || r.data?.message || 'The transaction failed.');
  return { tx: r.data?.hash, height: r.data?.height };
}

/** Keep the saved address in step with the wallet (account switch, lock). */
export function watch() {
  if (!installed() || !window.adena.On) return;
  try { window.adena.On('changedAccount', (a) => set(typeof a === 'string' ? a : null)); } catch { /* older Adena */ }
}
