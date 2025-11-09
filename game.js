// ゲーム変数
let scene, camera, renderer;
let projectile, ground, target;
let isDragging = false;
let dragStart = { x: 0, y: 0 };
let velocity = { x: 0, y: 0, z: 0 };
let isFlying = false;
let score = 0;
let throws = 0;
const gravity = -9.8;
const maxPower = 50;

// 初期化
function init() {
    // シーン作成
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    scene.fog = new THREE.Fog(0x87CEEB, 1, 200);

    // カメラ設定
    camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.set(0, 5, 15);
    camera.lookAt(0, 2, 0);

    // レンダラー設定
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('game-container').appendChild(renderer.domElement);

    // ライト
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.camera.left = -50;
    directionalLight.shadow.camera.right = 50;
    directionalLight.shadow.camera.top = 50;
    directionalLight.shadow.camera.bottom = -50;
    scene.add(directionalLight);

    // 地面
    const groundGeometry = new THREE.PlaneGeometry(100, 100);
    const groundMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x3a8c3a,
        roughness: 0.8
    });
    ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // グリッド
    const gridHelper = new THREE.GridHelper(100, 50, 0x000000, 0x555555);
    scene.add(gridHelper);

    // 投擲物（ボール）
    const projectileGeometry = new THREE.SphereGeometry(0.5, 32, 32);
    const projectileMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xff0000,
        metalness: 0.3,
        roughness: 0.4
    });
    projectile = new THREE.Mesh(projectileGeometry, projectileMaterial);
    projectile.position.set(0, 1, 0);
    projectile.castShadow = true;
    scene.add(projectile);

    // ターゲット
    createTargets();

    // イベントリスナー
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onWindowResize);

    // アニメーション開始
    animate();
}

// ターゲット作成
function createTargets() {
    const targetPositions = [
        { x: -10, z: -20 },
        { x: 0, z: -25 },
        { x: 10, z: -20 },
        { x: -5, z: -30 },
        { x: 5, z: -30 }
    ];

    targetPositions.forEach((pos, index) => {
        const targetGeometry = new THREE.CylinderGeometry(1, 1, 3, 32);
        const targetMaterial = new THREE.MeshStandardMaterial({ 
            color: 0xffff00,
            metalness: 0.2,
            roughness: 0.6
        });
        const target = new THREE.Mesh(targetGeometry, targetMaterial);
        target.position.set(pos.x, 1.5, pos.z);
        target.castShadow = true;
        target.receiveShadow = true;
        target.userData.isTarget = true;
        target.userData.points = (index + 1) * 10;
        scene.add(target);
    });
}

// マウスイベント
function onMouseDown(event) {
    if (isFlying) return;
    isDragging = true;
    dragStart.x = event.clientX;
    dragStart.y = event.clientY;
}

function onMouseMove(event) {
    if (!isDragging || isFlying) return;
    
    const deltaX = event.clientX - dragStart.x;
    const deltaY = event.clientY - dragStart.y;
    
    const power = Math.min(Math.sqrt(deltaX * deltaX + deltaY * deltaY) / 5, 100);
    updatePowerMeter(power);
}

function onMouseUp(event) {
    if (!isDragging || isFlying) return;
    isDragging = false;
    
    const deltaX = event.clientX - dragStart.x;
    const deltaY = event.clientY - dragStart.y;
    
    // 力と方向を計算
    const power = Math.min(Math.sqrt(deltaX * deltaX + deltaY * deltaY) / 5, maxPower);
    const angle = Math.atan2(-deltaY, -deltaX);
    
    velocity.x = Math.cos(angle) * power * 0.3;
    velocity.y = Math.abs(Math.sin(angle)) * power * 0.3;
    velocity.z = -power * 0.5;
    
    isFlying = true;
    throws++;
    updateUI();
    updatePowerMeter(0);
}

function onKeyDown(event) {
    if (event.code === 'Space') {
        resetProjectile();
    }
}

// ウィンドウリサイズ
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// 物理演算更新
function updatePhysics(deltaTime) {
    if (!isFlying) return;
    
    // 重力適用
    velocity.y += gravity * deltaTime;
    
    // 位置更新
    projectile.position.x += velocity.x * deltaTime;
    projectile.position.y += velocity.y * deltaTime;
    projectile.position.z += velocity.z * deltaTime;
    
    // 地面との衝突
    if (projectile.position.y <= 0.5) {
        projectile.position.y = 0.5;
        velocity.y *= -0.5; // バウンド
        velocity.x *= 0.7;
        velocity.z *= 0.7;
        
        // 速度が小さくなったら停止
        if (Math.abs(velocity.y) < 0.5 && Math.abs(velocity.x) < 0.5 && Math.abs(velocity.z) < 0.5) {
            isFlying = false;
            velocity = { x: 0, y: 0, z: 0 };
        }
    }
    
    // ターゲットとの衝突チェック
    checkCollisions();
    
    // 範囲外チェック
    if (Math.abs(projectile.position.x) > 50 || 
        Math.abs(projectile.position.z) > 50 || 
        projectile.position.y < -10) {
        resetProjectile();
    }
}

// 衝突チェック
function checkCollisions() {
    scene.children.forEach(object => {
        if (object.userData.isTarget) {
            const distance = projectile.position.distanceTo(object.position);
            if (distance < 1.5) {
                // ヒット!
                score += object.userData.points;
                updateUI();
                
                // ターゲットを消す
                object.material.color.setHex(0x00ff00);
                setTimeout(() => {
                    scene.remove(object);
                }, 100);
            }
        }
    });
}

// 投擲物リセット
function resetProjectile() {
    projectile.position.set(0, 1, 0);
    velocity = { x: 0, y: 0, z: 0 };
    isFlying = false;
}

// UI更新
function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('throws').textContent = throws;
}

function updatePowerMeter(power) {
    document.getElementById('power').textContent = Math.round(power);
    document.getElementById('power-fill').style.width = power + '%';
}

// アニメーションループ
let lastTime = Date.now();
function animate() {
    requestAnimationFrame(animate);
    
    const currentTime = Date.now();
    const deltaTime = (currentTime - lastTime) / 1000;
    lastTime = currentTime;
    
    updatePhysics(deltaTime);
    
    renderer.render(scene, camera);
}

// 初期化実行
init();
