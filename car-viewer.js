import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

(() => {
  const views = new Set();
  const modelPromises = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const variants = [
    { model: "classic", spoiler: "low", bodykit: "street", stripe: "single", wheels: "silver", exhaust: "single" },
    { model: "muscle", spoiler: "none", bodykit: "wide", stripe: "double", wheels: "black", exhaust: "dual" },
    { model: "rally", spoiler: "rally", bodykit: "rally", stripe: "none", wheels: "rally", exhaust: "single" },
    { model: "classic", spoiler: "ducktail", bodykit: "classic", stripe: "double", wheels: "gold", exhaust: "twin" },
    { model: "super", spoiler: "active", bodykit: "super", stripe: "center", wheels: "split", exhaust: "quad" },
    { model: "super", spoiler: "gt", bodykit: "track", stripe: "none", wheels: "carbon", exhaust: "twin" },
    { model: "super", spoiler: "low", bodykit: "street", stripe: "triple", wheels: "silver", exhaust: "quad" },
    { model: "classic", spoiler: "rally", bodykit: "wide", stripe: "center", wheels: "black", exhaust: "dual" },
    { model: "super", spoiler: "gt", bodykit: "rally", stripe: "double", wheels: "gold", exhaust: "twin" },
    { model: "muscle", spoiler: "ducktail", bodykit: "track", stripe: "triple", wheels: "split", exhaust: "single" },
    { model: "rally", spoiler: "active", bodykit: "wide", stripe: "none", wheels: "rally", exhaust: "quad" }
  ];
  let renderer;
  let loader;
  let frame;
  let glowTexture;

  function initializeRenderer() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (url.endsWith("basis_transcoder.js")) return `data:application/javascript;base64,${window.RekenCarAssets.basisJs}`;
      if (url.endsWith("basis_transcoder.wasm")) return `data:application/wasm;base64,${window.RekenCarAssets.basisWasm}`;
      return url;
    });
    const textures = new KTX2Loader(manager).setTranscoderPath("./").detectSupport(renderer);
    loader = new GLTFLoader(manager).setKTX2Loader(textures).setMeshoptDecoder(MeshoptDecoder);
  }

  function loadModel(key) {
    if (!modelPromises.has(key)) {
      const source = window.RekenCarAssets.models[key];
      if (!source) return Promise.reject(new Error(`3D-model "${key}" ontbreekt.`));
      const bytes = Uint8Array.from(atob(source), (character) => character.charCodeAt(0));
      const promise = new Promise((resolve, reject) => loader.parse(bytes.buffer, "", resolve, reject));
      modelPromises.set(key, promise);
    }
    return modelPromises.get(key);
  }

  function cloneModel(source, color) {
    const car = source.scene.clone(true);
    const materials = new Map();
    car.traverse((object) => {
      if (!object.isMesh) return;
      const copy = (original) => {
        if (!materials.has(original)) {
          const clone = original.clone();
          if (/^paint(?:_body)?$/i.test(clone.name)) clone.color.set(color);
          materials.set(original, clone);
        }
        return materials.get(original);
      };
      object.material = Array.isArray(object.material) ? object.material.map(copy) : copy(object.material);
    });
    return { car, materials: [...materials.values()] };
  }

  function addCustomDetails(state, variant) {
    state.car.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(state.car);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const trackWidth = size.x * 0.92;
    const bodyHeight = size.y;
    const customMaterials = [];

    const material = (color, metalness = 0.15, roughness = 0.45) => {
      const surface = new THREE.MeshStandardMaterial({ color, metalness, roughness });
      customMaterials.push(surface);
      return surface;
    };
    const black = material("#171921", 0.55, 0.32);
    const carbon = material("#25282f", 0.35, 0.38);
    const chrome = material("#c8d1dc", 0.9, 0.18);

    const mesh = (geometry, surface, name) => {
      const object = new THREE.Mesh(geometry, surface);
      object.name = name;
      state.car.add(object);
      return object;
    };

    if (variant.bodykit !== "none") {
      const skirtHeight = Math.max(0.035, bodyHeight * 0.045);
      [-1, 1].forEach((side) => {
        const skirt = mesh(
          new THREE.BoxGeometry(Math.max(0.08, size.x * 0.055), skirtHeight, size.z * 0.58),
          variant.bodykit === "track" ? carbon : black,
          "bodykit_side_skirt"
        );
        skirt.position.set(side * trackWidth * 0.5, bounds.min.y + skirtHeight * 0.55, center.z);
      });
      if (["super", "track", "wide", "rally"].includes(variant.bodykit)) {
        const splitter = mesh(
          new THREE.BoxGeometry(trackWidth * 0.82, 0.035, Math.max(0.18, size.z * 0.11)),
          carbon,
          "bodykit_front_splitter"
        );
        splitter.position.set(0, bounds.min.y + 0.035, bounds.max.z - size.z * 0.04);
      }
    }

    if (variant.stripe !== "none") {
      const stripeWidth = variant.stripe === "triple" ? 0.075 : 0.13;
      const stripeCount = variant.stripe === "triple" ? 3 : variant.stripe === "double" ? 2 : 1;
      const stripe = material(variant.stripe === "center" ? "#f4c84a" : "#f7f7f2", 0.12, 0.3);
      const stripeLength = variant.stripe === "triple" ? size.z * 0.78 : size.z * 0.62;
      const positions = stripeCount === 3 ? [-0.22, 0, 0.22] : stripeCount === 2 ? [-0.16, 0.16] : [0];
      positions.forEach((offset) => {
        const line = mesh(
          new THREE.BoxGeometry(stripeWidth, 0.012, stripeLength),
          stripe,
          "racing_stripe"
        );
        line.position.set(center.x + offset * size.x, bounds.max.y + 0.006, center.z);
      });
    }

    if (variant.spoiler !== "none") {
      const wingColor = variant.spoiler === "rally" ? carbon : black;
      const wing = new THREE.Group();
      wing.name = "custom_spoiler";
      state.car.add(wing);
      const rearZ = bounds.min.z + size.z * 0.08;
      const wingWidth = variant.spoiler === "gt" ? size.x * 0.82 : size.x * (variant.spoiler === "rally" ? 0.88 : 0.68);
      const wingY = variant.spoiler === "ducktail"
        ? bounds.max.y - bodyHeight * 0.08
        : bounds.max.y + (variant.spoiler === "gt" || variant.spoiler === "active" ? bodyHeight * 0.18 : bodyHeight * 0.08);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(wingWidth, variant.spoiler === "gt" ? 0.075 : 0.045, variant.spoiler === "rally" ? 0.34 : 0.22),
        wingColor
      );
      blade.position.set(0, wingY, rearZ);
      wing.add(blade);
      if (!["low", "ducktail"].includes(variant.spoiler)) {
        [-1, 1].forEach((side) => {
          const support = new THREE.Mesh(
            new THREE.BoxGeometry(0.045, Math.max(0.12, bodyHeight * 0.16), 0.055),
            wingColor
          );
          support.position.set(side * wingWidth * 0.34, wingY - bodyHeight * 0.08, rearZ);
          wing.add(support);
        });
      }
    }

    const wheelConfigs = {
      silver: { color: "#d8dde5", ring: "#6e7a89", tube: 0.025 },
      black: { color: "#20242b", ring: "#111318", tube: 0.035 },
      rally: { color: "#edeff2", ring: "#3a414d", tube: 0.045 },
      gold: { color: "#d0ad50", ring: "#8b6d29", tube: 0.03 },
      split: { color: "#aab2bf", ring: "#4b5564", tube: 0.02 },
      carbon: { color: "#343840", ring: "#111318", tube: 0.022 }
    };
    const wheelConfig = wheelConfigs[variant.wheels];
    ["wheel_FL", "wheel_FR", "wheel_RL", "wheel_RR"].forEach((name) => {
      const wheel = state.car.getObjectByName(name);
      if (!wheel) return;
      wheel.updateWorldMatrix(true, false);
      const wheelBounds = new THREE.Box3().setFromObject(wheel);
      const wheelSize = wheelBounds.getSize(new THREE.Vector3());
      const radius = Math.max(0.12, Math.min(wheelSize.y, wheelSize.z) * 0.38);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(radius, wheelConfig.tube, 10, 18),
        material(wheelConfig.ring, 0.8, 0.22)
      );
      rim.name = "custom_wheel_rim";
      rim.rotation.y = Math.PI / 2;
      rim.scale.setScalar(variant.wheels === "rally" ? 1.08 : 1);
      wheel.add(rim);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, wheelConfig.tube * 1.8, 14),
        material(wheelConfig.color, 0.75, 0.25)
      );
      hub.name = "custom_wheel_hub";
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);
    });

    const exhaustCount = variant.exhaust === "quad" ? 2 : variant.exhaust === "none" ? 0 : 1;
    const exhaustWidth = Math.max(0.13, trackWidth * 0.12);
    for (let index = 0; index < exhaustCount; index += 1) {
      const side = exhaustCount === 1 ? 0 : index === 0 ? -1 : 1;
      const exhaust = mesh(
        new THREE.CylinderGeometry(0.055, 0.065, 0.32, 12),
        chrome,
        "custom_exhaust"
      );
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(
        side * exhaustWidth,
        bounds.min.y + bodyHeight * 0.16,
        bounds.min.z - 0.08
      );
    }
    state.materials.push(...customMaterials);
  }

  function addLampGlows(state) {
    if (!glowTexture) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const context = canvas.getContext("2d");
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.18, "rgba(255,255,255,0.9)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);
      glowTexture = new THREE.CanvasTexture(canvas);
    }

    state.car.updateMatrixWorld(true);
    const frontBoxes = [];
    const rear = new THREE.Box3();
    const rearIndicatorBoxes = [];
    state.car.traverse((object) => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      if (materials.some((surface) => /^light_front/i.test(surface.name))) {
        frontBoxes.push(new THREE.Box3().setFromObject(object));
      }
      if (materials.some((surface) => /^light_rear/i.test(surface.name))) {
        rear.union(new THREE.Box3().setFromObject(object));
      }
      if (materials.some((surface) => /(light_amber|lamp_amber)/i.test(surface.name))) {
        const box = new THREE.Box3().setFromObject(object);
        if (box.min.z < 0) rearIndicatorBoxes.push(box);
      }
    });
    if (!frontBoxes.length || rear.isEmpty()) {
      throw new Error("Het 3D-model mist voor- of achterlichten.");
    }
    const frontmost = Math.max(...frontBoxes.map((box) => box.max.z));
    const front = new THREE.Box3();
    frontBoxes.filter((box) => box.max.z >= frontmost - 0.2).forEach((box) => front.union(box));

    const addPair = (box, color, size, forward, verticalOffset = 0) => {
      const material = new THREE.SpriteMaterial({
        map: glowTexture, color, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      state.materials.push(material);
      return [-1, 1].map((side) => {
        const sprite = new THREE.Sprite(material);
        sprite.position.set(
          side * Math.max(Math.abs(box.min.x), Math.abs(box.max.x)) * 0.85,
          (box.min.y + box.max.y) / 2 + verticalOffset,
          forward ? box.max.z + 0.08 : box.min.z - 0.08
        );
        sprite.scale.set(size, size, 1);
        sprite.visible = false;
        state.car.add(sprite);
        return sprite;
      });
    };
    state.headlightGlows = addPair(front, "#e5f4ff", 0.32, true);
    state.rearLightGlows = addPair(rear, "#ff2020", 0.28, false);
    state.indicatorGlows = addPair(front, "#ff8c00", 0.3, true, -0.08);
    if (rearIndicatorBoxes.length) {
      const rearIndicators = new THREE.Box3();
      rearIndicatorBoxes.forEach((box) => rearIndicators.union(box));
      state.rearIndicatorGlows = addPair(rearIndicators, "#ff8c00", 0.26, false, -0.06);
    } else {
      state.rearIndicatorGlows = addPair(rear, "#ff8c00", 0.26, false, -0.06);
    }
  }

  function create(container, car, index, options = {}) {
    const canvas = document.createElement("canvas");
    canvas.className = "car-canvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `3D-model van ${car.name}`);
    container.append(canvas);
    try {
      initializeRenderer();
    } catch (error) {
      console.error("3D-weergave kon niet worden gestart.", error);
      container.insertAdjacentHTML("beforeend", '<p class="car-error" role="status">3D-weergave is niet beschikbaar in deze browser.</p>');
      canvas.remove();
      return null;
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 60);
    camera.position.set(5.1, 2.7, 5.6);
    camera.lookAt(0, 0.65, 0);
    scene.add(new THREE.HemisphereLight("#f0f7ff", "#8791a3", 1.8));
    const keyLight = new THREE.DirectionalLight("#ffffff", 2.8);
    keyLight.position.set(3, 7, 5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight("#bcd8ff", 1.4);
    fillLight.position.set(-5, 3, -4);
    scene.add(fillLight);
    const state = {
      container, canvas, scene, camera, context: canvas.getContext("2d"),
      car: null, materials: [], rotating: Boolean(options.rotate),
      doorsOpen: false, hoodOpen: false, lightsOn: false, indicatorsOn: false,
      assemble: Boolean(options.assemble && !reducedMotion.matches),
      start: performance.now(), dirty: true, onAction: options.onAction,
      variant: variants[index],
      modelKey: variants[index].model
    };
    views.add(state);
    if (!frame) frame = requestAnimationFrame(renderAll);
    if (options.interactive) installPointerControls(state);
    loadModel(state.modelKey).then((source) => {
      if (!views.has(state)) return;
      const clone = cloneModel(source, car.color);
      state.car = clone.car;
      state.materials = clone.materials;
      state.doorLeft = state.car.getObjectByName("door_L") || state.car.getObjectByName("door_FL");
      state.doorRight = state.car.getObjectByName("door_R") || state.car.getObjectByName("door_FR");
      state.hood = state.car.getObjectByName("bonnet");
      if (!state.doorLeft || !state.doorRight || !state.hood) {
        throw new Error("Het 3D-model mist een deur of motorkap.");
      }
      const amber = state.materials.filter((surface) => /(light_amber|lamp_amber)/i.test(surface.name));
      for (const surface of amber) surface.emissive.set("#ff8700");
      state.scene.add(state.car);
      addCustomDetails(state, state.variant);
      addLampGlows(state);
      state.start = performance.now();
      if (state.assemble) {
        state.assemblyParts = [
          state.doorLeft, state.doorRight, state.hood,
          ...["wheel_FL", "wheel_FR", "wheel_RL", "wheel_RR"].map((name) => state.car.getObjectByName(name))
        ].map((object, partIndex) => {
            if (!object) return null;
            const offset = new THREE.Vector3(partIndex % 2 ? -0.8 : 0.8, 0.7 + partIndex * 0.1, 0);
            const rest = object.position.clone();
            object.position.add(offset);
            return { object, offset, rest };
        }).filter(Boolean);
      }
      state.dirty = true;
      canvas.dataset.loaded = "true";
    }).catch((error) => {
      if (!views.has(state)) return;
      console.error(`3D-model van ${car.name} kon niet worden geladen.`, error);
      container.insertAdjacentHTML("beforeend", '<p class="car-error" role="status">De auto kon niet worden geladen.</p>');
      canvas.remove();
      dispose(state);
    });
    return state;
  }

  function installPointerControls(state) {
    const canvas = state.canvas;
    canvas.classList.add("interactive");
    let pointer = null;
    canvas.addEventListener("pointerdown", (event) => {
      pointer = { x: event.clientX, y: event.clientY, moved: false };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!pointer || !state.car) return;
      const dx = event.clientX - pointer.x;
      if (Math.abs(dx) > 2 || Math.abs(event.clientY - pointer.y) > 2) pointer.moved = true;
      if (pointer.moved) {
        state.car.rotation.y += dx * 0.012;
        state.rotating = false;
        state.dirty = true;
        if (state.onAction) state.onAction("rotate", false);
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    });
    canvas.addEventListener("pointerup", (event) => {
      if (!pointer || !state.car) return;
      if (!pointer.moved) {
        const rect = canvas.getBoundingClientRect();
        const point = new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        const ray = new THREE.Raycaster();
        ray.setFromCamera(point, state.camera);
        const hit = ray.intersectObject(state.car, true)[0];
        let object = hit?.object;
        while (object && object !== state.car) {
          if (object === state.hood || object === state.doorLeft || object === state.doorRight) {
            if (state.onAction) state.onAction(object === state.hood ? "hood" : "door");
            break;
          }
          object = object.parent;
        }
      }
      pointer = null;
    });
    canvas.addEventListener("pointercancel", () => { pointer = null; });
  }

  function setAction(state, action, enabled) {
    if (!state) return;
    if (action === "door") state.doorsOpen = enabled;
    if (action === "hood") state.hoodOpen = enabled;
    if (action === "lights") state.lightsOn = enabled;
    if (action === "indicators") state.indicatorsOn = enabled;
    if (action === "rotate") state.rotating = enabled;
    state.dirty = true;
  }

  function updateCar(state, now) {
    let moving = false;
    const hinges = state.modelKey === "super"
      ? [[state.doorLeft, "x", state.doorsOpen ? 0.85 : 0], [state.doorRight, "x", state.doorsOpen ? 0.85 : 0]]
      : [[state.doorLeft, "y", state.doorsOpen ? -0.9 : 0], [state.doorRight, "y", state.doorsOpen ? 0.9 : 0]];
    hinges.push([state.hood, "x", state.hoodOpen ? -0.7 : 0]);
    for (const [object, axis, target] of hinges) {
      object.rotation[axis] += (target - object.rotation[axis]) * 0.14;
      moving ||= Math.abs(target - object.rotation[axis]) > 0.001;
    }
    for (const surface of state.materials) {
      if (!surface.emissive) continue;
      if (/^(light_front|light_drl|light_rear)/i.test(surface.name)) {
        surface.emissiveIntensity = state.lightsOn ? 3 : 0.08;
      } else if (/(light_amber|lamp_amber)/i.test(surface.name)) {
        surface.emissiveIntensity = state.indicatorsOn && Math.floor(now / 450) % 2 === 0 ? 4 : 0.08;
      }
    }
    const blinkOn = state.indicatorsOn && Math.floor(now / 450) % 2 === 0;
    state.headlightGlows.forEach((light) => { light.visible = state.lightsOn; });
    state.rearLightGlows.forEach((light) => { light.visible = state.lightsOn; });
    state.indicatorGlows.forEach((light) => { light.visible = blinkOn; });
    (state.rearIndicatorGlows || []).forEach((light) => { light.visible = blinkOn; });
    if (state.rotating && !reducedMotion.matches) {
      state.car.rotation.y += 0.008;
      moving = true;
    }
    if (state.assemble) {
      const progress = Math.min(1, (now - state.start) / 1400);
      state.car.scale.setScalar(0.35 + 0.65 * (1 - (1 - progress) ** 3));
      state.car.position.y = (1 - progress) ** 2 * 1.1;
      state.assemblyParts.forEach(({ object, offset, rest }, index) => {
        const partProgress = Math.min(1, Math.max(0, progress * 1.4 - index * 0.055));
        object.position.copy(rest).addScaledVector(offset, (1 - partProgress) ** 3);
      });
      state.assemble = progress < 1;
      moving = true;
    }
    return moving;
  }

  function renderAll(now) {
    frame = null;
    for (const state of views) {
      if (!state.container.isConnected) {
        dispose(state);
        continue;
      }
      const rect = state.container.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > window.innerHeight || !state.car) continue;
      const moving = updateCar(state, now);
      if (!state.dirty && !moving && !state.indicatorsOn) continue;
      renderer.setSize(Math.max(1, Math.round(rect.width)), Math.max(1, Math.round(rect.height)), false);
      state.camera.aspect = rect.width / rect.height;
      state.camera.updateProjectionMatrix();
      renderer.render(state.scene, state.camera);
      if (state.canvas.width !== renderer.domElement.width || state.canvas.height !== renderer.domElement.height) {
        state.canvas.width = renderer.domElement.width;
        state.canvas.height = renderer.domElement.height;
      }
      state.context.clearRect(0, 0, state.canvas.width, state.canvas.height);
      state.context.drawImage(renderer.domElement, 0, 0);
      state.dirty = false;
    }
    if (views.size) frame = requestAnimationFrame(renderAll);
  }

  function dispose(state) {
    if (!views.delete(state)) return;
    state.materials.forEach((surface) => surface.dispose());
    state.canvas.remove();
  }

  window.addEventListener("resize", () => views.forEach((state) => { state.dirty = true; }));
  window.CarViewer = { create, setAction, dispose };
})();
