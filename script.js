// ==========================================
// 3D Hardware Simulator & State Machine
// ==========================================

// --- UI Elements ---
const pauseToggle = document.getElementById('pause-toggle');
const stateLog = document.getElementById('state-log');
const clearBtn = document.getElementById('clear-obstacles');
const tftCanvas = document.getElementById('tft-canvas');
const tftCtx = tftCanvas.getContext('2d');

// --- Simulation State ---
let state = {
    angle: 0,
    dir: 1,
    speed: 1.0,   // hardcoded to match physical hardware speed
    maxRange: 70, // hardcoded to match physical sensor max range
    paused: pauseToggle.checked,
    objects: [],
    lastDetectionDistance: 70,
    distMap: new Array(181).fill(70) // stores the map for the 2D TFT radar
};

// Update state from UI
pauseToggle.addEventListener('change', (e) => {
    state.paused = e.target.checked;
    log(state.paused ? 'Sweep paused.' : 'Sweep resumed.');
});

function log(msg) {
    const time = new Date().toLocaleTimeString();
    stateLog.value += `[${time}] ${msg}\n`;
    stateLog.scrollTop = stateLog.scrollHeight;
}

// --- Three.js Setup ---
const container = document.getElementById('three-canvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f111a);

// Camera
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 1, 1000);
camera.position.set(0, 80, 120);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

// Controls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.05; // Don't go below ground

// Lighting
const ambientLight = new THREE.AmbientLight(0x404040, 1.5); // Soft white light
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(50, 100, 50);
dirLight.castShadow = true;
scene.add(dirLight);

// Grid & Plane
const gridHelper = new THREE.GridHelper(200, 20, 0x2e3440, 0x2e3440);
scene.add(gridHelper);

const planeGeo = new THREE.PlaneGeometry(200, 200);
const planeMat = new THREE.MeshStandardMaterial({ 
    color: 0x1a1d27, 
    depthWrite: false, 
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide
});
const plane = new THREE.Mesh(planeGeo, planeMat);
plane.rotation.x = -Math.PI / 2;
plane.receiveShadow = true;
scene.add(plane);

// Range Indicator Ring (70cm radius)
const ringGeo = new THREE.RingGeometry(69.5, 70.5, 64);
const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc, side: THREE.DoubleSide, transparent: true, opacity: 0.3 });
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.1; // slightly above ground
scene.add(ring);

// --- Hardware Models ---
const hardwareGroup = new THREE.Group();
scene.add(hardwareGroup);

// Text Texture Generator for Hardware Labels
function createTextTexture(text, color, fontSize = 40) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0)'; 
    ctx.fillRect(0, 0, 256, 128);
    ctx.font = `bold ${fontSize}px Arial`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 64);
    return new THREE.CanvasTexture(canvas);
}

// Base / Breadboard mock
const baseGeo = new THREE.BoxGeometry(20, 2, 16);
const baseMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0 });
const base = new THREE.Mesh(baseGeo, baseMat);
base.position.set(0, 1, 0);
base.castShadow = true;
hardwareGroup.add(base);

// ESP32 Mock
const espGroup = new THREE.Group();
espGroup.position.set(-4, 2.5, 0); // Moved a bit left
hardwareGroup.add(espGroup);

// Black PCB
const mcuGeo = new THREE.BoxGeometry(6, 0.5, 10);
const mcuMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
const mcu = new THREE.Mesh(mcuGeo, mcuMat);
mcu.castShadow = true;
espGroup.add(mcu);

// Silver metal shield for WiFi/Bluetooth
const shieldGeo = new THREE.BoxGeometry(3.5, 0.6, 4.5);
const shieldMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.8, roughness: 0.3 });
const shield = new THREE.Mesh(shieldGeo, shieldMat);
shield.position.set(0, 0.55, -2); // top half
shield.castShadow = true;
espGroup.add(shield);

// "ESP32" Gold Text on shield
const espTextMat = new THREE.MeshBasicMaterial({ map: createTextTexture('ESP32', '#FFD700', 60), transparent: true });
const espTextPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.75), espTextMat);
espTextPlane.rotation.x = -Math.PI / 2;
espTextPlane.rotation.z = Math.PI / 2;
espTextPlane.position.set(0, 0.86, -2);
espGroup.add(espTextPlane);

