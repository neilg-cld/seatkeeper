let JSDOM; try{ ({ JSDOM } = require('jsdom')); }catch(e){ ({ JSDOM } = require(process.env.JSDOM_PATH || '/home/claude/work/test/node_modules/jsdom')); }
const fs = require('fs');
const nodeCrypto = require('crypto');

function load(htmlPath, opts) {
  opts = opts || {};
  const html = fs.readFileSync(htmlPath, 'utf8');
  const calls = [];
  const dom = new JSDOM(html, {
    url: opts.url || 'https://example.github.io/seatkeeper/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w) {
      if (!w.structuredClone) w.structuredClone = v => JSON.parse(JSON.stringify(v));
      if (!w.crypto) w.crypto = {};
      w.crypto.subtle = nodeCrypto.webcrypto.subtle;
      w.crypto.getRandomValues = a => nodeCrypto.webcrypto.getRandomValues(a);
      w.TextEncoder = TextEncoder;
      w.confirm = () => true;
      w.print = () => {};
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));
      w.fetch = async (url, init) => {
        init = init || {};
        calls.push({ url: String(url), method: init.method || 'GET', body: init.body });
        if (opts.fetch) return opts.fetch(String(url), init, calls);
        return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
      };
      if (opts.beforeParse) opts.beforeParse(w);
    }
  });
  return { dom, w: dom.window, calls };
}
module.exports = { load };
