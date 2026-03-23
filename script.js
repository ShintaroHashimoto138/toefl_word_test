import * as THREE from "https://unpkg.com/three@0.162.0/build/three.module.js";

const game = document.getElementById("game");
const scoreDisplay = document.getElementById("score");
const overlay = document.getElementById("overlay");
const message = document.getElementById("message");
const restartButton = document.getElementById("restartButton");
const statusText = document.getElementById("statusText");
const statusBar = document.querySelector(".status-bar");

const ROAD_WIDTH = 12;
const ROAD_LENGTH = 320;
const PLAYER_Z = 18;
const ROAD_LEFT = -ROAD_WIDTH / 2 + 0.8;
const ROAD_RIGHT = ROAD_WIDTH / 2 - 0.8;
const PLAYER_HALF_WIDTH = 0.78;
const PLAYER_HALF_DEPTH = 1.2;
const OIL_LOCK_SECONDS = 2.4;

const state = {
  running: false,
  animationFrameId: null,
  score: 0,
  scoreFloat: 0,
  speed: 24,
  spawnTimer: 0,
  spawnInterval: 1.15,
  lastTime: 0,
  playerX: 0,
  controlsLockedUntil: 0,
  keys: {
    ArrowLeft: false,
    ArrowRight: false,
  },
  obstacles: [],
  laneMarkers: [],
  roadsidePosts: [],
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x17324b);
scene.fog = new THREE.Fog(0x17324b, 32, 155);

const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 500);
camera.position.set(0, 10.5, 23);
camera.lookAt(0, 1.4, -120);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
game.prepend(renderer.domElement);

const world = new THREE.Group();
scene.add(world);

const ambientLight = new THREE.HemisphereLight(0xb8dcff, 0x23401d, 1.55);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.3);
sunLight.position.set(12, 22, 8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.left = -18;
sunLight.shadow.camera.right = 18;
sunLight.shadow.camera.top = 18;
sunLight.shadow.camera.bottom = -18;
scene.add(sunLight);

const skyGlow = new THREE.Mesh(
  new THREE.SphereGeometry(140, 32, 16),
  new THREE.MeshBasicMaterial({
    color: 0x4c88bd,
    side: THREE.BackSide,
  })
);
skyGlow.position.y = 18;
scene.add(skyGlow);

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH),
  new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.95, metalness: 0.02 })
);
road.rotation.x = -Math.PI / 2;
road.position.z = -ROAD_LENGTH / 2 + 26;
road.receiveShadow = true;
world.add(road);

const shoulderLeft = new THREE.Mesh(
  new THREE.PlaneGeometry(2.6, ROAD_LENGTH),
  new THREE.MeshStandardMaterial({ color: 0x43515f, roughness: 1 })
);
shoulderLeft.rotation.x = -Math.PI / 2;
shoulderLeft.position.set(-ROAD_WIDTH / 2 - 1.3, 0.02, road.position.z);
world.add(shoulderLeft);

const shoulderRight = shoulderLeft.clone();
shoulderRight.position.x = ROAD_WIDTH / 2 + 1.3;
world.add(shoulderRight);

const grassLeft = new THREE.Mesh(
  new THREE.PlaneGeometry(30, ROAD_LENGTH),
  new THREE.MeshStandardMaterial({ color: 0x205f34, roughness: 1 })
);
grassLeft.rotation.x = -Math.PI / 2;
grassLeft.position.set(-ROAD_WIDTH / 2 - 16, 0, road.position.z);
world.add(grassLeft);

const grassRight = grassLeft.clone();
grassRight.position.x = ROAD_WIDTH / 2 + 16;
world.add(grassRight);

function addLaneMarkers() {
  const markerMaterial = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  for (let i = 0; i < 24; i += 1) {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 5), markerMaterial);
    marker.position.set(0, 0.03, PLAYER_Z - i * 13);
    world.add(marker);
    state.laneMarkers.push(marker);
  }
}