// Small black IC
const icGeo = new THREE.BoxGeometry(1.5, 0.4, 1.5);
const icMat = new THREE.MeshStandardMaterial({ color: 0x050505 });
const ic = new THREE.Mesh(icGeo, icMat);
ic.position.set(0, 0.45, 2);
ic.castShadow = true;
espGroup.add(ic);

const metalMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8, roughness: 0.2 });
// ESP32 Pins
for(let i=-4; i<=4; i+=1) {
    const pinL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), metalMat);
    pinL.position.set(-2.75, -0.5, i);
    espGroup.add(pinL);
    const pinR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), metalMat);
    pinR.position.set(2.75, -0.5, i);
    espGroup.add(pinR);
}

// (TFT Display Mock removed per user request to remove vertical rectangle)

// LED Mock
const ledGroup = new THREE.Group();
ledGroup.position.set(-5, 4, 5);
hardwareGroup.add(ledGroup);

const bulbGeo = new THREE.SphereGeometry(1, 16, 16);
const bulbMat = new THREE.MeshPhysicalMaterial({ color: 0xff0000, transmission: 0.9, opacity: 1, transparent: true, roughness: 0.1 });
const bulb = new THREE.Mesh(bulbGeo, bulbMat);
ledGroup.add(bulb);

const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2), metalMat);
leg1.position.set(-0.4, -1, 0);
ledGroup.add(leg1);
const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2), metalMat);
leg2.position.set(0.4, -1, 0);
ledGroup.add(leg2);

// Buzzer Mock
const buzzerGroup = new THREE.Group();
buzzerGroup.position.set(8, 2.5, 0); // Placed on the right side of the servo
hardwareGroup.add(buzzerGroup);

const buzzerGeo = new THREE.CylinderGeometry(1.5, 1.5, 2, 32);
const buzzerMat = new THREE.MeshStandardMaterial({ 
    color: 0x1a1a1a, 
    roughness: 0.8,
    emissive: 0xff0000,
    emissiveIntensity: 0
});
const buzzerBody = new THREE.Mesh(buzzerGeo, buzzerMat);
buzzerBody.position.set(0, 1, 0);
buzzerBody.castShadow = true;
buzzerGroup.add(buzzerBody);

const buzzerHole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
buzzerHole.position.set(0, 2.01, 0);
buzzerGroup.add(buzzerHole);

// "BUZZER" White Text
const buzzerTextMat = new THREE.MeshBasicMaterial({ map: createTextTexture('BUZZER', '#FFFFFF', 40), transparent: true });
const buzzerTextPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), buzzerTextMat);
buzzerTextPlane.rotation.x = -Math.PI / 2; 
buzzerTextPlane.rotation.z = Math.PI / 2; 
buzzerTextPlane.position.set(0, 2.02, 0); 
buzzerGroup.add(buzzerTextPlane);

// Buzzer pins
const bPin1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2), metalMat);
bPin1.position.set(-0.5, 0, 0);
buzzerGroup.add(bPin1);
const bPin2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2), metalMat);
bPin2.position.set(0.5, 0, 0);
buzzerGroup.add(bPin2);

// Servo Base (SG90)
const servoGroup = new THREE.Group();
servoGroup.position.set(5, 4.5, 0);
hardwareGroup.add(servoGroup);

const servoGeo = new THREE.BoxGeometry(4, 5, 4);
const servoMat = new THREE.MeshPhysicalMaterial({ color: 0x0055ff, transmission: 0.5, opacity: 0.8, transparent: true, roughness: 0.2 });
const servoBaseMesh = new THREE.Mesh(servoGeo, servoMat);
servoBaseMesh.castShadow = true;
servoGroup.add(servoBaseMesh);

