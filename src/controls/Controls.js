import { GUI } from "three/addons/libs/lil-gui.module.min.js";

const STORAGE_KEY = "three-particles-controls:v2";
const OLD_STORAGE_KEYS = ["three-particles-controls:v1"];

const PALETTE_PRESETS = {
	"Cool Depth": {
		palette: ["#ffed1a", "#5ec4ff", "#ff3dbb", "#ff3030", "#a35eff"],
		particleTint: "#ffffff",
		tintStrength: 0,
		saturation: 1,
		brightness: 0,
		shadowColor: "#2f4c52",
		shadowBlurRadius: 2,
		shadowContrast: 3,
		shadowIntensity: 1,
		shadowNormalBias: 0,
		shadowMapSize: 2048,
	},
	"Warm Embers": {
		palette: ["#ffe45c", "#ffb238", "#ff6a3d", "#d93434", "#7b1f3a"],
		particleTint: "#fff0d6",
		tintStrength: 0.16,
		saturation: 1.08,
		brightness: 0,
		shadowColor: "#3a2418",
		shadowBlurRadius: 3,
		shadowContrast: 3.5,
		shadowIntensity: 1.1,
		shadowNormalBias: 0.08,
		shadowMapSize: 2048,
	},
	"High Contrast": {
		palette: ["#fff200", "#00c8ff", "#ff00b8", "#ff2020", "#8b3dff"],
		particleTint: "#ffffff",
		tintStrength: 0,
		saturation: 1.25,
		brightness: 0.02,
		shadowColor: "#08090b",
		shadowBlurRadius: 1,
		shadowContrast: 5,
		shadowIntensity: 1.3,
		shadowNormalBias: 0.2,
		shadowMapSize: 2048,
	},
	"Soft Wash": {
		palette: ["#f6e58d", "#9dd9ff", "#ff9bd5", "#ff8f8f", "#c8a5ff"],
		particleTint: "#eef8ff",
		tintStrength: 0.14,
		saturation: 0.86,
		brightness: 0.04,
		shadowColor: "#4a5560",
		shadowBlurRadius: 6,
		shadowContrast: 1.8,
		shadowIntensity: 0.8,
		shadowNormalBias: 0.08,
		shadowMapSize: 2048,
	},
	Neon: {
		palette: ["#faff00", "#00f0ff", "#ff00f5", "#ff1e56", "#8f00ff"],
		particleTint: "#f7fbff",
		tintStrength: 0.08,
		saturation: 1.35,
		brightness: 0.03,
		shadowColor: "#12001f",
		shadowBlurRadius: 2.5,
		shadowContrast: 4,
		shadowIntensity: 1.2,
		shadowNormalBias: 0.12,
		shadowMapSize: 2048,
	},
};

const PALETTE_KEYS = [
	"palette0",
	"palette1",
	"palette2",
	"palette3",
	"palette4",
];

export default class Controls {
	constructor(three, scene) {
		this.three = three;
		this.scene = scene;
		this.particles = scene.particles;
		this.motionBlur = scene.motionBlur;
		this.tracery = scene.tracery;
		this.background = scene.background;
		this.cameraRig = scene.cameraRig;

		this.#discardOldStorage();

		this.defaults = this.#createDefaults();
		this.values = this.#loadValues(this.defaults);

		this.gui = new GUI({ title: "Particle Controls" });
		this.gui.domElement.classList.add("three-particle-controls");

		this.#isolatePointerEvents();
		this.#build();
		this.#nameFormFields();
		this.#applyAll();
	}

	#createDefaults() {
		const simulation = this.#simulationUniforms();
		const particleUniforms = this.particles.points.material.uniforms;
		const backgroundUniforms = this.background.material.uniforms;
		const palette = particleUniforms.uPalette.value;