function addRoadsidePosts() {
  const postGeometry = new THREE.BoxGeometry(0.22, 1.6, 0.22);
  const postMaterial = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
  for (let i = 0; i < 18; i += 1) {
    const z = PLAYER_Z - i * 16;
    [-ROAD_WIDTH / 2 - 0.8, ROAD_WIDTH / 2 + 0.8].forEach((x) => {
      const post = new THREE.Mesh(postGeometry, postMaterial);
      post.position.set(x, 0.8, z);
      world.add(post);
      state.roadsidePosts.push(post);
    });
  }
}

function addTrees() {
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x5f371f, roughness: 1 });
  const crownMaterial = new THREE.MeshStandardMaterial({ color: 0x1b7c3d, roughness: 1 });

  for (let i = 0; i < 18; i += 1) {
    const z = PLAYER_Z - 10 - i * 16;
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (ROAD_WIDTH / 2 + 5 + (i % 3));

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.7, 8), trunkMaterial);
    trunk.position.set(x, 0.85, z);
    trunk.castShadow = true;
    world.add(trunk);

    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 10), crownMaterial);
    crown.position.set(x, 2.5, z);
    crown.castShadow = true;
    world.add(crown);
  }
}

function createPlayerCar() {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.9, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xe44343, roughness: 0.55, metalness: 0.18 })
  );
  body.position.y = 0.7;
  body.castShadow = true;
  group.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.72, 1.6),
    new THREE.MeshStandardMaterial({ color: 0xbfe5ff, roughness: 0.2, metalness: 0.12 })
  );
  cabin.position.set(0, 1.15, -0.05);
  cabin.castShadow = true;
  group.add(cabin);

  const wheelGeometry = new THREE.CylinderGeometry(0.36, 0.36, 0.34, 18);
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 1 });
  const wheelOffsets = [
    [-0.98, 0.35, -1.1],
    [0.98, 0.35, -1.1],
    [-0.98, 0.35, 1.1],
    [0.98, 0.35, 1.1],
  ];

  wheelOffsets.forEach(([x, y, z]) => {
    const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    wheel.castShadow = true;
    group.add(wheel);
  });

  group.position.set(0, 0, PLAYER_Z);
  world.add(group);
  return group;
}

const playerCar = createPlayerCar();
addLaneMarkers();
addRoadsidePosts();
addTrees();

function setOverlay(title, body, buttonText) {
  overlay.querySelector("h1").textContent = title;
  message.textContent = body;
  restartButton.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function setStatus(text, tone = "ok") {
  statusText.textContent = text;
  statusBar.classList.remove("warning", "danger");
  if (tone === "warning") {
    statusBar.classList.add("warning");
  }
  if (tone === "danger") {
    statusBar.classList.add("danger");
  }
}

function resizeRenderer() {
  const width = game.clientWidth;
  const height = game.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function randomLaneX() {
  const lanes = [-3.2, 0, 3.2];
  return lanes[Math.floor(Math.random() * lanes.length)];
}

function createPole() {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 2.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.82 })
  );
  pole.position.y = 1.1;
  pole.castShadow = true;
  group.add(pole);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0x5b6670, roughness: 1 })
  );
  base.position.y = 0.12;
  base.receiveShadow = true;
  group.add(base);

  group.position.set(randomLaneX(), 0, -120);
  world.add(group);

  return {
    type: "pole",
    mesh: group,
    x: group.position.x,
    z: group.position.z,
    radiusX: 0.34,
    radiusZ: 0.5,
    consumed: false,
  };
}

function createOil() {
  const group = new THREE.Group();
  const puddle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 1.05, 0.08, 20),
    new THREE.MeshStandardMaterial({
      color: 0x4b2e12,
      roughness: 0.28,
      metalness: 0.1,
      emissive: 0x1b1208,
      emissiveIntensity: 0.3,
    })
  );
  puddle.scale.set(1.3, 1, 0.8);
  puddle.position.y = 0.05;
  group.add(puddle);

  group.position.set(randomLaneX(), 0, -120);
  world.add(group);

  return {
    type: "oil",
    mesh: group,
    x: group.position.x,
    z: group.position.z,
    radiusX: 0.95,
    radiusZ: 1.05,
    consumed: false,
  };
}

