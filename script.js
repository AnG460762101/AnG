/**
 * 手势控制粒子特效 (Gesture Controlled Particles)
 * 
 * 核心功能：
 * 1. 粒子系统：管理粒子的创建、运动、绘制。
 * 2. 形状生成：将文字转换为粒子目标点。
 * 3. MediaPipe Hands：实时手势识别。
 * 4. 交互逻辑：根据手势触发不同的粒子效果。
 */

// --- 1. 全局变量与 DOM 获取 ---
const videoElement = document.getElementsByClassName('input_video')[0]; // 隐藏的视频元素
const canvasElement = document.getElementsByClassName('output_canvas')[0]; // 摄像头预览 Canvas
const canvasCtx = canvasElement.getContext('2d');
const particleCanvas = document.getElementById('particle-canvas'); // 全屏粒子 Canvas
const ctx = particleCanvas.getContext('2d');
const statusDiv = document.getElementById('status'); // 状态提示文字

// --- 2. Canvas 自适应窗口大小 ---
let width, height;
function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    particleCanvas.width = width;
    particleCanvas.height = height;
}
window.addEventListener('resize', resize);
resize();

// --- 3. 粒子类 (Particle Class) ---
class Particle {
    constructor() {
        this.x = Math.random() * width; // 初始 X 坐标
        this.y = Math.random() * height; // 初始 Y 坐标
        this.vx = (Math.random() - 0.5) * 2; // X 轴速度
        this.vy = (Math.random() - 0.5) * 2; // Y 轴速度
        this.targetX = null; // 目标 X 坐标 (聚拢时使用)
        this.targetY = null; // 目标 Y 坐标 (聚拢时使用)
        this.friction = 0.95; // 摩擦力 (用于减速)
        this.ease = 0.05 + Math.random() * 0.05; // 缓动系数 (用于平滑移动到目标)
        this.size = 2; // 粒子大小
        
        // 颜色属性
        this.hue = Math.random() * 360; // 随机色相 (HSL)
        // 初始颜色：随机彩色
        this.color = `hsla(${this.hue}, 100%, 60%, ${Math.random() * 0.5 + 0.5})`;
        
        this.isScattered = true; // 状态标记：true=离散/银河系, false=聚拢/文字
    }

    // 更新粒子位置
    update() {
        if (this.isScattered) {
            // --- 模式 A: 离散/银河系运动 ---
            this.x += this.vx;
            this.y += this.vy;

            // 速度衰减 (防止爆发散开后一直高速运动)
            // 当速度大于 1.5 时，施加摩擦力使其慢下来
            const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
            if (speed > 1.5) {
                this.vx *= 0.96;
                this.vy *= 0.96;
            }

            // 边界反弹 (碰到屏幕边缘反弹)
            if (this.x < 0 || this.x > width) this.vx *= -1;
            if (this.y < 0 || this.y > height) this.vy *= -1;
        } else {
            // --- 模式 B: 聚拢/目标运动 ---
            if (this.targetX !== null && this.targetY !== null) {
                const dx = this.targetX - this.x;
                const dy = this.targetY - this.y;
                // 简单的缓动算法：当前位置 += 距离 * 缓动系数
                this.x += dx * this.ease;
                this.y += dy * this.ease;
            }
        }
    }

    // 绘制粒子
    draw() {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

// --- 4. 粒子系统初始化 ---
let particles = [];
const PARTICLE_COUNT = 6000; // 粒子总数 (可根据性能调整)

function initParticles() {
    particles = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        particles.push(new Particle());
    }
}

initParticles();

// --- 5. 动画主循环 ---
function animate() {
    // 绘制半透明黑色背景，形成拖尾效果
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'; 
    ctx.fillRect(0, 0, width, height);

    particles.forEach(p => {
        p.update();
        p.draw();
    });

    requestAnimationFrame(animate);
}
animate();

// --- 6. 文本生成形状逻辑 ---
/**
 * 将文本转换为粒子目标点数组
 * @param {string} text - 要显示的文本
 * @param {number} fontSize - 字体大小
 */
function getPointsFromText(text, fontSize = 200) {
    const offCanvas = document.createElement('canvas');
    offCanvas.width = width;
    offCanvas.height = height;
    const offCtx = offCanvas.getContext('2d');

    offCtx.font = `bold ${fontSize}px Arial`;
    offCtx.fillStyle = '#FFFFFF';
    offCtx.textAlign = 'center';
    offCtx.textBaseline = 'middle';
    offCtx.fillText(text, width / 2, height / 2);

    const imageData = offCtx.getImageData(0, 0, width, height).data;
    const points = [];
    const step = 7; // 采样步长 (越小粒子越密，性能消耗越大)

    // 遍历像素数据，找到有颜色的点
    for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
            const index = (y * width + x) * 4;
            // alpha > 128 认为是有效点
            if (imageData[index + 3] > 128) {
                points.push({ x, y });
            }
        }
    }
    return points;
}

/**
 * 触发粒子聚拢成形状
 * @param {string} text - 要显示的文字
 */
function formShape(text) {
    // 动态调整字体大小：字数多时缩小字体
    const points = getPointsFromText(text, text.length > 2 ? 150 : 300); 
    
    // 分配目标点给粒子
    particles.forEach((p, i) => {
        p.isScattered = false; // 切换到聚拢模式
        
        if (i < points.length) {
            // 有对应目标点的粒子：飞向目标
            p.targetX = points[i].x;
            p.targetY = points[i].y;
            // 变色：聚拢时变为荧光绿 (RGB 0, 255, 136)
            p.color = `rgba(0, 255, 136, ${Math.random() * 0.5 + 0.5})`;
        } else {
            // 多余的粒子：在中心附近随机游荡或隐藏
            p.targetX = width / 2 + (Math.random() - 0.5) * 50;
            p.targetY = height / 2 + (Math.random() - 0.5) * 50;
            p.color = `rgba(0, 255, 136, 0)`; // 透明隐藏
        }
    });
}

