import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Mousse } from './mousses.data';

export interface MousseScene {
	setColor(color: string): void;
	setRunning(running: boolean): void;
	/** Turns the dessert by an angle in radians. */
	turn(angle: number): void;
	dispose(): void;
}

/** Scene units per millimetre of the model. */
const SCALE = 0.0311;
const BISCUIT_BOTTOM = 0.11;
const MOUSSE_BOTTOM = 0.22;

/** Browser only: a mousse on a biscuit base and a plate, on a transparent background. */
export async function createMousseScene(
	canvas: HTMLCanvasElement,
	{ model, details, detailsColor = '#2a140c', onStone = false, coarse = false }: Mousse,
): Promise<MousseScene> {
	// Loaded first, so a missing model does not leave a WebGL context behind.
	const [mousse, trim] = await Promise.all([
		loadModel(model),
		details ? loadModel(details) : null,
	]);
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	renderer.toneMapping = THREE.NeutralToneMapping;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
	const room = new RoomEnvironment();
	const pmrem = new THREE.PMREMGenerator(renderer);
	const environment = pmrem.fromScene(room, 0.04);
	pmrem.dispose();
	room.dispose();
	scene.environment = environment.texture;
	// Softer fill on the stone, so carved planes and folds stay apart.
	scene.environmentIntensity = onStone ? 0.38 : 0.55;

	const key = new THREE.DirectionalLight('#fff0dc', 2.6);
	key.position.set(-3, 5, 4);
	key.castShadow = true;
	key.shadow.mapSize.set(2048, 2048);
	key.shadow.normalBias = 0.015;
	key.shadow.radius = 6;
	Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6 });
	const rim = new THREE.DirectionalLight('#dfe9ff', 1.1);
	rim.position.set(4, 3, -4);
	scene.add(key, rim);

	const velvet = new THREE.MeshPhysicalMaterial({
		roughness: 0.95,
		sheen: coarse ? 0.35 : 1,
		sheenRoughness: 0.38,
		bumpMap: grainTexture(1),
		bumpScale: coarse ? 3.5 : 1.2,
	});
	const biscuit = new THREE.MeshStandardMaterial({
		color: '#b97a3e',
		roughness: 0.95,
		bumpMap: grainTexture(3),
		bumpScale: 2,
	});
	const trimSpray = new THREE.MeshStandardMaterial({ color: detailsColor, roughness: 0.5 });
	const stone = new THREE.MeshStandardMaterial({
		color: '#cfc4ba',
		roughness: 0.7,
	});
	const china = new THREE.MeshPhysicalMaterial({
		color: '#fbfaf6',
		roughness: 0.22,
		clearcoat: 0.6,
	});

	const add = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
		const mesh = new THREE.Mesh(geometry, material);
		mesh.position.y = y;
		mesh.castShadow = mesh.receiveShadow = true;
		scene.add(mesh);
	};
	add(mousse, velvet, MOUSSE_BOTTOM);
	if (trim) {
		add(trim, trimSpray, MOUSSE_BOTTOM);
	}
	if (onStone) {
		add(stoneGeometry(), stone, MOUSSE_BOTTOM);
	} else {
		add(biscuitGeometry(mousse), biscuit, BISCUIT_BOTTOM);
		add(plateGeometry(), china, 0);
	}

	const controls = new OrbitControls(camera, canvas);
	controls.enableDamping = true;
	controls.enablePan = false;
	// The wheel and vertical swipes belong to the page: there are more rows below.
	controls.enableZoom = false;
	canvas.style.touchAction = 'pan-y';
	// Aims below the dessert, which lifts it clear of the flavor buttons.
	controls.target.set(0, 0.3, 0);
	controls.minPolarAngle = 0.35;
	controls.maxPolarAngle = 1.45;
	controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
	controls.autoRotateSpeed = 0.7;
	controls.addEventListener('start', () => (controls.autoRotate = false));
	camera.position.set(-0.5, 1.25, 1);
	let distance = 7.8;

	if (onStone) {
		// Seen from lower down, and framed by its height: these can be tall.
		mousse.computeBoundingBox();
		const height = mousse.boundingBox?.max.y ?? 1;
		controls.target.y = 0.22 * (1 + height);
		camera.position.set(-0.12, controls.target.y + 0.5, 1);
		distance = 6.5 + height;
	}

	const resize = () => {
		const { clientWidth: width, clientHeight: height } = canvas;

		if (!width || !height) {
			return;
		}

		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		camera.position
			.sub(controls.target)
			.setLength(Math.max(distance, 8.6 / camera.aspect))
			.add(controls.target);
		controls.update();
		renderer.render(scene, camera);
	};
	const resizeObserver = new ResizeObserver(resize);
	resizeObserver.observe(canvas);
	resize();

	return {
		setColor(color) {
			velvet.color.set(color);
			velvet.sheenColor.set(color).lerp(new THREE.Color('#fff'), 0.3);
		},
		setRunning(running) {
			renderer.setAnimationLoop(
				running
					? () => {
							controls.update();
							renderer.render(scene, camera);
						}
					: null,
			);
		},
		turn(angle) {
			controls.autoRotate = false;
			camera.position
				.sub(controls.target)
				.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle)
				.add(controls.target);
		},
		dispose() {
			renderer.setAnimationLoop(null);
			resizeObserver.disconnect();
			controls.dispose();
			scene.traverse((object) => {
				if (object instanceof THREE.Mesh) {
					object.geometry.dispose();
				}
			});
			for (const material of [velvet, biscuit, trimSpray, stone, china]) {
				if ('bumpMap' in material) {
					material.bumpMap?.dispose();
				}
				material.dispose();
			}
			key.dispose();
			environment.dispose();
			renderer.dispose();
		},
	};
}