		return {
			speed: simulation.uSpeed.value,
			dieSpeed: simulation.uDieSpeed.value,
			curlSize: simulation.uCurlSize.value,
			disruptionRadius: simulation.uDisruptionRadius.value,
			disruptionStrength: simulation.uDisruptionStrength.value,
			spreadStrength: simulation.uSpreadStrength.value,
			spreadDepth: simulation.uSpreadDepth.value,
			spreadScaleX: this.scene.particleSpreadScale.x,
			spreadScaleY: this.scene.particleSpreadScale.y,

			pointSize: particleUniforms.uPointSize.value,
			palettePreset: "Cool Depth",
			palette0: this.#colorToHex(palette[0]),
			palette1: this.#colorToHex(palette[1]),
			palette2: this.#colorToHex(palette[2]),
			palette3: this.#colorToHex(palette[3]),
			palette4: this.#colorToHex(palette[4]),
			particleTint: this.#colorToHex(particleUniforms.uTint.value),
			tintStrength: particleUniforms.uTintStrength.value,
			saturation: particleUniforms.uSaturation.value,
			brightness: particleUniforms.uBrightness.value,
			shadowColor: this.#colorToHex(particleUniforms.shadowColor.value),
			shadowBlurRadius: particleUniforms.shadowBlurRadius.value,
			shadowContrast: particleUniforms.uShadowContrast.value,

			timeScale: this.three.targetTimeScale,
			slowMotionScale: this.three.slowMotionScale,
			paused: false,

			motionBlurMultiplier: this.motionBlur.settings.multiplier,
			motionBlurMaxDistance: this.motionBlur.settings.maxDistance,
			motionBlurLeaning: this.motionBlur.settings.leaning,
			motionBlurTargetFPS: this.motionBlur.settings.targetFPS,

			lightIntensity: this.scene.light.intensity,
			environmentIntensity: this.scene.scene.environmentIntensity,
			shadowIntensity: this.scene.light.shadow.intensity,
			shadowMapSize: this.scene.light.shadow.mapSize.x,
			shadowRadius: this.scene.light.shadow.radius,
			shadowNormalBias: this.scene.light.shadow.normalBias,
			shadowBias: this.scene.light.shadow.bias,

			cameraRigEnabled: this.cameraRig.enabled,
			cameraRigXRange: Math.max(
				Math.abs(this.cameraRig.xLimit[0]),
				Math.abs(this.cameraRig.xLimit[1]),
			),
			cameraRigYRange: this.cameraRig.yLimit
				? Math.max(
						Math.abs(this.cameraRig.yLimit[0]),
						Math.abs(this.cameraRig.yLimit[1]),
					)
				: 0,
			cameraRigSmoothTime: this.cameraRig.smoothTime,

			backgroundTop: this.#colorToHex(backgroundUniforms.uColorTop.value),
			backgroundBottom: this.#colorToHex(backgroundUniforms.uColorBottom.value),

			traceryMaxNodes: this.tracery.maxNodes,
			tracerySpawnInterval: this.tracery.spawnInterval,
			tracerySpread: this.tracery.spread,
			traceryDepth: this.tracery.depth,
			traceryColor: this.#colorToHex(this.tracery.color),
			traceryShowLabels: this.tracery.showLabels,
			traceryLineWidth: this.tracery.lineWidth,
		};
	}

	#discardOldStorage() {
		try {
			for (const key of OLD_STORAGE_KEYS) {
				window.localStorage.removeItem(key);
			}
		} catch {
			// localStorage can be unavailable in private or restricted browser modes.
		}
	}

	#loadValues(defaults) {
		try {
			const raw = window.localStorage.getItem(STORAGE_KEY);
			if (!raw) return { ...defaults };

			const stored = JSON.parse(raw);
			const values = { ...defaults };
			for (const key of Object.keys(defaults)) {
				if (Object.hasOwn(stored, key)) values[key] = stored[key];
			}
			return values;
		} catch {
			return { ...defaults };
		}
	}

	#saveValues() {
		try {
			window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values));
		} catch {
			// localStorage can be unavailable in private or restricted browser modes.
		}
	}

	#simulationUniforms() {
		return this.particles.positionVariable.material.uniforms;
	}

	#particleUniforms() {
		return this.particles.points.material.uniforms;
	}

	#colorToHex(color) {
		return `#${color.getHexString()}`;
	}

	#build() {
		this.#buildSimulationFolder();
		this.#buildAppearanceFolder();
		this.#buildTimeFolder();
		this.#buildMotionBlurFolder();
		this.#buildLightingFolder();
		this.#buildCameraRigFolder();
		this.#buildBackgroundFolder();
		this.#buildTraceryFolder();

		this.gui
			.add(
				{
					reset: () => {
						window.localStorage.removeItem(STORAGE_KEY);
						window.location.reload();
					},
				},
				"reset",
			)
			.name("Reset saved values");
	}

	#buildSimulationFolder() {
		const folder = this.gui.addFolder("Simulation");
		const uniforms = this.#simulationUniforms();

		this.#addNumber(folder, "speed", 0, 5, 0.01, (value) => {
			uniforms.uSpeed.value = value;
		});
		this.#addNumber(folder, "dieSpeed", 0, 0.1, 0.001, (value) => {
			uniforms.uDieSpeed.value = value;
		});
		this.#addNumber(folder, "curlSize", 0.001, 0.1, 0.001, (value) => {
			uniforms.uCurlSize.value = value;
		});
		this.#addNumber(folder, "disruptionRadius", 5, 120, 1, (value) => {
			uniforms.uDisruptionRadius.value = value;
		});
		this.#addNumber(folder, "disruptionStrength", 0, 30, 0.1, (value) => {
			uniforms.uDisruptionStrength.value = value;
		});
		this.#addNumber(folder, "spreadStrength", 0, 0.5, 0.001, (value) => {
			uniforms.uSpreadStrength.value = value;
		});
		this.#addNumber(folder, "spreadDepth", 0, 150, 1, (value) => {
			uniforms.uSpreadDepth.value = value;
		});
		this.#addNumber(folder, "spreadScaleX", 0.1, 1.5, 0.01, () => {
			this.scene.setParticleSpreadScale(
				this.values.spreadScaleX,
				this.values.spreadScaleY,
			);
		});
		this.#addNumber(folder, "spreadScaleY", 0.1, 1.5, 0.01, () => {
			this.scene.setParticleSpreadScale(
				this.values.spreadScaleX,
				this.values.spreadScaleY,
			);
		});
	}

	#buildAppearanceFolder() {
		const folder = this.gui.addFolder("Appearance");

		this.#addOption(
			folder,
			"palettePreset",
			Object.keys(PALETTE_PRESETS),
			(value) => this.#applyPreset(value),
		);
		for (const key of PALETTE_KEYS) {
			this.#addColor(folder, key, () => {
				this.#applyPalette();
			});
		}
		this.#addColor(folder, "particleTint", (value) => {
			this.#particleUniforms().uTint.value.set(value);
		});
		this.#addNumber(folder, "tintStrength", 0, 1, 0.01, (value) => {
			this.#particleUniforms().uTintStrength.value = value;
		});
		this.#addNumber(folder, "saturation", 0, 2, 0.01, (value) => {
			this.#particleUniforms().uSaturation.value = value;
		});
		this.#addNumber(folder, "brightness", -1, 1, 0.01, (value) => {
			this.#particleUniforms().uBrightness.value = value;
		});
		this.#addNumber(folder, "pointSize", 500, 8000, 10, (value) => {
			this.particles.setPointSize(value);
			this.motionBlur.motionMaterial.uniforms.uPointSize.value = value;
		});
		this.#addColor(folder, "shadowColor", (value) => {
			this.#particleUniforms().shadowColor.value.set(value);
		});
		this.#addNumber(folder, "shadowBlurRadius", 0, 12, 0.1, (value) => {
			this.#particleUniforms().shadowBlurRadius.value = value;
		});
		this.#addNumber(folder, "shadowContrast", 0.5, 6, 0.1, (value) => {
			this.#particleUniforms().uShadowContrast.value = value;
		});
	}

	#buildTimeFolder() {
		const folder = this.gui.addFolder("Time");

		this.#addNumber(folder, "timeScale", 0, 2, 0.01, (value) => {
			if (!this.values.paused) this.three.targetTimeScale = value;
		});
		this.#addNumber(folder, "slowMotionScale", 0, 1, 0.01, (value) => {
			this.three.slowMotionScale = value;
		});
		this.#addBoolean(folder, "paused", (value) => {
			this.three.targetTimeScale = value ? 0 : this.values.timeScale;
		});
	}

	#buildMotionBlurFolder() {
		const folder = this.gui.addFolder("Motion Blur");
		const settings = this.motionBlur.settings;

		this.#addNumber(folder, "motionBlurMultiplier", 0, 4, 0.01, (value) => {
			settings.multiplier = value;
		});
		this.#addNumber(folder, "motionBlurMaxDistance", 0, 300, 1, (value) => {
			settings.maxDistance = value;
		});
		this.#addNumber(folder, "motionBlurLeaning", 0, 1, 0.01, (value) => {
			settings.leaning = value;
		});
		this.#addNumber(folder, "motionBlurTargetFPS", 30, 240, 1, (value) => {
			settings.targetFPS = value;
		});
	}

	#buildLightingFolder() {
		const folder = this.gui.addFolder("Lighting");

		this.#addNumber(folder, "lightIntensity", 0, 5, 0.01, (value) => {
			this.scene.light.intensity = value;
		});
		this.#addNumber(folder, "environmentIntensity", 0, 5, 0.01, (value) => {
			this.scene.scene.environmentIntensity = value;
		});
		this.#addNumber(folder, "shadowIntensity", 0, 2, 0.01, (value) => {
			this.scene.light.shadow.intensity = value;
			this.scene.light.shadow.needsUpdate = true;
		});
		this.#addOption(
			folder,
			"shadowMapSize",
			{ "1024": 1024, "2048": 2048, "4096": 4096 },
			(value) => this.scene.setShadowMapSize(value),
		);
		this.#addNumber(folder, "shadowRadius", 0, 25, 0.1, (value) => {
			this.scene.light.shadow.radius = value;
		});
		this.#addNumber(folder, "shadowNormalBias", 0, 2, 0.001, (value) => {
			this.scene.light.shadow.normalBias = value;
		});
		this.#addNumber(folder, "shadowBias", -0.01, 0.01, 0.0001, (value) => {
			this.scene.light.shadow.bias = value;
		});
	}

	#buildCameraRigFolder() {
		const folder = this.gui.addFolder("Camera Rig");

		this.#addBoolean(folder, "cameraRigEnabled", (value) => {
			this.cameraRig.enabled = value;
		});
		this.#addNumber(folder, "cameraRigXRange", 0, 300, 1, (value) => {
			this.cameraRig.setXRange(value);
		});
		this.#addNumber(folder, "cameraRigYRange", 0, 250, 1, (value) => {
			this.cameraRig.setYRange(value);
		});
		this.#addNumber(folder, "cameraRigSmoothTime", 0.02, 1.5, 0.01, (value) => {
			this.cameraRig.smoothTime = value;
		});
	}

	#buildBackgroundFolder() {
		const folder = this.gui.addFolder("Background");

		this.#addColor(folder, "backgroundTop", () => {
			this.background.setColors(
				this.values.backgroundTop,
				this.values.backgroundBottom,
			);
		});
		this.#addColor(folder, "backgroundBottom", () => {
			this.background.setColors(
				this.values.backgroundTop,
				this.values.backgroundBottom,
			);
		});
	}

	#buildTraceryFolder() {
		const folder = this.gui.addFolder("Tracery");

		this.#addNumber(folder, "traceryMaxNodes", 0, 12, 1, (value) => {
			this.tracery.setMaxNodes(value);
		});
		this.#addNumber(folder, "tracerySpawnInterval", 0.05, 2, 0.01, (value) => {
			this.tracery.setSpawnInterval(value);
		});
		this.#addNumber(folder, "tracerySpread", 10, 180, 1, (value) => {
			this.tracery.setSpread(value);
		});
		this.#addNumber(folder, "traceryDepth", 0, 100, 1, (value) => {
			this.tracery.setDepth(value);
		});
		this.#addColor(folder, "traceryColor", (value) => {
			this.tracery.setColor(value);
		});
		this.#addBoolean(folder, "traceryShowLabels", (value) => {
			this.tracery.setShowLabels(value);
		});
		this.#addNumber(folder, "traceryLineWidth", 0.5, 6, 0.1, (value) => {
			this.tracery.setLineWidth(value);
		});
	}

	#addNumber(folder, key, min, max, step, apply) {
		return folder
			.add(this.values, key, min, max, step)
			.onChange((value) => {
				apply(value);
				this.#saveValues();
			});
	}

	#addBoolean(folder, key, apply) {
		return folder.add(this.values, key).onChange((value) => {
			apply(value);
			this.#saveValues();
		});
	}

	#addOption(folder, key, options, apply) {
		return folder.add(this.values, key, options).onChange((value) => {
			apply(value);
			this.#saveValues();
		});
	}

	#addColor(folder, key, apply) {
		return folder.addColor(this.values, key).onChange((value) => {
			apply(value);
			this.#saveValues();
		});
	}

	#applyPreset(name) {
		const preset = PALETTE_PRESETS[name];
		if (!preset) return;

		PALETTE_KEYS.forEach((key, index) => {
			this.values[key] = preset.palette[index];
		});
		Object.assign(this.values, {
			particleTint: preset.particleTint,
			tintStrength: preset.tintStrength,
			saturation: preset.saturation,
			brightness: preset.brightness,
			shadowColor: preset.shadowColor,
			shadowBlurRadius: preset.shadowBlurRadius,
			shadowContrast: preset.shadowContrast,
			shadowIntensity: preset.shadowIntensity,
			shadowNormalBias: preset.shadowNormalBias,
			shadowMapSize: preset.shadowMapSize,
		});

		this.#applyPaletteAndColor();
		this.#applyShadowControls();
		this.#refreshDisplay();
	}

	#applyPalette() {
		this.particles.setPalette(PALETTE_KEYS.map((key) => this.values[key]));
	}

	#applyPaletteAndColor() {
		this.#applyPalette();
		this.particles.setColorAdjustments({
			tint: this.values.particleTint,
			tintStrength: this.values.tintStrength,
			saturation: this.values.saturation,
			brightness: this.values.brightness,
		});
	}

	#applyShadowControls() {
		const uniforms = this.#particleUniforms();
		uniforms.shadowColor.value.set(this.values.shadowColor);
		uniforms.shadowBlurRadius.value = this.values.shadowBlurRadius;
		uniforms.uShadowContrast.value = this.values.shadowContrast;
		this.scene.light.shadow.intensity = this.values.shadowIntensity;
		this.scene.setShadowMapSize(this.values.shadowMapSize);
		this.scene.light.shadow.radius = this.values.shadowRadius;
		this.scene.light.shadow.normalBias = this.values.shadowNormalBias;
		this.scene.light.shadow.bias = this.values.shadowBias;
		this.scene.light.shadow.needsUpdate = true;
	}

	#applyAll() {
		const simulation = this.#simulationUniforms();
		simulation.uSpeed.value = this.values.speed;
		simulation.uDieSpeed.value = this.values.dieSpeed;
		simulation.uCurlSize.value = this.values.curlSize;
		simulation.uDisruptionRadius.value = this.values.disruptionRadius;
		simulation.uDisruptionStrength.value = this.values.disruptionStrength;
		simulation.uSpreadStrength.value = this.values.spreadStrength;
		simulation.uSpreadDepth.value = this.values.spreadDepth;
		this.scene.setParticleSpreadScale(
			this.values.spreadScaleX,
			this.values.spreadScaleY,
		);

		this.particles.setPointSize(this.values.pointSize);
		this.motionBlur.motionMaterial.uniforms.uPointSize.value =
			this.values.pointSize;
		this.#applyPaletteAndColor();
		this.#applyShadowControls();

		this.three.slowMotionScale = this.values.slowMotionScale;
		this.three.targetTimeScale = this.values.paused ? 0 : this.values.timeScale;

		this.motionBlur.settings.multiplier = this.values.motionBlurMultiplier;
		this.motionBlur.settings.maxDistance = this.values.motionBlurMaxDistance;
		this.motionBlur.settings.leaning = this.values.motionBlurLeaning;
		this.motionBlur.settings.targetFPS = this.values.motionBlurTargetFPS;

		this.scene.light.intensity = this.values.lightIntensity;
		this.scene.scene.environmentIntensity = this.values.environmentIntensity;

		this.cameraRig.enabled = this.values.cameraRigEnabled;
		this.cameraRig.setXRange(this.values.cameraRigXRange);
		this.cameraRig.setYRange(this.values.cameraRigYRange);
		this.cameraRig.smoothTime = this.values.cameraRigSmoothTime;

		this.background.setColors(
			this.values.backgroundTop,
			this.values.backgroundBottom,
		);

		this.tracery.setMaxNodes(this.values.traceryMaxNodes);
		this.tracery.setSpawnInterval(this.values.tracerySpawnInterval);
		this.tracery.setSpread(this.values.tracerySpread);
		this.tracery.setDepth(this.values.traceryDepth);
		this.tracery.setColor(this.values.traceryColor);
		this.tracery.setShowLabels(this.values.traceryShowLabels);
		this.tracery.setLineWidth(this.values.traceryLineWidth);
	}

	#refreshDisplay() {
		this.gui.controllersRecursive().forEach((controller) => {
			controller.updateDisplay();
		});
	}

	#nameFormFields() {
		const fields = this.gui.domElement.querySelectorAll("input, select, textarea");

		fields.forEach((field, index) => {
			const controller = field.closest(".controller");
			const label = controller?.querySelector(".name")?.textContent?.trim();
			const name = label || `control-${index}`;
			field.name = `particles-${name.replace(/[^a-z0-9_-]/gi, "-").toLowerCase()}`;
		});
	}

	#isolatePointerEvents() {
		const stop = (event) => event.stopPropagation();
		const element = this.gui.domElement;

		Object.assign(element.style, {
			position: "fixed",
			top: "12px",
			right: "12px",
			zIndex: "60",
			pointerEvents: "auto",
		});

		for (const eventName of [
			"pointerdown",
			"pointermove",
			"mousedown",
			"mousemove",
			"touchstart",
			"click",
			"wheel",
		]) {
			element.addEventListener(eventName, stop);
		}

		element.addEventListener("pointerenter", () => {
			this.three.hoverDisruption.active = false;
		});
	}
}