// "SERVO" White Text
const servoTextMat = new THREE.MeshBasicMaterial({ map: createTextTexture('SERVO', '#FFFFFF', 50), transparent: true });
const servoTextPlane = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), servoTextMat);
servoTextPlane.rotation.y = Math.PI / 2; 
servoTextPlane.position.set(2.01, 0, 0); // Paste onto the side of the servo
servoGroup.add(servoTextPlane);

// Servo side tabs
const servoTabGeo = new THREE.BoxGeometry(6, 0.5, 4);
const servoTab = new THREE.Mesh(servoTabGeo, servoMat);
servoTab.position.set(0, 1.5, 0);
servoGroup.add(servoTab);

// Rotating Sensor Head (HC-SR04 + Servo Horn)
const sensorGroup = new THREE.Group();
sensorGroup.position.set(5, 7, 0);
hardwareGroup.add(sensorGroup);

// Servo Horn (White plastic)
const hornGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.5, 16);
const hornMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const horn = new THREE.Mesh(hornGeo, hornMat);
horn.position.set(0, -0.2, 0);
sensorGroup.add(horn);
const hornArm = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 4), hornMat);
hornArm.position.set(0, -0.2, 0);
sensorGroup.add(hornArm);

// HC-SR04 body (Blue PCB)
const sBodyGeo = new THREE.BoxGeometry(8, 4, 0.5);
const sBodyMat = new THREE.MeshStandardMaterial({ color: 0x0044cc });
const sensorBody = new THREE.Mesh(sBodyGeo, sBodyMat);
sensorBody.position.set(0, 2, 0.5);
sensorGroup.add(sensorBody);

// Crystal oscillator
const crystal = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 0.5), metalMat);
crystal.position.set(0, 1, 0.8);
sensorGroup.add(crystal);

// HC-SR04 Pins
for(let i=-1; i<=2; i++) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1), metalMat);
    pin.position.set(i*0.5 - 0.25, 0, 0.5);
    sensorGroup.add(pin);
}

// Sensor Eyes (Transducers)
const eyeGeo = new THREE.CylinderGeometry(1.5, 1.5, 1.5, 32);
const eyeShellMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8, roughness: 0.3 });
const eyeInnerMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

const eye1Group = new THREE.Group();
eye1Group.position.set(-2, 2, 1);
const eye1Shell = new THREE.Mesh(eyeGeo, eyeShellMat);
eye1Shell.rotation.x = Math.PI / 2;
eye1Group.add(eye1Shell);
const eye1Inner = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.6, 32), eyeInnerMat);
eye1Inner.rotation.x = Math.PI / 2;
eye1Group.add(eye1Inner);
sensorGroup.add(eye1Group);

const eye2Group = new THREE.Group();
eye2Group.position.set(2, 2, 1);
const eye2Shell = new THREE.Mesh(eyeGeo, eyeShellMat);
eye2Shell.rotation.x = Math.PI / 2;
eye2Group.add(eye2Shell);
const eye2Inner = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.6, 32), eyeInnerMat);
eye2Inner.rotation.x = Math.PI / 2;
eye2Group.add(eye2Inner);
sensorGroup.add(eye2Group);

// Beam visualizer (Line)
const beamMat = new THREE.LineBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.7 });
const beamGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, state.maxRange)
]);
const beamLine = new THREE.Line(beamGeo, beamMat);
// Rotate beam so Z goes forward relative to sensor
beamLine.rotation.y = 0; 
sensorGroup.add(beamLine);


// --- Transform Controls for Resizing ---
const transformControl = new THREE.TransformControls(camera, renderer.domElement);
transformControl.setMode("scale");
scene.add(transformControl);

transformControl.addEventListener('dragging-changed', function (event) {
    controls.enabled = !event.value;
});

// --- Interactive Obstacles ---
const obstacles = [];
const visibleObstacles = [];
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

let isDragging = false;
container.addEventListener('pointerdown', () => { isDragging = false; });
container.addEventListener('pointermove', () => { isDragging = true; });

