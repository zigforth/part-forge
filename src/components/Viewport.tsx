import { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { usePartStore } from '../store/usePartStore';
import { computeCSG } from '../engine/csg';
import { buildGeometry } from '../engine/geometry';
import { colors, operationColors } from '../theme/tokens';

export default function Viewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const axesRef = useRef<THREE.AxesHelper | null>(null);
  const meshGroupRef = useRef<THREE.Group>(new THREE.Group());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animFrameRef = useRef<number>(0);

  // Init scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(colors.scene);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 2000);
    camera.position.set(60, 45, 60);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controlsRef.current = controls;

    // Lights
    const ambient = new THREE.AmbientLight(0xffd699, 0.4);
    scene.add(ambient);
    const dir1 = new THREE.DirectionalLight(0xffffff, 0.8);
    dir1.position.set(50, 80, 50);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x6688cc, 0.3);
    dir2.position.set(-40, -20, -30);
    scene.add(dir2);

    // Grid
    const grid = new THREE.GridHelper(200, 40, 0x554400, 0x222230);
    scene.add(grid);
    gridRef.current = grid;

    // Axes
    const axes = new THREE.AxesHelper(30);
    scene.add(axes);
    axesRef.current = axes;

    // Mesh group
    scene.add(meshGroupRef.current);

    // Render loop
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize
    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      resizeObserver.disconnect();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  // Rebuild meshes when shapes change
  const rebuildScene = useCallback(() => {
    const group = meshGroupRef.current;
    // Clear old meshes
    while (group.children.length > 0) {
      const child = group.children[0] as THREE.Mesh;
      child.geometry?.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else (child.material as THREE.Material).dispose();
      }
      group.remove(child);
    }

    const { shapes, viewMode, selectedId } = usePartStore.getState();

    if (viewMode === 'combined' || viewMode === 'wireframe') {
      // CSG combined result
      try {
        const geo = computeCSG(shapes);
        if (geo) {
          if (viewMode === 'combined') {
            const mat = new THREE.MeshPhongMaterial({
              color: colors.amber,
              specular: 0x554400,
              shininess: 40,
            });
            const mesh = new THREE.Mesh(geo, mat);
            group.add(mesh);

            // Edge overlay
            const edges = new THREE.EdgesGeometry(geo, 15);
            const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x887730, opacity: 0.5, transparent: true }));
            group.add(line);
          } else {
            // Wireframe
            const wireMat = new THREE.MeshBasicMaterial({ color: colors.amber, wireframe: true, opacity: 0.6, transparent: true });
            group.add(new THREE.Mesh(geo, wireMat));
          }
        }
      } catch (e) {
        console.warn('CSG computation failed:', e);
      }

      // In wireframe mode, also show individual ghost shapes
      if (viewMode === 'wireframe') {
        for (const shape of shapes.filter((s) => s.visible)) {
          const geo = buildGeometry(shape);
          const mat = new THREE.MeshBasicMaterial({
            color: operationColors[shape.operation],
            wireframe: true,
            opacity: 0.2,
            transparent: true,
          });
          group.add(new THREE.Mesh(geo, mat));
        }
      }
    } else {
      // Individual mode
      for (const shape of shapes.filter((s) => s.visible)) {
        const geo = buildGeometry(shape);
        const isSelected = shape.id === selectedId;
        const mat = new THREE.MeshPhongMaterial({
          color: isSelected ? colors.white : operationColors[shape.operation],
          specular: 0x222222,
          shininess: 30,
          opacity: isSelected ? 0.9 : shape.operation === 'add' ? 0.6 : 0.4,
          transparent: true,
          depthWrite: false,
        });
        group.add(new THREE.Mesh(geo, mat));
      }
    }
  }, []);

  // Subscribe to store changes with debounce
  useEffect(() => {
    const unsub = usePartStore.subscribe(
      (state, prevState) => {
        // Update grid/axes visibility immediately
        if (gridRef.current) gridRef.current.visible = state.showGrid;
        if (axesRef.current) axesRef.current.visible = state.showAxes;

        // Debounce CSG recomputation
        if (state.csgStale !== prevState.csgStale || state.viewMode !== prevState.viewMode || state.selectedId !== prevState.selectedId) {
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(rebuildScene, 200);
        }
      }
    );

    // Initial build
    rebuildScene();

    return unsub;
  }, [rebuildScene]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', position: 'relative' }}
    />
  );
}
