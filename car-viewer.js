import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Reflector } from "three/addons/objects/Reflector.js";

(() => {
  const views = new Set();
  const modelPromises = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const variants = [
    { model: "classic", trim: "#d8e0e8", rim: "#d6dbe2", accent: "#e7edf5", detail: "touring" },
    { model: "muscle", trim: "#17191d", rim: "#20242a", accent: "#f1c84b", detail: "striped" },
    { model: "rally", trim: "#5b6a7d", rim: "#e6e8ea", accent: "#63a8ff", detail: "rally" },
    { model: "classic", trim: "#8d6a32", rim: "#c7a45b", accent: "#f1dfb2", detail: "chrome" },
    { model: "super", trim: "#20242a", rim: "#9da7b3", accent: "#ffcf3f", detail: "plain" },
    { model: "rally", trim: "#16181d", rim: "#343942", accent: "#e7edf5", detail: "wide" },
    { model: "super", trim: "#dde3ea", rim: "#d1d7df", accent: "#ef6a79", detail: "plain" },
    { model: "classic", trim: "#25292f", rim: "#17191d", accent: "#7bc6da", detail: "street" },
    { model: "super", trim: "#9b7a3d", rim: "#b99a5f", accent: "#f4e3bd", detail: "plain" },
    { model: "muscle", trim: "#343941", rim: "#aeb6c1", accent: "#d8edf8", detail: "race" },
    { model: "rally", trim: "#454a52", rim: "#d8dde3", accent: "#ff8c57", detail: "wide" },
    { model: "super", trim: "#d9eff8", rim: "#62a8ca", accent: "#f4b84b", detail: "track" },
    { model: "muscle", trim: "#b94d82", rim: "#3a252f", accent: "#e7eff5", detail: "carbon" },
    { model: "sports-coupe", staticPanels: true, noLamps: true, normalize: true, tint: "#ffffff" },
    { model: "electric-gt", staticPanels: true, spoilerDown: true, trim: "#151d25", rim: "#b8c5c6", accent: "#ebbd57", detail: "grand" },
    { model: "sports-coupe", staticPanels: true, noLamps: true, normalize: true, tint: "#80b5f0" },
    { model: "electric-gt", staticPanels: true, trim: "#242733", rim: "#d0a04a", accent: "#e6e9ed", detail: "grand" }
  ];
  let renderer;
  let loader;
  let frame;
  let glowTexture;
  let shadowTexture;

  function initializeRenderer() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

  function cloneModel(source, color, matteAnthracite = false) {
    const car = source.scene.clone(true);
    const materials = new Map();
    car.traverse((object) => {
      if (!object.isMesh) return;
      const copy = (original) => {
        if (!materials.has(original)) {
          let clone = original.clone();
          if (/^paint/i.test(clone.name)) {
            if (!(clone instanceof THREE.MeshPhysicalMaterial)) {
              const physical = new THREE.MeshPhysicalMaterial();
              physical.copy(original);
              clone = physical;
              clone.name = original.name;
            }
            clone.color.set(matteAnthracite ? "#34383d" : color);
            clone.metalness = matteAnthracite ? 0.05 : 0.72;
            clone.roughness = matteAnthracite ? 0.78 : 0.22;
            clone.clearcoat = matteAnthracite ? 0 : 0.85;
            clone.clearcoatRoughness = matteAnthracite ? 1 : 0.12;
            clone.envMapIntensity = matteAnthracite ? 0.35 : 1.8;
          }
          materials.set(original, clone);
        }
        return materials.get(original);
      };
      object.material = Array.isArray(object.material) ? object.material.map(copy) : copy(object.material);
    });
    return { car, materials: [...materials.values()] };
  }

  function applyExistingDetails(state, variant) {
    const get = (name) => state.car.getObjectByName(name);
    const setMaterialColor = (name, color) => {
      for (const surface of state.materials) {
        if (surface.name === name && surface.color) surface.color.set(color);
      }
    };
    setMaterialColor("rim_paint", variant.rim);
    setMaterialColor("rim_machined", variant.trim);
    setMaterialColor("chrome_body", variant.trim);
    setMaterialColor("trim_gloss_body", variant.trim);
    setMaterialColor("trim_gloss", variant.trim);
    setMaterialColor("carbon", variant.trim);
    setMaterialColor("stripe_body", variant.accent);
    setMaterialColor("livery_blue_body", variant.accent);
    setMaterialColor("livery_blue", variant.accent);
    setMaterialColor("underbody", variant.detail === "track" ? "#090a0d" : variant.trim);
    setMaterialColor("exhaust", variant.detail === "carbon" ? "#22252b" : "#bac2cb");
    setMaterialColor("caliper", variant.accent);
    setMaterialColor("brake_disc", variant.trim);
    setMaterialColor("hub", variant.rim);
    setMaterialColor("bolt", variant.accent);
    setMaterialColor("panel_gap_body", "#17191d");
    setMaterialColor("panel_gap", "#17191d");

    const hoodScoop = get("hood_scoop");
    if (hoodScoop) hoodScoop.visible = ["striped", "race"].includes(variant.detail);

    const lightPod = get("light_pod");
    if (lightPod) lightPod.visible = ["rally", "wide"].includes(variant.detail);
    const roofScoop = get("roof_scoop");
    if (roofScoop) roofScoop.visible = variant.detail !== "rally";
    const rollCage = get("roll_cage");
    if (rollCage) rollCage.visible = ["rally", "wide"].includes(variant.detail);
    const mudFlaps = get("mud_flaps");
    if (mudFlaps) mudFlaps.visible = ["rally", "wide"].includes(variant.detail);
    const spoiler = get("spoiler");
    if (spoiler && variant.spoilerDown) spoiler.position.y -= 0.105;

    const wing = get("wing");
    const wingSkin = get("wing_skin");
    if (wing || wingSkin) {
      // The supercar's wing mesh also forms the flush rear body panel.
      const hasWing = variant.model === "super" || ["track", "carbon", "super", "grand"].includes(variant.detail);
      if (wing) wing.visible = hasWing;
      if (wingSkin) wingSkin.visible = hasWing;
      setMaterialColor("carbon", variant.detail === "carbon" ? "#20232a" : variant.trim);
    }

    ["deck_cover", "boot_skin", "glass_deck", "boot"].forEach((name) => {
      const panel = get(name);
      if (panel) {
        panel.visible = true;
      }
    });
    const bumpers = get("bumpers");
    if (bumpers) {
      bumpers.scale.x = ["street", "race", "wide"].includes(variant.detail) ? 1.025 : 1;
      bumpers.scale.z = ["street", "race", "wide"].includes(variant.detail) ? 1.025 : 1;
    }

    for (const name of ["caliper_FL", "caliper_FR", "caliper_RL", "caliper_RR"]) {
      const caliper = get(name);
      if (caliper) caliper.visible = ["track", "carbon", "race", "grand"].includes(variant.detail);
    }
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

  function addShowroom(scene, accent, mode) {
    const resources = [];
    const material = (color, roughness = 0.72, metalness = 0.08, emissive = null) => {
      const surface = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive: emissive || "#000000",
        emissiveIntensity: emissive ? 1.8 : 0
      });
      resources.push(surface);
      return surface;
    };
    const geometry = (value) => {
      resources.push(value);
      return value;
    };
    const dark = mode === "night";
    const wallMaterial = material(dark ? "#172330" : "#27343f", 0.82, 0.12);
    const panelMaterial = material(dark ? "#111b25" : "#1e2b35", 0.62, 0.22);
    const floorMaterial = material(dark ? "#0c131b" : "#17232d", 0.3, 0.42);
    const steelMaterial = material("#596775", 0.34, 0.78);
    const cyanMaterial = material("#8deaff", 0.25, 0.15, "#2cc9ff");
    const accentMaterial = material(accent, 0.35, 0.2, accent);

    scene.background = new THREE.Color(dark ? "#081019" : "#14212b");
    scene.fog = new THREE.Fog(scene.background, 9, 18);

    const floor = new THREE.Mesh(geometry(new THREE.PlaneGeometry(14, 14)), floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.09;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(12, 12, "#2b4655", "#253642");
    grid.position.y = -0.085;
    grid.material.transparent = true;
    grid.material.opacity = 0.42;
    resources.push(grid.geometry, grid.material);
    scene.add(grid);

    const podium = new THREE.Mesh(geometry(new THREE.CylinderGeometry(3.05, 3.18, 0.12, 64)), panelMaterial);
    podium.position.y = -0.09;
    podium.receiveShadow = true;
    scene.add(podium);

    const ring = new THREE.Mesh(geometry(new THREE.TorusGeometry(2.93, 0.024, 12, 96)), cyanMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.018;
    scene.add(ring);

    const innerRing = new THREE.Mesh(geometry(new THREE.TorusGeometry(2.66, 0.012, 8, 96)), accentMaterial);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.016;
    scene.add(innerRing);

    const outerRing = new THREE.Mesh(geometry(new THREE.TorusGeometry(3.02, 0.015, 8, 96)), steelMaterial);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.022;
    scene.add(outerRing);

    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const marker = new THREE.Mesh(geometry(new THREE.BoxGeometry(0.035, 0.012, 0.34)), cyanMaterial);
      marker.position.set(Math.cos(angle) * 2.78, -0.012, Math.sin(angle) * 2.78);
      marker.rotation.y = -angle;
      scene.add(marker);
    }

    const podiumReflection = new THREE.Mesh(
      geometry(new THREE.CircleGeometry(2.5, 64)),
      material("#1c2a35", 0.22, 0.58)
    );
    podiumReflection.rotation.x = -Math.PI / 2;
    podiumReflection.position.y = -0.014;
    podiumReflection.receiveShadow = true;
    scene.add(podiumReflection);

    const reflection = new Reflector(geometry(new THREE.CircleGeometry(2.5, 64)), {
      color: "#b2c2cc",
      textureWidth: 512,
      textureHeight: 512,
      multisample: 0,
      shader: {
        ...Reflector.ReflectorShader,
        fragmentShader: `
          uniform vec3 color;
          uniform sampler2D tDiffuse;
          varying vec4 vUv;
          #include <logdepthbuf_pars_fragment>
          void main() {
            #include <logdepthbuf_fragment>
            vec3 base = texture2DProj(tDiffuse, vUv).rgb;
            vec3 reflected = mix(2.0 * base * color, 1.0 - 2.0 * (1.0 - base) * (1.0 - color), step(0.5, base));
            gl_FragColor = vec4(reflected, 0.38);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      }
    });
    reflection.rotation.x = -Math.PI / 2;
    reflection.position.y = -0.013;
    reflection.material.transparent = true;
    reflection.material.depthWrite = false;
    scene.add(reflection);
    resources.push(reflection);

    const backWall = new THREE.Mesh(geometry(new THREE.BoxGeometry(14, 4.8, 0.24)), wallMaterial);
    backWall.position.set(0, 2.25, -4.8);
    backWall.receiveShadow = true;
    scene.add(backWall);

    for (let index = -3; index <= 3; index += 1) {
      const panel = new THREE.Mesh(
        geometry(new THREE.BoxGeometry(1.64, 1.85, 0.08)),
        panelMaterial
      );
      panel.position.set(index * 1.8, 1.58, -4.63);
      panel.receiveShadow = true;
      scene.add(panel);
      if (index % 2 === 0) {
        const strip = new THREE.Mesh(geometry(new THREE.BoxGeometry(0.035, 1.46, 0.035)), cyanMaterial);
        strip.position.set(index * 1.8 - 0.78, 1.58, -4.54);
        scene.add(strip);
      }
    }

    const doorFrame = new THREE.Mesh(geometry(new THREE.BoxGeometry(5.1, 2.65, 0.12)), steelMaterial);
    doorFrame.position.set(0, 1.38, -4.45);
    scene.add(doorFrame);
    const door = new THREE.Mesh(geometry(new THREE.BoxGeometry(4.65, 2.25, 0.1)), material("#cbd8e0", 0.36, 0.5));
    door.position.set(0, 1.34, -4.36);
    scene.add(door);
    for (let row = -2; row <= 2; row += 1) {
      const seam = new THREE.Mesh(geometry(new THREE.BoxGeometry(4.45, 0.025, 0.025)), steelMaterial);
      seam.position.set(0, 1.34 + row * 0.38, -4.29);
      scene.add(seam);
    }

    for (const side of [-1, 1]) {
      const cabinet = new THREE.Mesh(geometry(new THREE.BoxGeometry(1.18, 1.08, 0.52)), panelMaterial);
      cabinet.position.set(side * 4.15, 0.54, -3.65);
      cabinet.castShadow = true;
      scene.add(cabinet);
      const cabinetLight = new THREE.Mesh(geometry(new THREE.BoxGeometry(0.9, 0.035, 0.04)), cyanMaterial);
      cabinetLight.position.set(side * 4.15, 0.93, -3.36);
      scene.add(cabinetLight);
    }

    for (const x of [-3.2, 0, 3.2]) {
      const light = new THREE.Mesh(geometry(new THREE.BoxGeometry(1.8, 0.035, 0.12)), cyanMaterial);
      light.position.set(x, 3.78, -1.9);
      light.rotation.x = 0.18;
      scene.add(light);
    }

    const cyanFill = new THREE.PointLight("#39cfff", dark ? 7 : 4, 10, 2);
    cyanFill.position.set(-3.5, 2.8, -2.8);
    scene.add(cyanFill);
    const accentFill = new THREE.PointLight(accent, dark ? 5 : 3, 8, 2);
    accentFill.position.set(3.6, 1.8, 2.2);
    scene.add(accentFill);
    return resources;
  }

  function addSoftShadow(scene, resources) {
    if (!shadowTexture) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const context = canvas.getContext("2d");
      const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "rgba(25, 32, 45, 0.38)");
      gradient.addColorStop(0.45, "rgba(25, 32, 45, 0.25)");
      gradient.addColorStop(1, "rgba(25, 32, 45, 0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
      shadowTexture = new THREE.CanvasTexture(canvas);
      shadowTexture.colorSpace = THREE.SRGBColorSpace;
    }
    const geometry = new THREE.PlaneGeometry(3.1, 5.4);
    const material = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false });
    const plane = new THREE.Mesh(geometry, material);
    plane.rotation.x = -Math.PI / 2;
    const shadow = new THREE.Group();
    shadow.position.y = -0.02;
    shadow.add(plane);
    scene.add(shadow);
    resources.push(geometry, material);
    return shadow;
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
    const camera = new THREE.PerspectiveCamera(options.large ? 29 : 33, 1, 0.1, 60);
    camera.position.set(options.large ? 4.7 : 5.1, options.large ? 2.35 : 2.7, options.large ? 5.05 : 5.6);
    camera.lookAt(0, 0.65, 0);
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvironment = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnvironment, 0.04).texture;
    roomEnvironment.dispose();
    pmremGenerator.dispose();
    scene.add(new THREE.HemisphereLight("#f7fbff", "#7d8798", 2.2));
    const keyLight = new THREE.DirectionalLight("#fffdf7", 3.6);
    keyLight.position.set(3, 7, 5);
    keyLight.castShadow = Boolean(options.showroom);
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0002;
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight("#bcd8ff", 1.8);
    fillLight.position.set(-5, 3, -4);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight("#ffffff", 1.2);
    rimLight.position.set(-2, 5, -6);
    scene.add(rimLight);
    const environmentResources = options.showroom
      ? addShowroom(scene, car.color, options.showroomMode)
      : [];
    const softShadow = options.showroom ? null : addSoftShadow(scene, environmentResources);
    const state = {
      container, canvas, scene, camera, context: canvas.getContext("2d"),
      car: null, materials: [], rotating: Boolean(options.rotate),
      doorsOpen: false, hoodOpen: false, lightsOn: false, indicatorsOn: false,
      assemble: Boolean(options.assemble && !reducedMotion.matches),
      start: performance.now(), dirty: true, onAction: options.onAction,
      variant: variants[index],
      modelKey: variants[index].model,
      environmentResources, softShadow
    };
    views.add(state);
    if (!frame) frame = requestAnimationFrame(renderAll);
    if (options.interactive) installPointerControls(state);
    loadModel(state.modelKey).then((source) => {
      if (!views.has(state)) return;
      const clone = cloneModel(source, car.color, index === 9);
      if (state.variant.tint) {
        clone.materials.forEach((surface) => {
          if (surface.color) surface.color.set(state.variant.tint);
        });
      }
      if (state.variant.normalize) {
        const bounds = new THREE.Box3().setFromObject(clone.car);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = 4.65 / Math.max(size.x, size.z);
        clone.car.scale.multiplyScalar(scale);
        clone.car.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
        state.car = new THREE.Group();
        state.car.add(clone.car);
      } else {
        state.car = clone.car;
      }
      state.materials = clone.materials;
      state.doorLeft = state.car.getObjectByName("door_L") || state.car.getObjectByName("door_FL");
      state.doorRight = state.car.getObjectByName("door_R") || state.car.getObjectByName("door_FR");
      state.hood = state.car.getObjectByName("bonnet");
      if (!state.variant.staticPanels && (!state.doorLeft || !state.doorRight || !state.hood)) {
        throw new Error("Het 3D-model mist een deur of motorkap.");
      }
      const amber = state.materials.filter((surface) => /(light_amber|lamp_amber)/i.test(surface.name));
      for (const surface of amber) surface.emissive.set("#ff8700");
      state.scene.add(state.car);
      state.car.position.y = 0.025;
      state.car.traverse((object) => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.receiveShadow = true;
      });
      if (!options.preserveModelDetails && !state.variant.noLamps) applyExistingDetails(state, state.variant);
      if (state.variant.noLamps) {
        state.headlightGlows = [];
        state.rearLightGlows = [];
        state.indicatorGlows = [];
      } else {
        addLampGlows(state);
      }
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
      if (!object) continue;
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
      state.car.position.y = 0.025 + (1 - progress) ** 2 * 1.1;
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
      if (state.softShadow) state.softShadow.rotation.y = state.car.rotation.y;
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
    state.environmentResources?.forEach((resource) => resource.dispose?.());
    state.scene.environment?.dispose();
    state.canvas.remove();
  }

  window.addEventListener("resize", () => views.forEach((state) => { state.dirty = true; }));
  window.CarViewer = { create, setAction, dispose };
})();