container.addEventListener('pointerup', (event) => {
    // Only place on a clean left click (not dragging to rotate)
    if (isDragging) return;
    if (event.button !== 0) return;
    
    // Calculate mouse position in normalized device coordinates
    const rect = container.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    // Check if we clicked an existing obstacle to resize it
    const obsIntersects = raycaster.intersectObjects(visibleObstacles);
    if (obsIntersects.length > 0) {
        transformControl.attach(obsIntersects[0].object);
        log(`Obstacle selected for resizing.`);
        return; // Don't place a new one
    } else {
        // Deselect if we clicked elsewhere
        transformControl.detach();
    }

    // Check intersection with ground plane
    const intersects = raycaster.intersectObject(plane);
    if (intersects.length > 0) {
        const point = intersects[0].point;
        
        // Don't place too close to sensor
        const distToSensor = new THREE.Vector2(point.x - 5, point.z).length();
        if(distToSensor < 10) return;

        createObstacle(point.x, point.z);
        log(`Obstacle placed at X:${point.x.toFixed(1)}, Z:${point.z.toFixed(1)}`);
    }
});

function createObstacle(x, z) {
    const s = 4 + Math.random() * 4;
    const geo = new THREE.BoxGeometry(s, 15, s);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff5555 });
    const obs = new THREE.Mesh(geo, mat);
    obs.position.set(x, 7.5, z); // Height 15, y=7.5 means spans from y=0 to y=15
    obs.castShadow = true;
    obs.receiveShadow = true;
    
    // Create an invisible sphere around it for easier raycasting hit detection
    const hitBox = new THREE.Mesh(
        new THREE.SphereGeometry(s*0.8, 8, 8),
        new THREE.MeshBasicMaterial({visible: false})
    );
    hitBox.position.set(0, 0, 0);
    obs.add(hitBox);
    
    scene.add(obs);
    visibleObstacles.push(obs); // for clicking to resize
    obstacles.push(hitBox); // raycast against the invisible sphere
    
    // Also push the actual mesh just in case
    obstacles.push(obs);
}

clearBtn.addEventListener('click', () => {
    transformControl.detach();
    visibleObstacles.forEach(obs => scene.remove(obs));
    visibleObstacles.length = 0;
    obstacles.length = 0;
    log('All obstacles cleared.');
    // clear TFT
    tftCtx.fillStyle = '#0017'; // C_BG
    tftCtx.fillRect(0, 0, 320, 240);
    drawTFTBackground();
});

window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
});

// --- Radar Engine & TFT Simulation ---

const C_BG = '#000A'; // using simple hex for canvas
const C_GRID = '#07FF';
const C_GRID_DIM = '#03EF';
const C_SWEEP = '#07E0';
const C_TARGET = '#FFFF';

// Init TFT
tftCtx.fillStyle = '#000A'; // Navy background
tftCtx.fillRect(0, 0, 320, 240);
drawTFTBackground();

