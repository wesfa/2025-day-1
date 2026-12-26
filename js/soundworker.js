// Makes the sleep-sound mixes off the main thread, so sliders and scrolling stay smooth while a sound is built.
import { render } from './soundgen.js';

self.onmessage = (e) => {
  const { id, req } = e.data;
  try {
    const wav = render(req, (prog) => self.postMessage({ id, prog }));   // how far along, for the progress bar
    self.postMessage({ id, wav }, [wav]);
  } catch (err) {
    self.postMessage({ id, err: String(err && err.message || err) });
  }
};