/** Loads a model, turns it upright and maps the spray grain onto it. */
async function loadModel(url: string): Promise<THREE.BufferGeometry> {
	const isPly = url.endsWith('.ply');
	const source = await (isPly ? new PLYLoader() : new STLLoader()).loadAsync(url);

	// Servers often answer a missing file with a page, which the PLY loader reads as an empty model.
	if (!source.getAttribute('position')?.count) {
		throw new Error(`No model in ${url}`);
	}

	if (!isPly) {
		source.deleteAttribute('normal');
	}

	source.rotateX(-Math.PI / 2);
	source.scale(SCALE, SCALE, SCALE);

	const geometry = isPly ? source.toNonIndexed() : toCreasedNormals(source, 0.6);
	const position = geometry.getAttribute('position');
	const normal = geometry.getAttribute('normal');
	const uv = new Float32Array(position.count * 2);

	// Each triangle takes its UVs from the plane it faces most.
	for (let i = 0; i < position.count; i += 3) {
		let [x, y, z] = [0, 0, 0];

		for (let j = i; j < i + 3; j++) {
			x += Math.abs(normal.getX(j));
			y += Math.abs(normal.getY(j));
			z += Math.abs(normal.getZ(j));
		}

		const facesSide = x >= y && x >= z;
		const facesUp = !facesSide && y >= z;

		for (let j = i; j < i + 3; j++) {
			uv[2 * j] = (facesSide ? position.getZ(j) : position.getX(j)) * 1.5;
			uv[2 * j + 1] = (facesUp ? position.getZ(j) : position.getY(j)) * 1.5;
		}
	}

	geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

	return geometry;
}

/** A thin biscuit slightly larger than the mousse, with rounder corners at the back. */
function biscuitGeometry(mousse: THREE.BufferGeometry): THREE.BufferGeometry {
	mousse.computeBoundingBox();
	const { min, max } = mousse.boundingBox ?? new THREE.Box3();
	const margin = 0.05;
	const [left, right] = [min.x - margin, max.x + margin];
	const [front, back] = [-max.z - margin, -min.z + margin];
	const [small, large] = [0.1, 0.5];

	const shape = new THREE.Shape();
	shape.moveTo(left + small, front);
	shape.lineTo(right - small, front);
	shape.quadraticCurveTo(right, front, right, front + small);
	shape.lineTo(right, back - large);
	shape.quadraticCurveTo(right, back, right - large, back);
	shape.lineTo(left + large, back);
	shape.quadraticCurveTo(left, back, left, back - large);
	shape.lineTo(left, front + small);
	shape.quadraticCurveTo(left, front, left + small, front);

	const geometry = new THREE.ExtrudeGeometry(shape, {
		depth: 0.09,
		bevelEnabled: true,
		bevelSize: 0.02,
		bevelThickness: 0.02,
		bevelSegments: 4,
		curveSegments: 24,
	});

	return geometry.rotateX(-Math.PI / 2);
}

function plateGeometry(): THREE.BufferGeometry {
	const profile = [
		[0, 0],
		[1.5, 0],
		[2.15, 0.1],
		[2.2, 0.13],
		[2.15, 0.14],
		[1.75, 0.09],
		[0, 0.09],
	].map(([x, y]) => new THREE.Vector2(x, y));

	return new THREE.LatheGeometry(profile, 96);
}

/** A disc with rounded rims whose top is at Y = 0. */
function stoneGeometry(): THREE.BufferGeometry {
	const [radius, height, rim] = [1.92, 0.17, 0.05];
	const profile = [new THREE.Vector2(0, -height)];

	for (const [y, from] of [
		[rim - height, -Math.PI / 2],
		[-rim, 0],
	]) {
		for (let step = 0; step <= 6; step++) {
			const angle = from + (step / 6) * (Math.PI / 2);
			profile.push(
				new THREE.Vector2(radius - rim + rim * Math.cos(angle), y + rim * Math.sin(angle)),
			);
		}
	}

	profile.push(new THREE.Vector2(0, 0));

	return new THREE.LatheGeometry(profile, 128);
}

function grainTexture(repeat: number): THREE.DataTexture {
	const size = 256;
	const data = new Uint8Array(size * size * 4);

	for (let i = 0; i < data.length; i += 4) {
		data.fill(120 + Math.random() * 100, i, i + 3);
		data[i + 3] = 255;
	}

	const texture = new THREE.DataTexture(data, size, size);
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
	texture.repeat.set(repeat, repeat);
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearMipmapLinearFilter;
	texture.generateMipmaps = true;
	texture.needsUpdate = true;

	return texture;
}