function createTire() {
  const group = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.28, 16, 24),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.92 })
  );
  tire.rotation.y = Math.PI / 2;
  tire.position.y = 0.8;
  tire.castShadow = true;
  group.add(tire);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.08, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.4, metalness: 0.6 })
  );
  rim.rotation.y = Math.PI / 2;
  rim.position.y = 0.8;
  group.add(rim);

  const startX = THREE.MathUtils.randFloat(ROAD_LEFT + 1.2, ROAD_RIGHT - 1.2);
  const diagonal = (Math.random() > 0.5 ? 1 : -1) * THREE.MathUtils.randFloat(3.4, 5.6);
  world.add(group);

  return {
    type: "tire",
    mesh: group,
    x: startX,
    z: -128,
    radiusX: 0.86,
    radiusZ: 0.86,
    velocityX: diagonal,
    consumed: false,
  };
}

function spawnObstacle() {
  const roll = Math.random();
  let obstacle;
  if (roll < 0.42) {
    obstacle = createPole();
  } else if (roll < 0.72) {
    obstacle = createOil();
  } else {
    obstacle = createTire();
  }

  obstacle.mesh.position.x = obstacle.x;
  obstacle.mesh.position.z = obstacle.z;
  state.obstacles.push(obstacle);
}

function clearObstacles() {
  state.obstacles.forEach((obstacle) => {
    world.remove(obstacle.mesh);
  });
  state.obstacles = [];
}

function collides(obstacle) {
  return (
    Math.abs(state.playerX - obstacle.x) < PLAYER_HALF_WIDTH + obstacle.radiusX &&
    Math.abs(PLAYER_Z - obstacle.z) < PLAYER_HALF_DEPTH + obstacle.radiusZ
  );
}

function gameOver(reason = `最終スコア: ${state.score}`) {
  state.running = false;
  setStatus("CRASH", "danger");
  playerCar.rotation.z = 0;
  setOverlay("GAME OVER", reason, "もう一度遊ぶ");
}

function updateLaneMarkers(delta) {
  for (const marker of state.laneMarkers) {
    marker.position.z += state.speed * delta;
    if (marker.position.z > PLAYER_Z + 8) {
      marker.position.z -= 24 * 13;
    }
  }

  for (const post of state.roadsidePosts) {
    post.position.z += state.speed * delta;
    if (post.position.z > PLAYER_Z + 8) {
      post.position.z -= 18 * 16;
    }
  }
}

function updatePlayer(delta, elapsed) {
  const controlsLocked = elapsed < state.controlsLockedUntil;
  const moveSpeed = controlsLocked ? 0 : 8.4;

  if (state.keys.ArrowLeft) {
    state.playerX -= moveSpeed * delta;
  }
  if (state.keys.ArrowRight) {
    state.playerX += moveSpeed * delta;
  }

  state.playerX = THREE.MathUtils.clamp(state.playerX, ROAD_LEFT, ROAD_RIGHT);
  playerCar.position.x = state.playerX;
  playerCar.position.y = Math.sin(elapsed * 10) * 0.03;

  const targetTilt = controlsLocked ? Math.sin(elapsed * 18) * 0.22 : (state.keys.ArrowLeft ? 0.18 : state.keys.ArrowRight ? -0.18 : 0);
  playerCar.rotation.z += (targetTilt - playerCar.rotation.z) * 0.15;

  if (controlsLocked) {
    setStatus(`OIL ${Math.max(0, state.controlsLockedUntil - elapsed).toFixed(1)}s`, "warning");
  } else {
    setStatus("RUNNING", "ok");
  }
}

