"use strict";

const fs = require("node:fs");
const encode = (path) => fs.readFileSync(path).toString("base64");
const models = {
  classic: "tevy-classic",
  muscle: "tevy-muscle",
  rally: "tevy-rally",
  super: "tevy-super",
  "sports-coupe": "mint-sports-coupe",
  "electric-gt": "tevy-electric-gt"
};
const data = {
  models: Object.fromEntries(Object.entries(models).map(([name, file]) => [name, encode(`assets/models/${file}.glb`)])),
  basisJs: encode("node_modules/three/examples/jsm/libs/basis/basis_transcoder.js"),
  basisWasm: encode("node_modules/three/examples/jsm/libs/basis/basis_transcoder.wasm")
};

fs.writeFileSync("assets/models/model-data.js", `window.RekenCarAssets=${JSON.stringify(data)};\n`);
