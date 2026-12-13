async function init() {
  const root = new URL("/runtime/", self.location).href;
  const { loadPyodide } = await import(root + "pyodide.mjs");
  const py = await loadPyodide({ indexURL: root });
  const codec = await import(root + "brotli_wasm.js");
  await codec.default();
  self.encodeBrotli = (buf) =>
    codec.compress(new Uint8Array(buf.toJs()), { quality: 6 });
  self.decodeBrotli = (buf) => codec.decompress(new Uint8Array(buf.toJs()));
  py.runPython(`
import js, sys, types, json
brotli = types.ModuleType('brotli')
brotli.MODE_FONT = 2
brotli.MODE_TEXT = 1
brotli.compress = lambda data,mode: bytes(js.encodeBrotli(data).to_py())
brotli.decompress = lambda data: bytes(js.decodeBrotli(data).to_py())
sys.modules['brotli'] = brotli
`);
  py.unpackArchive(await (await fetch("/fonttools.zip")).arrayBuffer(), "zip");
  py.runPython(await (await fetch("/build.py")).text());
  return py;
}
let ready;
self.onmessage = async ({ data }) => {
  try {
    const py = await (ready ??= init());
    py.globals.set("request_json", JSON.stringify(data));
    const result = py.runPython(
      "params=json.loads(request_json)\nbuild(params,params['format'])",
    );
    const bytes = result.toJs();
    result.destroy();
    py.runPython("del params, request_json");
    const out = bytes;
    self.postMessage({ out });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
