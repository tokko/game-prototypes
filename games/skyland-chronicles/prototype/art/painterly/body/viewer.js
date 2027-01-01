import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const byId = id => document.getElementById(id);
const canvas = byId('view');
const status = byId('status');
const buttons = [...document.querySelectorAll('[data-clip]')];
const pause = byId('pause');
const progress = byId('progress');
const angle = byId('angle');
const distance = byId('distance');
const light = byId('light');
const query = new URLSearchParams(location.search);
const component = query.get('component');
const titles = new Map([['hair','Hair'],['clothes','Traveling clothes'],['makeup','Face and makeup'],['full','Traveling outfit']]);
const candidateFolder = query.has('soft') || component === 'profile' ? 'soft-fit' : query.has('style') ? 'style-pass' : 'component-pass';
titles.set('profile','Face profile');

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x424e60);
  scene.fog = new THREE.Fog(0x424e60, 6, 24);
  const camera = new THREE.PerspectiveCamera(55, 1, .115, 40);
  const fill = new THREE.HemisphereLight(0xe5edfd, 0x7d6574, 1.7);
  const key = new THREE.DirectionalLight(0xffe6ce, 2.4);
  key.position.set(-2.2, 4.5, -3.3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .2, far: 10 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .018;
  key.shadow.bias = -.00012;
  const rim = new THREE.DirectionalLight(0xb7cdff, 1.1);
  rim.position.set(1.7, 2.6, 2.2);
  scene.add(fill, key, rim);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: 0x606574, roughness: .92 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(12, 48, 0x9ca6b7, 0x7e8899);
  grid.position.y = .002;
  grid.material.transparent = true;
  grid.material.opacity = .25;
  scene.add(grid);

  if (titles.has(component)) {
    byId('title').textContent = `Kyra Zorantis · ${titles.get(component)}`;
    byId('base-evidence').hidden = true;
  }
  const assetPath = titles.has(component) ? `../kyra/${candidateFolder}/kyra-${component}.glb` : './kyra-base.glb';
  const asset = await new GLTFLoader().loadAsync(assetPath);
  const clips = new Map(asset.animations.map(clip => [clip.name, clip]));
  if (buttons.some(button => !clips.has(button.dataset.clip))) {
    throw new Error('The review asset needs Idle, Walk, and Raise animations.');
  }
  let hasSkin = false;
  asset.scene.traverse(node => {
    if (!node.isSkinnedMesh) return;
    hasSkin = true;
    node.castShadow = true;
    node.receiveShadow = true;
    node.frustumCulled = false;
  });
  if (!hasSkin) throw new Error('The review asset has no skinned mesh.');
  scene.add(asset.scene);
  const mixer = new THREE.AnimationMixer(asset.scene);
  let current;
  let playing = true;
  let yaw = Number(angle.value);
  let tilt = .10;
  let pointer = null;
  let groundTravel = 0;

  function setPlaying(value) {
    playing = value;
    pause.textContent = playing ? 'Pause' : 'Play';
  }

  function show(button) {
    mixer.stopAllAction();
    current = mixer.clipAction(clips.get(button.dataset.clip)).reset();
    current.setLoop(button.dataset.clip === 'Raise' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    current.clampWhenFinished = button.dataset.clip === 'Raise';
    current.play();
    progress.value = 0;
    groundTravel = 0;
    setPlaying(true);
    for (const other of buttons) other.setAttribute('aria-pressed', other === button);
  }

  for (const button of buttons) button.addEventListener('click', () => show(button));
  pause.addEventListener('click', () => {
    if (!playing && current.clampWhenFinished && Number(progress.value) === 1) {
      current.reset().play();
      progress.value = 0;
    }
    setPlaying(!playing);
  });
  progress.addEventListener('input', () => {
    setPlaying(false);
    current.paused = false;
    current.time = Number(progress.value) * current.getClip().duration;
    mixer.update(0);
    groundTravel = Number(progress.value) * 1.094;
  });
  angle.addEventListener('change', () => {
    yaw = Number(angle.value);
    tilt = Math.abs(yaw - Math.PI / 2) < .01 ? 0 : .10;
  });
  light.addEventListener('change', () => {
    const cave = light.value === 'cave';
    scene.background.set(cave ? 0x211c36 : 0x424e60);
    scene.fog.color.copy(scene.background);
    key.color.set(cave ? 0xffc699 : 0xffe6ce);
    key.intensity = cave ? 1.75 : 2.4;
    fill.color.set(cave ? 0x9faffe : 0xe5edfd);
    fill.intensity = cave ? .8 : 1.7;
  });
  canvas.addEventListener('pointerdown', event => {
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    yaw += (pointer.x - event.clientX) * .008;
    tilt = THREE.MathUtils.clamp(tilt + (event.clientY - pointer.y) * .006, -.26, .68);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  mixer.addEventListener('finished', () => {
    progress.value = 1;
    setPlaying(false);
  });
  for (const control of [...buttons, pause, progress, angle, distance, light]) control.disabled = false;
  const requested = query.get('pose');
  show(buttons.find(button => button.dataset.clip.toLowerCase() === requested) || buttons[0]);
  for (const control of [angle, distance, light]) {
    const value = query.get(control.id);
    if ([...control.options].some(option => option.value === value)) {
      control.value = value;
      control.dispatchEvent(new Event('change'));
    }
  }
  if (query.has('frame')) {
    const frame = Number(query.get('frame'));
    if (Number.isFinite(frame)) {
      progress.value = THREE.MathUtils.clamp(frame, 0, 1);
      progress.dispatchEvent(new Event('input'));
    }
  }
  status.hidden = true;

  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.max(0, Math.min(.075, (now - last) / 1000));
    last = now;
    const clip = current.getClip();
    if (playing) {
      mixer.update(dt);
      if (clip.name === 'Walk') groundTravel += 1.094 * dt / clip.duration;
      progress.value = current.time / current.getClip().duration;
    }
    const radius = Number(distance.value);
    grid.position.z = clip.name === 'Walk' ? groundTravel % .25 : 0;
    const framing = distance.selectedOptions[0].dataset.focus;
    const focus = framing === undefined ? clip.name === 'Raise' ? 1.03 : .89 : Number(framing);
    const orbit = radius * Math.cos(tilt);
    camera.position.set(Math.sin(yaw) * orbit, focus + radius * Math.sin(tilt), -Math.cos(yaw) * orbit);
    camera.lookAt(0, focus, 0);
    renderer.render(scene, camera);
  });
}

start().catch(error => {
  status.textContent = error.message;
  console.error(error);
});
