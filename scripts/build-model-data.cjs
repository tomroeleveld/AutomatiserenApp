"use strict";

const fs = require("node:fs");
const encode = (path) => fs.readFileSync(path).toString("base64");
const names = ["classic", "muscle", "rally", "super"];
const data = {
  models: Object.fromEntries(names.map((name) => [name, encode(`assets/models/tevy-${name}.glb`)])),
  basisJs: encode("node_modules/three/examples/jsm/libs/basis/basis_transcoder.js"),
  basisWasm: encode("node_modules/three/examples/jsm/libs/basis/basis_transcoder.wasm")
};

fs.writeFileSync("assets/models/model-data.js", `window.RekenCarAssets=${JSON.stringify(data)};\n`);