function drawTFTBackground() {
    tftCtx.strokeStyle = C_GRID_DIM;
    tftCtx.lineWidth = 1;
    
    // Draw Arcs
    const ox = 160;
    const oy = 218;
    const scale = 150 / 70; // 150px = 70cm
    
    tftCtx.font = "10px monospace";
    
    const rings = [15, 30, 45, 60, 70];
    rings.forEach((r, i) => {
        tftCtx.beginPath();
        tftCtx.arc(ox, oy, r * scale, Math.PI, 0);
        tftCtx.strokeStyle = (i === 4 || i === 0) ? '#0ff' : '#044';
        tftCtx.stroke();
        
        // Draw distance text (as per RadarGFX.h)
        const rad12 = 12 * Math.PI / 180;
        const lx = ox + (r * scale) * Math.cos(Math.PI - rad12);
        const ly = oy - (r * scale) * Math.sin(Math.PI - rad12);
        
        tftCtx.fillStyle = C_GRID_DIM;
        tftCtx.fillText(r.toString(), lx + 2, ly - 3);
    });

    // Draw lines and angle text
    for(let i = 0; i <= 180; i+= 30) {
        const rad = i * Math.PI / 180;
        const ex = ox + 150 * Math.cos(Math.PI - rad);
        const ey = oy - 150 * Math.sin(Math.PI - rad);
        
        tftCtx.beginPath();
        tftCtx.moveTo(ox, oy);
        tftCtx.lineTo(ex, ey);
        tftCtx.strokeStyle = '#044';
        tftCtx.stroke();
        
        // Draw angle text
        const labelX = ox + 160 * Math.cos(Math.PI - rad);
        const labelY = oy - 155 * Math.sin(Math.PI - rad);
        tftCtx.fillStyle = C_GRID;
        tftCtx.fillText(i + "°", labelX - 6, labelY + 3);
    }

    // --- Draw Top Bar ---
    tftCtx.fillStyle = C_BG;
    tftCtx.fillRect(0, 0, 320, 20);
    tftCtx.strokeStyle = C_GRID_DIM;
    tftCtx.beginPath(); tftCtx.moveTo(0, 20); tftCtx.lineTo(320, 20); tftCtx.stroke();
    
    tftCtx.fillStyle = C_SWEEP;
    tftCtx.font = "16px monospace";
    tftCtx.fillText("RADAR", 5, 15);
    
    tftCtx.fillStyle = C_GRID_DIM;
    tftCtx.font = "10px monospace";
    tftCtx.fillText("MAX:", 240, 13);
    tftCtx.fillStyle = C_GRID;
    tftCtx.fillText("70cm", 265, 13);

    // --- Draw Bottom Status Bar ---
    tftCtx.fillStyle = '#012'; // C_STATUS_BG approximation
    tftCtx.fillRect(0, 226, 320, 14);
    tftCtx.strokeStyle = C_GRID_DIM;
    tftCtx.beginPath(); tftCtx.moveTo(0, 226); tftCtx.lineTo(320, 226); tftCtx.stroke();
    
    if (state.paused) {
        tftCtx.fillStyle = '#f55'; // C_BAR_CRIT
        tftCtx.fillText("PAUSED", 270, 236);
        // Play icon
        tftCtx.fillStyle = '#fa0';
        tftCtx.beginPath(); tftCtx.moveTo(300, 5); tftCtx.lineTo(300, 15); tftCtx.lineTo(310, 10); tftCtx.fill();
    } else {
        tftCtx.fillStyle = '#0a0'; // C_SWEEP_T3
        tftCtx.fillText("SCAN", 270, 236);
        // Pause icon
        tftCtx.fillStyle = '#0f0';
        tftCtx.fillRect(300, 5, 3, 10);
        tftCtx.fillRect(306, 5, 3, 10);
    }
}

// Draw a radar dot on TFT
function drawTFTDot(angle, distance, isTarget = false) {
    if (distance >= state.maxRange) return;
    
    const ox = 160;
    const oy = 218;
    const scale = 150 / 70;
    
    // Convert 3D angle (which goes from 0 to 180 in front) to TFT angle
    const rad = angle * Math.PI / 180;
    const px = ox + (distance * scale) * Math.cos(Math.PI - rad);
    const py = oy - (distance * scale) * Math.sin(Math.PI - rad);
    
    tftCtx.fillStyle = isTarget ? '#fff' : '#0f0';
    tftCtx.beginPath();
    tftCtx.arc(px, py, isTarget ? 3 : 1, 0, Math.PI * 2);
    tftCtx.fill();
}

// Draw a sweeping line
function drawTFTSweepLine(angle) {
    const ox = 160;
    const oy = 218;
    const scale = 150 / 70;
    const rad = angle * Math.PI / 180;
    const ex = ox + 150 * Math.cos(Math.PI - rad);
    const ey = oy - 150 * Math.sin(Math.PI - rad);
    
    tftCtx.beginPath();
    tftCtx.moveTo(ox, oy);
    tftCtx.lineTo(ex, ey);
    tftCtx.strokeStyle = C_SWEEP;
    tftCtx.lineWidth = 2;
    tftCtx.stroke();
}

// Render full TFT frame
function renderTFT() {
    tftCtx.fillStyle = '#000A'; // Navy background
    tftCtx.fillRect(0, 0, 320, 240);
    drawTFTBackground();
    
    // Draw sweeping line
    drawTFTSweepLine(state.angle);

    // Draw all points from memory
    for (let i = 0; i <= 180; i++) {
        const d = state.distMap[i];
        if (d < state.maxRange) {
            drawTFTDot(i, d, true);
        }
    }
}


