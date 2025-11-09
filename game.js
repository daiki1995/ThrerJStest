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
    scene.fog = new THREE.Fog(0x87CEEB, 50, 200);
    
    // 環境マッピング用のキューブテクスチャ
    const cubeTextureLoader = new THREE.CubeTextureLoader();
    const envMap = cubeTextureLoader.load([
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    ]);
    scene.environment = envMap;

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
    renderer = new THREE.WebGLRenderer({ 
        antialias: true,
        powerPreference: "high-performance"
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputEncoding = THREE.sRGBEncoding;
    document.getElementById('game-container').appendChild(renderer.domElement);

    // ライト
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xfff5e6, 1.5);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.camera.left = -50;
    directionalLight.shadow.camera.right = 50;
    directionalLight.shadow.camera.top = 50;
    directionalLight.shadow.camera.bottom = -50;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.bias = -0.0001;
    scene.add(directionalLight);
    
    // 追加のポイントライト（より dynamic な照明）
    const pointLight1 = new THREE.PointLight(0xff6b6b, 0.5, 30);
    pointLight1.position.set(-15, 5, -15);
    scene.add(pointLight1);
    
    const pointLight2 = new THREE.PointLight(0x6bb6ff, 0.5, 30);
    pointLight2.position.set(15, 5, -15);
    scene.add(pointLight2);

    // 地面（PBRマテリアル）
    const groundGeometry = new THREE.PlaneGeometry(100, 100);
    const groundMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x2d5a2d,
        roughness: 0.9,
        metalness: 0.0,
        envMapIntensity: 0.3
    });
    ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // グリッド
    const gridHelper = new THREE.GridHelper(100, 50, 0x444444, 0x2a2a2a);
    gridHelper.material.opacity = 0.3;
    gridHelper.material.transparent = true;
    scene.add(gridHelper);

    // 投擲物（ボール）- PBRマテリアル
    const projectileGeometry = new THREE.SphereGeometry(0.5, 64, 64);
    const projectileMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xff1744,
        metalness: 0.7,
        roughness: 0.2,
        envMapIntensity: 1.5,
        emissive: 0xff0000,
        emissiveIntensity: 0.1
    });
    projectile = new THREE.Mesh(projectileGeometry, projectileMaterial);
    projectile.position.set(0, 1, 0);
    projectile.castShadow = true;
    projectile.receiveShadow = true;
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
        // ターゲット本体（PBRマテリアル）
        const targetGeometry = new THREE.CylinderGeometry(1, 1, 3, 32);
        const hue = (index * 60) / 360; // 虹色のグラデーション
        const color = new THREE.Color().setHSL(hue, 0.9, 0.5);
        
        const targetMaterial = new THREE.MeshStandardMaterial({ 
            color: color,
            metalness: 0.8,
            roughness: 0.3,
            envMapIntensity: 1.2,
            emissive: color,
            emissiveIntensity: 0.2
        });
        const target = new THREE.Mesh(targetGeometry, targetMaterial);
        target.position.set(pos.x, 1.5, pos.z);
        target.castShadow = true;
        target.receiveShadow = true;
        target.userData.isTarget = true;
        target.userData.points = (index + 1) * 10;
        scene.add(target);
        
        // ターゲットの台座
        const baseGeometry = new THREE.CylinderGeometry(1.2, 1.5, 0.3, 32);
        const baseMaterial = new THREE.MeshStandardMaterial({
            color: 0x333333,
            metalness: 0.9,
            roughness: 0.1,
            envMapIntensity: 1.0
        });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.position.set(pos.x, 0.15, pos.z);
        base.castShadow = true;
        base.receiveShadow = true;
        scene.add(base);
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
    
    // ボールの回転（視覚効果）
    projectile.rotation.x += velocity.z * deltaTime * 0.5;
    projectile.rotation.z -= velocity.x * deltaTime * 0.5;
    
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
    
    // パーティクルの更新
    updateParticles(deltaTime);
    
    // 範囲外チェック
    if (Math.abs(projectile.position.x) > 50 || 
        Math.abs(projectile.position.z) > 50 || 
        projectile.position.y < -10) {
        resetProjectile();
    }
}

// パーティクル更新
function updateParticles(deltaTime) {
    const particlesToRemove = [];
    scene.children.forEach(object => {
        if (object.userData.isParticle) {
            const vel = object.userData.velocity;
            vel.y += gravity * deltaTime * 0.5;
            
            object.position.x += vel.x * deltaTime;
            object.position.y += vel.y * deltaTime;
            object.position.z += vel.z * deltaTime;
            
            object.userData.lifetime -= deltaTime;
            object.material.opacity = object.userData.lifetime;
            object.material.transparent = true;
            
            if (object.userData.lifetime <= 0 || object.position.y < 0) {
                particlesToRemove.push(object);
            }
        }
    });
    
    particlesToRemove.forEach(particle => {
        scene.remove(particle);
        particle.geometry.dispose();
        particle.material.dispose();
    });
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
                
                // ヒットエフェクト - 爆発的なパーティクル
                createHitEffect(object.position, object.material.color);
                
                // ターゲットをアニメーションで消す
                const originalScale = object.scale.clone();
                let scaleDown = 0;
                const hitAnimation = setInterval(() => {
                    scaleDown += 0.1;
                    object.scale.multiplyScalar(0.9);
                    object.material.emissiveIntensity = scaleDown;
                    if (scaleDown > 1) {
                        clearInterval(hitAnimation);
                        scene.remove(object);
                    }
                }, 30);
            }
        }
    });
}

// ヒットエフェクト
function createHitEffect(position, color) {
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
        const particleGeometry = new THREE.SphereGeometry(0.1, 8, 8);
        const particleMaterial = new THREE.MeshStandardMaterial({
            color: color,
            emissive: color,
            emissiveIntensity: 1,
            metalness: 0.5,
            roughness: 0.3
        });
        const particle = new THREE.Mesh(particleGeometry, particleMaterial);
        particle.position.copy(position);
        
        // ランダムな方向に飛ばす
        const velocity = {
            x: (Math.random() - 0.5) * 10,
            y: Math.random() * 8,
            z: (Math.random() - 0.5) * 10
        };
        particle.userData.velocity = velocity;
        particle.userData.lifetime = 1.0;
        particle.userData.isParticle = true;
        
        scene.add(particle);
    }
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
    
    // ターゲットを少し回転させる（視覚効果）
    scene.children.forEach(object => {
        if (object.userData.isTarget) {
            object.rotation.y += deltaTime * 0.5;
        }
    });
    
    renderer.render(scene, camera);
}

// 初期化実行
init();
