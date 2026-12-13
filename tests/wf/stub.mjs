// Preload for running a workflow script locally: fake clock + mocked fetch (gist + ntfy).
import fs from 'node:fs';
const cfg = JSON.parse(fs.readFileSync(process.env.WF_STUB, 'utf8'));
const RealDate = Date;
const fixed = new RealDate(cfg.now).getTime();
globalThis.Date = class extends RealDate {
  constructor(...a){ if(a.length) super(...a); else super(fixed); }
  static now(){ return fixed; }
};
const calls = [];
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  calls.push({ url, method: init.method || 'GET', headers: init.headers || {}, body: init.body });
  const resp = (ok, status, body) => ({ ok, status, json: async () => body, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });
  if (url.startsWith('https://ntfy.sh/')) return resp(cfg.ntfyStatus ? cfg.ntfyStatus < 300 : true, cfg.ntfyStatus || 200, 'ok');
  if (url.startsWith('https://api.github.com/gists/')) {
    if (cfg.apiStatus && cfg.apiStatus !== 200) return resp(false, cfg.apiStatus, {});
    return resp(true, 200, { files: cfg.files });
  }
  if (url.startsWith('https://gist.githubusercontent.com/')) {
    if (cfg.rawContent) return resp(true, 200, cfg.rawContent);
    return resp(false, 404, '');
  }
  return resp(false, 404, '');
};
process.on('exit', () => { fs.writeFileSync(process.env.WF_OUT, JSON.stringify(calls)); });