function updateObstacles(delta, elapsed) {
  state.obstacles = state.obstacles.filter((obstacle) => {
    if (obstacle.type === "tire") {
      obstacle.z += state.speed * 0.92 * delta;
      obstacle.x += obstacle.velocityX * delta;

      if (obstacle.x < ROAD_LEFT || obstacle.x > ROAD_RIGHT) {
        obstacle.velocityX *= -1;
        obstacle.x = THREE.MathUtils.clamp(obstacle.x, ROAD_LEFT, ROAD_RIGHT);
      }

      obstacle.mesh.rotation.z -= state.speed * delta * 0.8;
      obstacle.mesh.rotation.x = Math.sin(elapsed * 7) * 0.08;
    } else {
      obstacle.z += state.speed * delta;
    }

    obstacle.mesh.position.set(obstacle.x, obstacle.mesh.position.y, obstacle.z);

    if (!obstacle.consumed && collides(obstacle)) {
      if (obstacle.type === "oil") {
        obstacle.consumed = true;
        state.controlsLockedUntil = elapsed + OIL_LOCK_SECONDS;
        obstacle.mesh.visible = false;
        setStatus(`OIL ${OIL_LOCK_SECONDS.toFixed(1)}s`, "warning");
      } else if (obstacle.type === "pole") {
        gameOver(`赤いポールに接触しました。最終スコア: ${state.score}`);
      } else if (obstacle.type === "tire") {
        gameOver(`跳ね返るタイヤに当たりました。最終スコア: ${state.score}`);
      }
    }

    if (!obstacle.consumed && obstacle.z > PLAYER_Z + 4) {
      obstacle.consumed = true;
      state.score += 10;
      state.scoreFloat = state.score;
      scoreDisplay.textContent = String(state.score);
    }

    if (obstacle.z > PLAYER_Z + 12) {
      world.remove(obstacle.mesh);
      return false;
    }

    return true;
  });
}

function loop(time) {
  if (!state.running) {
    state.animationFrameId = null;
    renderer.render(scene, camera);
    return;
  }

  const delta = Math.min((time - state.lastTime) / 1000, 0.033);
  state.lastTime = time;
  const elapsed = time / 1000;

  state.spawnTimer += delta;
  state.speed = Math.min(38, state.speed + delta * 0.32);

  if (state.spawnTimer >= state.spawnInterval) {
    spawnObstacle();
    state.spawnTimer = 0;
    state.spawnInterval = Math.max(0.52, state.spawnInterval - 0.008);
  }

  updateLaneMarkers(delta);
  updatePlayer(delta, elapsed);
  updateObstacles(delta, elapsed);

  state.scoreFloat += delta * 7;
  state.score = Math.floor(state.scoreFloat);
  scoreDisplay.textContent = String(state.score);

  renderer.render(scene, camera);
  if (state.running) {
    state.animationFrameId = requestAnimationFrame(loop);
  } else {
    state.animationFrameId = null;
  }
}

function startGame() {
  if (state.animationFrameId !== null) {
    cancelAnimationFrame(state.animationFrameId);
    state.animationFrameId = null;
  }
  clearObstacles();
  state.running = true;
  state.score = 0;
  state.scoreFloat = 0;
  state.speed = 24;
  state.spawnTimer = 0;
  state.spawnInterval = 1.15;
  state.playerX = 0;
  state.controlsLockedUntil = 0;
  state.lastTime = performance.now();
  scoreDisplay.textContent = "0";
  playerCar.position.x = 0;
  playerCar.rotation.z = 0;
  setStatus("RUNNING", "ok");
  hideOverlay();
  state.animationFrameId = requestAnimationFrame(loop);
}

document.addEventListener("keydown", (event) => {
  if (event.key in state.keys) {
    state.keys[event.key] = true;
    event.preventDefault();
  }

  if ((event.key === " " || event.code === "Space") && !state.running) {
    event.preventDefault();
    startGame();
  }
});

document.addEventListener("keyup", (event) => {
  if (event.key in state.keys) {
    state.keys[event.key] = false;
    event.preventDefault();
  }
});

window.addEventListener("resize", resizeRenderer);
restartButton.addEventListener("click", startGame);

resizeRenderer();
setStatus("READY", "ok");
setOverlay("3D RACE", "赤いポールと跳ね返るタイヤを避けて、オイルに乗ったら少しのあいだ耐えよう", "スタート");
renderer.render(scene, camera);
