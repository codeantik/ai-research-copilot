import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/* ── helpers ──────────────────────────────────────────────────────────────── */
/** Box-Muller Gaussian random (mean 0, stddev 1) */
function gauss() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* ── palette ──────────────────────────────────────────────────────────────── */
const WHITE   = new THREE.Color(1.00, 1.00, 1.00);
const LAVEN   = new THREE.Color(0.77, 0.71, 0.99); // #c4b5fd
const VIOLET  = new THREE.Color(0.65, 0.55, 0.98); // #a78bfa
const DEEP    = new THREE.Color(0.36, 0.22, 0.72); // #5c38b8

/* ── counts ───────────────────────────────────────────────────────────────── */
const STAR_N    =  900;
const NEBULA_N  = 3000;
const CORE_N    =  240;
const FILAMENTS =    5;

interface Props { activated?: boolean }

export function ThreeBackground({ activated = false }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const activRef = useRef(activated);
  useEffect(() => { activRef.current = activated; }, [activated]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 768) return;

    const mount = mountRef.current;
    if (!mount) return;

    /* ── renderer ─────────────────────────────────────────────────────── */
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return; // no WebGL: the background is decorative, so don't take the page down
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);

    /* ── scene / camera ───────────────────────────────────────────────── */
    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, mount.clientWidth / mount.clientHeight, 0.1, 60);
    camera.position.set(0, 0, 4.8);

    /* ── disposables tracker ──────────────────────────────────────────── */
    const geos: THREE.BufferGeometry[]  = [];
    const mats: THREE.Material[]        = [];
    function track<T extends THREE.BufferGeometry | THREE.Material>(x: T): T {
      if (x instanceof THREE.BufferGeometry) geos.push(x);
      else mats.push(x as THREE.Material);
      return x;
    }

    /* ── Layer 1 — distant starfield ──────────────────────────────────── */
    {
      const pos = new Float32Array(STAR_N * 3);
      for (let i = 0; i < STAR_N; i++) {
        pos[i * 3]     = (Math.random() - 0.5) * 14;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 3 - 2;
      }
      const geo = track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = track(new THREE.PointsMaterial({
        color: 0xffffff, size: 0.013, transparent: true, opacity: 0.30,
        sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      scene.add(new THREE.Points(geo, mat));
    }

    /* ── Layer 2 — nebula cloud (Gaussian, additive blending) ─────────── */
    const nebPos = new Float32Array(NEBULA_N * 3);
    const nebCol = new Float32Array(NEBULA_N * 3);
    for (let i = 0; i < NEBULA_N; i++) {
      const x = gauss() * 1.90;
      const y = gauss() * 1.10;
      const z = gauss() * 1.50;
      nebPos[i * 3] = x; nebPos[i * 3 + 1] = y; nebPos[i * 3 + 2] = z;

      const dist = Math.sqrt(x * x + y * y + z * z);
      const t    = Math.min(dist / 3.0, 1);
      // white → lavender → violet → deep at edges
      const col  = t < 0.35
        ? new THREE.Color().lerpColors(WHITE,  LAVEN,  t / 0.35)
        : t < 0.70
        ? new THREE.Color().lerpColors(LAVEN,  VIOLET, (t - 0.35) / 0.35)
        : new THREE.Color().lerpColors(VIOLET, DEEP,   (t - 0.70) / 0.30);
      nebCol[i * 3] = col.r; nebCol[i * 3 + 1] = col.g; nebCol[i * 3 + 2] = col.b;
    }
    const nebGeo = track(new THREE.BufferGeometry());
    nebGeo.setAttribute('position', new THREE.BufferAttribute(nebPos, 3));
    nebGeo.setAttribute('color',    new THREE.BufferAttribute(nebCol, 3));
    const nebMat = track(new THREE.PointsMaterial({
      vertexColors: true, size: 0.030, transparent: true, opacity: 0.50,
      sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
    })) as THREE.PointsMaterial;
    const nebula = new THREE.Points(nebGeo, nebMat);
    scene.add(nebula);

    /* ── Layer 3 — bright core cluster ───────────────────────────────── */
    {
      const pos = new Float32Array(CORE_N * 3);
      const col = new Float32Array(CORE_N * 3);
      for (let i = 0; i < CORE_N; i++) {
        pos[i * 3]     = gauss() * 0.28;
        pos[i * 3 + 1] = gauss() * 0.18;
        pos[i * 3 + 2] = gauss() * 0.28;
        col[i * 3]     = 1.0; col[i * 3 + 1] = 0.96; col[i * 3 + 2] = 1.0;
      }
      const geo = track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color',    new THREE.BufferAttribute(col, 3));
      const mat = track(new THREE.PointsMaterial({
        vertexColors: true, size: 0.048, transparent: true, opacity: 0.85,
        sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      scene.add(new THREE.Points(geo, mat));
    }

    /* ── Layer 4 — sweeping filaments (CatmullRom arcs) ──────────────── */
    const filamentMats: THREE.LineBasicMaterial[] = [];
    for (let f = 0; f < FILAMENTS; f++) {
      const pts = Array.from({ length: 4 }, () =>
        new THREE.Vector3(
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 2,
        )
      );
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo   = track(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)));
      const mat   = track(new THREE.LineBasicMaterial({
        color: 0xa78bfa, transparent: true,
        opacity: 0.04 + Math.random() * 0.07,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })) as THREE.LineBasicMaterial;
      filamentMats.push(mat);
      scene.add(new THREE.Line(geo, mat));
    }

    /* ── mouse parallax ───────────────────────────────────────────────── */
    let mx = 0, my = 0;
    const onMouse = (e: MouseEvent) => {
      mx = (e.clientX / window.innerWidth  - 0.5) * 0.8;
      my = (e.clientY / window.innerHeight - 0.5) * 0.6;
    };
    window.addEventListener('mousemove', onMouse, { passive: true });

    /* ── animate ──────────────────────────────────────────────────────── */
    let animId: number;
    const px = { x: 0, y: 0 };
    let   elapsed = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      elapsed += 0.012;

      const burst = activRef.current ? 3 : 1;

      // Nebula drifts slowly
      nebula.rotation.y += 0.00055 * burst;
      nebula.rotation.z += 0.00022 * burst;

      // Filaments breathe opacity
      filamentMats.forEach((m, i) => {
        m.opacity = 0.04 + 0.06 * Math.abs(Math.sin(elapsed * 0.22 + i * 1.3));
      });

      // Smooth camera parallax
      px.x += (mx * 0.18 - px.x) * 0.032;
      px.y += (my * 0.12 - px.y) * 0.032;
      camera.position.x = px.x * 0.55;
      camera.position.y = px.y * 0.40;
      camera.lookAt(0, 0, 0);

      // Nebula breathe
      nebMat.opacity = 0.40 + Math.sin(elapsed * 0.28) * 0.12;

      renderer.render(scene, camera);
    };
    animate();

    /* ── resize ───────────────────────────────────────────────────────── */
    const ro = new ResizeObserver(() => {
      if (!mount) return;
      const w = mount.clientWidth, h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    /* ── cleanup ──────────────────────────────────────────────────────── */
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      window.removeEventListener('mousemove', onMouse);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden>
      {/* Ambient violet glow at center */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 60% at 50% 48%, rgb(167 139 250 / 0.07) 0%, transparent 68%)',
        }}
      />
      {/* Soft vignette — fades only the very edges so nebula stays visible */}
      <div
        className="absolute inset-0 z-10"
        style={{
          background: [
            'radial-gradient(ellipse 115% 105% at 50% 50%, transparent 42%, var(--color-bg) 90%)',
            'linear-gradient(to top, var(--color-bg) 0%, transparent 28%)',
            'linear-gradient(to bottom, var(--color-bg) 0%, transparent 18%)',
          ].join(', '),
        }}
      />
      <div ref={mountRef} className="absolute inset-0 hidden md:block" />
    </div>
  );
}
