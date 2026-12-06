import * as THREE from 'three';

// Hipercubo / Teseracto 3D Wireframe con múltiples capas desfasadas y brillo aditivo
export class Portal3DBackdrop {
  constructor(container) {
    this.container = container;
    this.rafId = null;
    this.active = false;
    this.clock = new THREE.Clock();
    this.init();
  }

  init() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    this.camera.position.set(0, 0, 5.4);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    // 4 cubos wireframe concéntricos/desfasados con mezcla aditiva (efecto hipercubo / eco energético)
    const cubeLayers = [
      { size: 1.95, color: 0xf7dc6f, opacity: 0.92, offset: [0, 0, 0], lag: 0.0 },
      { size: 2.02, color: 0xbe90d4, opacity: 0.58, offset: [0.05, -0.04, 0.03], lag: 0.14 },
      { size: 1.88, color: 0x2ecc71, opacity: 0.52, offset: [-0.05, 0.04, -0.03], lag: 0.28 },
      { size: 1.48, color: 0xf1c40f, opacity: 0.72, offset: [0, 0, 0], lag: -0.35 },
    ];

    this.cubeMeshes = cubeLayers.map((cfg) => {
      const mesh = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(cfg.size, cfg.size, cfg.size)),
        new THREE.LineBasicMaterial({
          color: cfg.color,
          transparent: true,
          opacity: cfg.opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      mesh.position.set(...cfg.offset);
      this.rootGroup.add(mesh);
      return { mesh, lag: cfg.lag };
    });

    // Doble octaedro interior contrarrotante (cian + violeta)
    this.innerOcta1 = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.OctahedronGeometry(1.08, 0)),
      new THREE.LineBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.innerOcta2 = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.76, 0)),
      new THREE.LineBasicMaterial({
        color: 0xd2a8f0,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.innerOcta1);
    this.rootGroup.add(this.innerOcta2);

    this.onResize = () => {
      if (!this.container || !this.renderer) return;
      const nw = this.container.clientWidth || window.innerWidth;
      const nh = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', this.onResize);
    this.start();
  }

  start() {
    if (this.active) return;
    this.active = true;
    const tick = () => {
      if (!this.active) return;
      this.rafId = requestAnimationFrame(tick);
      const t = this.clock.getElapsedTime();

      this.cubeMeshes.forEach(({ mesh, lag }) => {
        const lt = t - lag;
        mesh.rotation.y = lt * 0.72;
        mesh.rotation.x = lt * 0.44;
        mesh.rotation.z = Math.sin(lt * 0.55) * 0.28;
      });

      this.innerOcta1.rotation.y = -t * 1.05;
      this.innerOcta1.rotation.x = t * 0.6;
      this.innerOcta2.rotation.y = t * 1.4;
      this.innerOcta2.rotation.z = -t * 0.85;

      const pulse = 1 + Math.sin(t * 2.1) * 0.04;
      this.rootGroup.scale.set(pulse, pulse, pulse);
      this.rootGroup.position.y = Math.sin(t * 1.4) * 0.1;

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  destroy() {
    this.active = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.renderer?.dispose();
    if (this.container) this.container.innerHTML = '';
  }
}
