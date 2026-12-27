// Web Worker: downloads a level's data.bin, inflates it, decodes every buffer (meshopt) and hands the typed arrays back
// without copying (each owns its ArrayBuffer, which goes in the transfer list). Keeps the page responsive while a level
// of a few MB is decoded. Message in: { reqId, url or bytes, manifest, copy } (bytes: the page had them already; copy: names of buffers
// to copy for the tree worker, so that the page does not have to). Message out: { reqId, buffers, copies } or { reqId, error }.
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { decodeData } from './format.js';
import { decodeWebp } from './webpDecode.js';

self.onmessage = async e => {
  const { reqId, url, bytes, manifest, copy = [] } = e.data;
  try {
    let data = bytes;
    if (!data) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      data = await res.arrayBuffer();
    }
    const buffers = await decodeData(manifest, new Uint8Array(data), { decoder: MeshoptDecoder, webp: decodeWebp });
    const copies = Object.fromEntries(copy.map(name => [name, buffers[name].slice()]));
    self.postMessage({ reqId, buffers, copies }, [...Object.values(buffers), ...Object.values(copies)].map(a => a.buffer));
  } catch (err) {
    self.postMessage({ reqId, error: (err && err.message) || String(err) });
  }
};
