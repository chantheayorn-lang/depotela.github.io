'use strict';
// សំណើមកពីណា៖ កុំព្យូទ័រនេះ បណ្តាញក្នុងដេប៉ូ ឬអ៊ីនធឺណិត
const net = require('node:net');
const { TRUST_PROXY } = require('./config');

// header ដែល proxy ឬ tunnel បន្ថែម
const PROXY_HEADERS = ['forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip', 'cf-connecting-ip', 'cf-ray'];

const plain = ip => String(ip || '').replace(/^::ffff:/i, '');
const isLoopback = ip => ip === '::1' || /^127\./.test(ip);
const isPrivate = ip => isLoopback(ip)
  || /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
  || (net.isIPv6(ip) && /^(f[cd]|fe80)/i.test(ip));

const viaProxy = req => PROXY_HEADERS.some(h => req.headers[h] !== undefined);

function hostName(req) {
  try { return new URL('http://' + req.headers.host).hostname.replace(/^\[|\]$/g, ''); } catch (_) { return ''; }
}

// បើកផ្ទាល់លើកុំព្យូទ័រដែលដំណើរការ server (http://localhost:3000)
function fromThisComputer(req) {
  const host = hostName(req);
  return !viaProxy(req) && isLoopback(plain(req.socket.remoteAddress)) && (host === 'localhost' || isLoopback(host));
}

// កុំព្យូទ័រនេះ ឬឧបករណ៍ក្នុង Wi-Fi តែមួយ ដោយមិនឆ្លងកាត់ proxy
function fromLocalNetwork(req) {
  const host = hostName(req);
  const localHost = net.isIP(host) ? isPrivate(host) : host !== '' && (!host.includes('.') || /\.(local|localhost)$/.test(host));
  return !viaProxy(req) && isPrivate(plain(req.socket.remoteAddress)) && localHost;
}

// IP សម្រាប់រាប់ការវាយពាក្យសម្ងាត់ខុស។ ជឿ header តែពេល TRUST_PROXY ត្រូវបានកំណត់ ហើយសំណើមកពី proxy លើម៉ាស៊ីននេះ
function clientIp(req) {
  const direct = plain(req.socket.remoteAddress) || '?';
  if (!TRUST_PROXY || !isLoopback(direct)) return direct;
  const value = TRUST_PROXY === 'cloudflare'
    ? req.headers['cf-connecting-ip']
    : String(req.headers['x-forwarded-for'] || '').split(',').pop(); // ធាតុចុងក្រោយ = proxy របស់យើងបន្ថែម
  const ip = String(value || '').trim();
  return net.isIP(ip) ? ip : direct;
}

module.exports = { fromThisComputer, fromLocalNetwork, clientIp };
