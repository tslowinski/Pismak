import { scan } from "./scan";
self.onmessage = ({ data }) => {
  try {
    self.postMessage(scan(data));
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