// --- Audio Buzzer System ---
let audioCtx = null;
let oscillator = null;
let gainNode = null;

// Audio must be initialized upon user interaction
document.addEventListener('pointerdown', () => {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        oscillator = audioCtx.createOscillator();
        gainNode = audioCtx.createGain();
        
        oscillator.type = 'sawtooth'; // sounds like a harsh buzzer
        oscillator.frequency.value = 800; // 800 Hz
        
        // Start muted
        gainNode.gain.value = 0;
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.start();
        log("Audio buzzer initialized.");
    } else if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}, { once: true });


// --- Animation Loop ---
// A raycaster for the sensor
const sensorRay = new THREE.Raycaster();

function animate() {
    requestAnimationFrame(animate);

    controls.update();

    if (!state.paused) {
        // Update angle
        state.angle += state.speed * state.dir;
        
        if (state.angle >= 180) {
            state.angle = 180;
            state.dir = -1;
        } else if (state.angle <= 0) {
            state.angle = 0;
            state.dir = 1;
        }

        // Convert angle for 3D rotation (0 is right, 180 is left, so map to -90 to 90 degrees around Y)
        const rad = (state.angle - 90) * (Math.PI / 180);
        sensorGroup.rotation.y = -rad; // negative because Three.js Y rotation goes CCW

        // Perform Raycast to simulate HC-SR04
        // Get precise world rotation and position
        const worldQuat = new THREE.Quaternion();
        sensorGroup.getWorldQuaternion(worldQuat);
        const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(worldQuat).normalize();
        
        const origin = new THREE.Vector3();
        sensorGroup.getWorldPosition(origin);

        sensorRay.set(origin, direction);
        
        // Check intersections with obstacles
        const intersects = sensorRay.intersectObjects(obstacles);
        
        let detectedDistance = state.maxRange;
        if (intersects.length > 0) {
            const hit = intersects[0];
            if (hit.distance < state.maxRange) {
                detectedDistance = hit.distance;
            }
        }
        
        state.lastDetectionDistance = detectedDistance;

        // Update beam visualizer length
        const points = [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, detectedDistance)
        ];
        beamGeo.setFromPoints(points);
        beamMat.color.setHex(detectedDistance < state.maxRange ? 0xff5555 : 0x00ffcc);

        // Update the state array for the current integer angle
        const roundedAngle = Math.round(state.angle);
        if (roundedAngle >= 0 && roundedAngle <= 180) {
            state.distMap[roundedAngle] = detectedDistance;
        }

        // Draw to TFT simulator using the exact state machine data
        renderTFT();

        // Update Buzzer Audio Frequency
        if (gainNode && oscillator) {
            // Find closest distance in the map to mimic an alert system
            let closest = state.maxRange;
            for (let i = 0; i <= 180; i++) {
                if (state.distMap[i] < closest) closest = state.distMap[i];
            }
            
            if (closest >= state.maxRange) {
                // Mute if no object
                gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
                buzzerMat.emissiveIntensity = 0;
            } else {
                // Unmute and set constant moderate volume
                gainNode.gain.setTargetAtTime(0.3, audioCtx.currentTime, 0.05);
                
                // Modulate frequency (pitch) based on distance
                // E.g., at 70cm -> 500Hz, at 0cm -> 3000Hz
                const ratio = 1.0 - (closest / state.maxRange);
                const freq = 500 + (ratio * 2500);
                oscillator.frequency.setTargetAtTime(freq, audioCtx.currentTime, 0.05);
                
                // Make the buzzer glow based on proximity
                buzzerMat.emissiveIntensity = Math.pow(ratio, 2) * 5; 
            }
        }
    } else {
        // If paused, mute buzzer and turn off glow
        if (gainNode) gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
        buzzerMat.emissiveIntensity = 0;
    }

    renderer.render(scene, camera);
}

log("System initialized. 3D Simulator ready.");
animate();
