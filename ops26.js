// ops26: brains work out of the box on every device – relay address is built in, brains default ON, only the app key is typed once per device
const BRAIN_URL = "https://ds-brains.arhamjainofficial.workers.dev";
(function () {
  const c = waCfg(); if (!c.url) c.url = BRAIN_URL;
  if (S.brainOn === undefined) S.brainOn = true;
  try { save(); } catch (e) { }
})();
const _vs26 = typeof viewSettings === "function" ? viewSettings : null;
render();
