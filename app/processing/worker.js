import { scan } from "./scan";
self.onmessage = ({ data }) => {
  try {
    const result = scan(data);
    self.postMessage(
      result,
      result.copyPage
        ? [result.writingArea.pixels.buffer]
        : result.glyphs.map((g) => g.crop.buffer),
    );
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
