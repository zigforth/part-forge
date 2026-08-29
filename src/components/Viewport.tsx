import { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { usePartStore } from '../store/usePartStore';
import { useLibraryStore } from '../store/useLibraryStore';
import { createPostProcessing, resizePostProcessing, type PostProcessing } from '../engine/postprocessing';
import { updateStarfield, type Starfield } from '../engine/starfield';
import { colors } from '../theme/tokens';
import { renderScene, type RenderContext } from '../renderers';

/**
 * Scene host — owns the renderer, camera, controls, lights and render loop.
 * What gets drawn for each view mode lives in ../renderers.
 */
export default function Viewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const axesRef = useRef<THREE.AxesHelper | null>(null);
  const meshGroupRef = useRef<THREE.Group>(new THREE.Group());
  const assemblyGroupRef = useRef<THREE.Group>(new THREE.Group());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animFrameRef = useRef<number>(0);
  const clockRef = useRef<THREE.Clock>(new THREE.Clock());
  const postRef = useRef<PostProcessing | null>(null);
  const starfieldRef = useRef<Starfield | null>(null);

  // Camera animation state
  const cameraTargetRef = useRef<THREE.Vector3 | null>(null);
  const cameraLookTargetRef = useRef<THREE.Vector3 | null>(null);

  // Shader uniforms needing time updates. Cleared in place by renderScene so the
  // render loop keeps iterating the same array instance.
  const shaderUniformsRef = useRef<Array<{ uTime: THREE.IUniform }>>([]);

  // Init scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(colors.scene);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 3000);
    camera.position.set(60, 45, 60);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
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

    // Mesh group (single-part editing)
    scene.add(meshGroupRef.current);

    // Assembly group (assembly view)
    scene.add(assemblyGroupRef.current);

    // Post-processing (bloom)
    const pp = createPostProcessing(renderer, scene, camera);
    postRef.current = pp;

    // Starfield — disabled for now, too busy for CAD work
    // const starfield = createStarfield(30000);
    // scene.add(starfield.points);
    // starfieldRef.current = starfield;

    // Render loop
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      const time = clockRef.current.getElapsedTime();

      controls.update();

      // Animate camera fly-in/out
      if (cameraTargetRef.current) {
        camera.position.lerp(cameraTargetRef.current, 0.05);
        if (camera.position.distanceTo(cameraTargetRef.current) < 0.5) {
          cameraTargetRef.current = null;
        }
      }
      if (cameraLookTargetRef.current) {
        controls.target.copy(controls.target.lerp(cameraLookTargetRef.current, 0.05));
        if (controls.target.distanceTo(cameraLookTargetRef.current) < 0.5) {
          cameraLookTargetRef.current = null;
        }
      }

      // Update starfield
      if (starfieldRef.current) {
        updateStarfield(starfieldRef.current, time);
      }

      // Update shader uniforms (Fresnel glow breathing etc.)
      for (const u of shaderUniformsRef.current) {
        u.uTime.value = time;
      }

      // Render through post-processing pipeline
      pp.composer.render();
    };
    animate();

    // Resize
    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      resizePostProcessing(pp, w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // Double-click: fly into part in assembly mode
    const onDblClick = (e: MouseEvent) => {
      const state = usePartStore.getState();
      if (state.viewMode !== 'assembly' || !state.assembly) return;

      const rect = container.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, camera);

      const meshes: THREE.Mesh[] = [];
      assemblyGroupRef.current.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh);
      });

      const intersects = raycaster.intersectObjects(meshes, false);
      if (intersects.length > 0) {
        const hit = intersects[0].object;
        const partId = hit.userData.partId;
        if (partId) {
          // Fly camera to the part
          const pos = new THREE.Vector3();
          hit.getWorldPosition(pos);
          cameraTargetRef.current = pos.clone().add(new THREE.Vector3(40, 30, 40));
          cameraLookTargetRef.current = pos.clone();

          state.setActivePart(partId);
          // Print view edits shapes; imported meshes have none, so just select those
          const part = state.assembly.parts.find((p) => p.id === partId);
          if (part?.kind !== 'mesh') {
            state.setViewMode('print');
          }
        }
      }
    };
    container.addEventListener('dblclick', onDblClick);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      resizeObserver.disconnect();
      container.removeEventListener('dblclick', onDblClick);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  // Rebuild meshes when shapes change
  const rebuildScene = useCallback(() => {
    const ctx: RenderContext = {
      meshGroup: meshGroupRef.current,
      assemblyGroup: assemblyGroupRef.current,
      shaderUniforms: shaderUniformsRef.current,
    };

    const { shapes, viewMode, selectedId, assembly, activePartId } = usePartStore.getState();
    const { geometries } = useLibraryStore.getState();
    renderScene(ctx, {
      shapes,
      viewMode,
      selectedId,
      assembly,
      activePartId,
      meshGeometries: geometries,
    });
  }, []);

  // Subscribe to store changes with debounce
  useEffect(() => {
    const unsub = usePartStore.subscribe(
      (state, prevState) => {
        // Update grid/axes visibility immediately
        if (gridRef.current) gridRef.current.visible = state.showGrid;
        if (axesRef.current) axesRef.current.visible = state.showAxes;

        // Debounce CSG recomputation
        if (
          state.csgStale !== prevState.csgStale ||
          state.viewMode !== prevState.viewMode ||
          state.selectedId !== prevState.selectedId ||
          state.assembly !== prevState.assembly ||
          state.activePartId !== prevState.activePartId
        ) {
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(rebuildScene, 200);
        }
      }
    );

    // Mesh parts borrow geometry from the library, so its changes redraw too
    const unsubLibrary = useLibraryStore.subscribe((state, prevState) => {
      if (state.geometries !== prevState.geometries) {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(rebuildScene, 200);
      }
    });

    // Initial build
    rebuildScene();

    return () => {
      unsub();
      unsubLibrary();
    };
  }, [rebuildScene]);

  // Handle Escape key to go back to assembly view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const state = usePartStore.getState();
        if (state.viewMode === 'print' && state.assembly) {
          // Save current shapes and fly back to assembly
          state.saveShapesToActivePart();
          state.setViewMode('assembly');

          // Fly camera back out
          cameraTargetRef.current = new THREE.Vector3(200, 150, 200);
          cameraLookTargetRef.current = new THREE.Vector3(0, 0, 0);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Assembly-view part gestures: click to select, drag to move (shift-drag for
  // height), click empty space to deselect. Runs in the capture phase so a grab
  // on a part wins against OrbitControls; empty space still orbits.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const raycaster = new THREE.Raycaster();
    const ndcFrom = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      return new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
    };

    const pickPart = (e: PointerEvent): { partId: string; point: THREE.Vector3 } | null => {
      const camera = cameraRef.current;
      if (!camera) return null;
      raycaster.setFromCamera(ndcFrom(e), camera);
      const meshes: THREE.Mesh[] = [];
      assemblyGroupRef.current.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh && m.userData.partId) meshes.push(m);
      });
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length === 0) return null;
      return { partId: hits[0].object.userData.partId as string, point: hits[0].point.clone() };
    };

    interface DragState {
      partId: string;
      plane: THREE.Plane;
      /** part.position − grab point, so the part doesn't jump to the cursor */
      offset: THREE.Vector3;
      origin: [number, number, number];
      vertical: boolean;
      startX: number;
      startY: number;
      moved: boolean;
      lastPos: [number, number, number];
    }
    let drag: DragState | null = null;
    let emptyDown: { x: number; y: number } | null = null;

    const snap5 = (v: number) => Math.round(v / 5) * 5;

    // Move the rendered meshes directly during the drag — the store commit (and the
    // full scene rebuild it triggers) waits for pointerup. Looked up fresh each time
    // so a mid-drag rebuild can't leave us holding disposed meshes.
    const applyMeshPosition = (partId: string, pos: [number, number, number]) => {
      assemblyGroupRef.current.traverse((c) => {
        if ((c as THREE.Mesh).isMesh && c.userData.partId === partId) {
          c.position.set(pos[0], pos[1], pos[2]);
        }
      });
    };

    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const camera = cameraRef.current;
      if (!camera) return;
      if (!drag.moved) {
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (dx * dx + dy * dy < 25) return; // still a click until 5px
        drag.moved = true;
      }
      raycaster.setFromCamera(ndcFrom(e), camera);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(drag.plane, hit)) return;
      const target = hit.add(drag.offset);
      const pos: [number, number, number] = drag.vertical
        ? [drag.origin[0], Math.max(0, snap5(target.y)), drag.origin[2]]
        : [snap5(target.x), drag.origin[1], snap5(target.z)];
      drag.lastPos = pos;
      applyMeshPosition(drag.partId, pos);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (controlsRef.current) controlsRef.current.enabled = true;
      if (!drag) return;
      const { partId, moved, lastPos } = drag;
      drag = null;
      const store = usePartStore.getState();
      if (moved) store.updatePart(partId, { position: lastPos });
      store.setActivePart(partId);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const state = usePartStore.getState();
      if (state.viewMode !== 'assembly' || !state.assembly) return;

      const hit = pickPart(e);
      if (!hit) {
        emptyDown = { x: e.clientX, y: e.clientY };
        return;
      }
      const part = state.assembly.parts.find((p) => p.id === hit.partId);
      if (!part) return;

      e.stopPropagation(); // OrbitControls sits this one out
      e.preventDefault();

      const camera = cameraRef.current;
      if (!camera) return;
      const vertical = e.shiftKey;
      let plane: THREE.Plane;
      if (vertical) {
        // Camera-facing vertical plane through the grab point; only Y is taken from it
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        camDir.y = 0;
        if (camDir.lengthSq() < 1e-6) camDir.set(0, 0, 1);
        camDir.normalize();
        plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, hit.point);
      } else {
        // Horizontal plane at grab height, so the part tracks the cursor without jumping
        plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y);
      }

      drag = {
        partId: part.id,
        plane,
        offset: new THREE.Vector3(...part.position).sub(hit.point),
        origin: [...part.position],
        vertical,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        lastPos: [...part.position],
      };
      if (controlsRef.current) controlsRef.current.enabled = false;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    // Click on nothing (no orbit movement) clears the selection
    const onUpEmpty = (e: PointerEvent) => {
      if (!emptyDown) return;
      const dx = e.clientX - emptyDown.x;
      const dy = e.clientY - emptyDown.y;
      emptyDown = null;
      if (dx * dx + dy * dy < 25) {
        const s = usePartStore.getState();
        if (s.viewMode === 'assembly' && s.activePartId) s.setActivePart(null);
      }
    };

    container.addEventListener('pointerdown', onDown, true);
    container.addEventListener('pointerup', onUpEmpty);
    return () => {
      container.removeEventListener('pointerdown', onDown, true);
      container.removeEventListener('pointerup', onUpEmpty);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Drop a library card into the scene: raycast the drop point onto the ground
  // plane and place the part there, snapped to a 5 mm grid.
  const handleAssetDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    const assetId = e.dataTransfer.getData('application/x-partforge-asset');
    if (!assetId) return;
    e.preventDefault();

    const container = containerRef.current;
    const camera = cameraRef.current;
    if (!container || !camera) return;

    const asset = useLibraryStore.getState().assets.find((a) => a.id === assetId);
    if (!asset) return;

    const rect = container.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, camera);

    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(ground, hit)) return; // looking at the sky

    const snap = (v: number) => Math.round(v / 5) * 5;
    usePartStore
      .getState()
      .addMeshPart(asset.name, asset.id, asset.size, [snap(hit.x), 0, snap(hit.z)]);
  }, []);

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-partforge-asset')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={handleAssetDrop}
      style={{ width: '100%', height: '100%', position: 'relative' }}
    />
  );
}