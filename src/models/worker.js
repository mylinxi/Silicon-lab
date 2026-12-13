import { simulate } from './engine.mjs';
import ivlpp from '../../vendor/icarus/ivlpp.wasm';
import ivl from '../../vendor/icarus/ivl.wasm';
import vvp from '../../vendor/icarus/vvp.wasm';
self.onmessage = async ({ data }) => {
  const { source, bench } = data;
  self.postMessage(await simulate(source, bench, { ivlpp, ivl, vvp }));
};