/**
 * 触发粒子散开 (爆发效果)
 */
function scatterParticles() {
    particles.forEach(p => {
        p.isScattered = true; // 切换到离散模式
        
        // 给予一个较大的随机速度 (爆发效果)
        const angle = Math.random() * Math.PI * 2;
        const force = Math.random() * 15 + 5; // 速度范围 5-20
        p.vx = Math.cos(angle) * force;
        p.vy = Math.sin(angle) * force;
        
        // 变色：散开时恢复彩色 (HSL)
        p.color = `hsla(${p.hue}, 100%, 60%, ${Math.random() * 0.5 + 0.5})`;
    });
}

// --- 7. MediaPipe Hands 配置 ---
const hands = new Hands({locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}});

hands.setOptions({
    maxNumHands: 1, // 最多检测一只手
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.7
});

let currentGesture = 'none';
let lastGesture = 'none';

hands.onResults(onResults);

// --- 8. 手势识别主回调 ---
function onResults(results) {
    // 清除并绘制摄像头画面到预览 Canvas
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);
    
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        // 检测到手部
        const landmarks = results.multiHandLandmarks[0];
        
        // 绘制骨架
        drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {color: '#00FF00', lineWidth: 1});
        drawLandmarks(canvasCtx, landmarks, {color: '#FF0000', lineWidth: 1});

        // 识别手势
        const gesture = detectGesture(landmarks);
        
        // 状态防抖/变化检测
        if (gesture !== lastGesture) {
            console.log(`New Gesture: ${gesture}`);
            statusDiv.innerText = `检测到手势: ${gesture}`;
            handleGesture(gesture); // 触发相应特效
            lastGesture = gesture;
        }
    } else {
        // 未检测到手部
        if (lastGesture !== 'none') {
            statusDiv.innerText = "未检测到手部";
            scatterParticles(); // 自动散开
            lastGesture = 'none';
        }
    }
    canvasCtx.restore();
}

// --- 9. 手势判定逻辑 (核心算法) ---
function detectGesture(landmarks) {
    // 辅助函数：计算两点距离
    const dist = (p1, p2) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
    
    // 辅助函数：判断手指是否伸直
    // 逻辑：指尖到手腕的距离 > 指关节到手腕的距离 * 1.2
    // 索引：Wrist=0, IndexTip=8, IndexPIP=6, etc.
    const isFingerExtended = (tipIdx, pipIdx) => {
        return dist(landmarks[tipIdx], landmarks[0]) > dist(landmarks[pipIdx], landmarks[0]) * 1.2;
    };

    const indexOpen = isFingerExtended(8, 6);   // 食指
    const middleOpen = isFingerExtended(12, 10); // 中指
    const ringOpen = isFingerExtended(16, 14);   // 无名指
    const pinkyOpen = isFingerExtended(20, 18);  // 小指
    
    // 拇指判定 (基于 Tip 和 Pinky MCP 的距离，或简单的相对位置)
    // 这里的 0.15 是基于归一化坐标的经验值
    const thumbOpen = dist(landmarks[4], landmarks[17]) > 0.15;

    // --- 手势规则 ---
    
    // 1. 握拳 (Fist): 所有手指弯曲
    if (!indexOpen && !middleOpen && !ringOpen && !pinkyOpen && !thumbOpen) return 'Fist';
    
    // 2. 张开手掌 (Open): 所有手指伸直
    if (indexOpen && middleOpen && ringOpen && pinkyOpen && thumbOpen) return 'Open';
    
    // 3. 食指 (Index): 仅食指伸直，拇指弯曲
    if (indexOpen && !middleOpen && !ringOpen && !pinkyOpen && !thumbOpen) return 'Index';
    
    // 4. 耶 (Victory): 食指和中指伸直，拇指弯曲
    if (indexOpen && middleOpen && !ringOpen && !pinkyOpen && !thumbOpen) return 'Victory';
    
    // 6. 中指 (MiddleFinger): 仅中指伸直
    if (!indexOpen && middleOpen && !ringOpen && !pinkyOpen && !thumbOpen) return 'MiddleFinger';
    
    // 5. OK: 拇指和食指指尖接触，其他三指伸直
    const thumbIndexDist = dist(landmarks[4], landmarks[8]);
    if (thumbIndexDist < 0.05 && middleOpen && ringOpen && pinkyOpen) return 'OK';
    // OK 变体：食指弯曲 (不一定接触)，其他三指伸直
    if (!indexOpen && middleOpen && ringOpen && pinkyOpen) return 'OK';

    // 7. 点赞 (ThumbsUp): 拇指伸直，其他弯曲
    if (thumbOpen && !indexOpen && !middleOpen && !ringOpen && !pinkyOpen) return 'ThumbsUp';

    return 'Unknown'; // 未知手势
}

// --- 10. 手势处理器 ---
function handleGesture(gesture) {
    switch (gesture) {
        case 'Fist':
            formShape('✊'); // 握拳
            break;
        case 'Open':
            scatterParticles(); // 散开
            break;
        case 'Index':
            formShape('食指');
            break;
        case 'Victory':
            formShape('耶');
            break;
        case 'OK':
            formShape('OJBK');
            break;
        case 'MiddleFinger':
            formShape('FUCK YOU');
            break;
        case 'ThumbsUp':
            formShape('牛逼，点赞');
            break;
    }
}

// --- 11. 摄像头初始化 ---
const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({image: videoElement});
    },
    width: 320,
    height: 240
});
camera.start();
