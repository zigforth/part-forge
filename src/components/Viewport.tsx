import { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { usePartStore } from '../store/usePartStore';
import { computeCSG } from '../engine/csg';
import { buildGeometry } from '../engine/geometry';
import { createPostProcessing, resizePostProcessing, type PostProcessing } from '../engine/postprocessing';
import { createStarfield, updateStarfield, type Starfield } from '../engine/starfield';
import { PART_GLOW_VERTEX, PART_GLOW_FRAGMENT, PART_HALO_VERTEX, PART_HALO_FRAGMENT, JOIN_VERTEX, JOIN_FRAGMENT } from '../engine/shaders';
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
  const assemblyGroupRef = useRef<THREE.Group>(new THREE.Group());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animFrameRef = useRef<number>(0);
  const clockRef = useRef<THREE.Clock>(new THREE.Clock());
  const postRef = useRef<PostProcessing | null>(null);
  const starfieldRef = useRef<Starfield | null>(null);

  // Camera animation state
  const cameraTargetRef = useRef<THREE.Vector3 | null>(null);
  const cameraLookTargetRef = useRef<THREE.Vector3 | null>(null);

  // Track shader uniforms that need time updates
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
        const current = new THREE.Vector3();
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

          // Switch to print view for this part
          state.setActivePart(partId);
          state.setViewMode('print');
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
    const group = meshGroupRef.current;
    const assemblyGroup = assemblyGroupRef.current;

    // Clear shader uniforms tracking
    shaderUniformsRef.current = [];

    // Clear old meshes from both groups
    const clearGroup = (g: THREE.Group) => {
      while (g.children.length > 0) {
        const child = g.children[0] as THREE.Mesh;
        child.geometry?.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else (child.material as THREE.Material).dispose();
        }
        g.remove(child);
      }
    };
    clearGroup(group);
    clearGroup(assemblyGroup);

    const { shapes, viewMode, selectedId, assembly, activePartId } = usePartStore.getState();

    // Assembly view — render all parts positioned in world space
    if (viewMode === 'assembly' && assembly) {
      group.visible = false;
      assemblyGroup.visible = true;

      for (const part of assembly.parts) {
        if (part.shapes.length === 0) continue;

        try {
          const geo = computeCSG(part.shapes);
          if (!geo) continue;

          const isActive = part.id === activePartId;
          const partColor = new THREE.Color(isActive ? colors.amber : colors.partInactive);

          if (isActive) {
            // Active part: Fresnel glow material
            const uniforms = {
              uColor: { value: partColor },
              uTime: { value: 0 },
              uIntensity: { value: 1.0 },
              uBreathRate: { value: 3.8 },
            };
            const mat = new THREE.ShaderMaterial({
              vertexShader: PART_GLOW_VERTEX,
              fragmentShader: PART_GLOW_FRAGMENT,
              uniforms,
              transparent: true,
            });
            shaderUniformsRef.current.push(uniforms);

            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(...part.position);
            mesh.rotation.set(
              part.rotation[0] * Math.PI / 180,
              part.rotation[1] * Math.PI / 180,
              part.rotation[2] * Math.PI / 180,
            );
            mesh.userData.partId = part.id;
            assemblyGroup.add(mesh);

            // Halo around active part
            const haloGeo = geo.clone();
            const haloUniforms = {
              uColor: { value: partColor },
              uTime: { value: 0 },
              uPower: { value: 2.2 },
              uAlpha: { value: 0.15 },
            };
            const haloMat = new THREE.ShaderMaterial({
              vertexShader: PART_HALO_VERTEX,
              fragmentShader: PART_HALO_FRAGMENT,
              uniforms: haloUniforms,
              transparent: true,
              side: THREE.BackSide,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            });
            shaderUniformsRef.current.push(haloUniforms);
            const haloMesh = new THREE.Mesh(haloGeo, haloMat);
            haloMesh.scale.multiplyScalar(1.08);
            haloMesh.position.copy(mesh.position);
            haloMesh.rotation.copy(mesh.rotation);
            assemblyGroup.add(haloMesh);
          } else {
            // Inactive part: semi-transparent standard material
            const mat = new THREE.MeshStandardMaterial({
              color: partColor,
              roughness: 0.6,
              metalness: 0.2,
              opacity: 0.3,
              transparent: true,
              depthWrite: false,
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(...part.position);
            mesh.rotation.set(
              part.rotation[0] * Math.PI / 180,
              part.rotation[1] * Math.PI / 180,
              part.rotation[2] * Math.PI / 180,
            );
            mesh.userData.partId = part.id;
            assemblyGroup.add(mesh);
          }
        } catch (e) {
          console.warn(`CSG failed for part ${part.name}:`, e);
        }
      }

      // Render join points
      for (const join of assembly.joins) {
        const joinColor = new THREE.Color(colors.joinCyan);
        for (const point of join.points) {
          const joinGeo = new THREE.SphereGeometry(2, 16, 16);
          const joinUniforms = {
            uColor: { value: joinColor },
            uTime: { value: 0 },
          };
          const joinMat = new THREE.ShaderMaterial({
            vertexShader: JOIN_VERTEX,
            fragmentShader: JOIN_FRAGMENT,
            uniforms: joinUniforms,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          shaderUniformsRef.current.push(joinUniforms);
          const joinMesh = new THREE.Mesh(joinGeo, joinMat);
          joinMesh.position.set(...point);
          assemblyGroup.add(joinMesh);
        }
      }

      return;
    }

    // Print view — single part with bed overlay
    if (viewMode === 'print') {
      group.visible = true;
      assemblyGroup.visible = false;

      // Show print bed ghost box
      const state = usePartStore.getState();
      let bed = { x: 256, y: 256, z: 256 };
      if (state.assembly && state.activePartId) {
        const part = state.assembly.parts.find((p) => p.id === state.activePartId);
        if (part) bed = part.printBed;
      }

      const bedGeo = new THREE.BoxGeometry(bed.x, bed.y, bed.z);
      const bedMat = new THREE.MeshBasicMaterial({
        color: colors.bedGhost,
        wireframe: true,
        opacity: 0.15,
        transparent: true,
      });
      const bedMesh = new THREE.Mesh(bedGeo, bedMat);
      bedMesh.position.set(0, bed.y / 2, 0);
      group.add(bedMesh);

      // Check if any shape exceeds bed bounds and warn
      for (const shape of shapes.filter((s) => s.visible)) {
        const geo = buildGeometry(shape);
        geo.computeBoundingBox();
        const bb = geo.boundingBox!;
        const exceeds = bb.max.x - bb.min.x > bed.x || bb.max.y - bb.min.y > bed.y || bb.max.z - bb.min.z > bed.z;

        const isSelected = shape.id === selectedId;

        if (exceeds) {
          // Red warning material
          const mat = new THREE.MeshPhongMaterial({
            color: colors.bedWarn,
            specular: 0x442222,
            shininess: 30,
            opacity: 0.7,
            transparent: true,
          });
          group.add(new THREE.Mesh(geo, mat));
        } else {
          const mat = new THREE.MeshPhongMaterial({
            color: isSelected ? colors.white : operationColors[shape.operation],
            specular: 0x554400,
            shininess: 40,
            opacity: isSelected ? 0.9 : 0.8,
            transparent: isSelected,
          });
          group.add(new THREE.Mesh(geo, mat));
        }
      }

      // Also show CSG result
      try {
        const csgGeo = computeCSG(shapes);
        if (csgGeo) {
          const mat = new THREE.MeshStandardMaterial({
            color: colors.amber,
            roughness: 0.4,
            metalness: 0.3,
          });
          const mesh = new THREE.Mesh(csgGeo, mat);
          // Offset slightly so it doesn't z-fight with individual shapes
          // Actually, just show CSG result only, not both
        }
      } catch (e) {
        // CSG optional in print view
      }

      return;
    }

    // Standard part editing modes (combined / individual / wireframe)
    group.visible = true;
    assemblyGroup.visible = false;

    if (viewMode === 'combined' || viewMode === 'wireframe') {
      try {
        const geo = computeCSG(shapes);
        if (geo) {
          if (viewMode === 'combined') {
            const mat = new THREE.MeshStandardMaterial({
              color: colors.amber,
              roughness: 0.4,
              metalness: 0.3,
            });
            const mesh = new THREE.Mesh(geo, mat);
            group.add(mesh);

            // Edge overlay — amber edges glow with bloom
            const edges = new THREE.EdgesGeometry(geo, 15);
            const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
              color: 0xd4a017,
              opacity: 0.6,
              transparent: true,
            }));
            group.add(line);
          } else {
            const wireMat = new THREE.MeshBasicMaterial({ color: colors.amber, wireframe: true, opacity: 0.6, transparent: true });
            group.add(new THREE.Mesh(geo, wireMat));
          }
        }
      } catch (e) {
        console.warn('CSG computation failed:', e);
      }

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
    } else if (viewMode === 'individual') {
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

    // Initial build
    rebuildScene();

    return unsub;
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

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', position: 'relative' }}
    />
  );
}
