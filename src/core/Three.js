import * as THREE from "three";
import WebGLContext from "./WebGLContext";
import Scene from "../scenes/Scene";

class Three {
	constructor(container) {
		this.container = container;
		this.context = null;
		this.clock = new THREE.Clock();
		this.timeScale = 1.0;
		this.targetTimeScale = 1.0;
		this.scaledElapsed = 0;
		this.slowMotionScale = 0.15;
		this.hoverDisruption = {
			active: false,
			ndc: new THREE.Vector2(),
		};
	}

	run() {
		this.context = new WebGLContext(this.container);
		this.context.init();
		this.scene = new Scene();
		this.#animate();
		this.#addResizeListener();
		this.#addSlowMotionListeners();
		this.#addHoverDisruptionListeners();
		this.#setupControls().catch((error) => {
			console.error("Failed to initialize controls:", error);
		});
	}

	#animate() {
		const delta = this.clock.getDelta();

		// Ease the time scale toward its target so slow-mo ramps in/out smoothly.
		const ease = Math.min(delta * 12.0, 1.0);
		this.timeScale += (this.targetTimeScale - this.timeScale) * ease;

		const scaledDelta = delta * this.timeScale;
		this.scaledElapsed += scaledDelta;

		this.scene.animate(scaledDelta, this.scaledElapsed, this.hoverDisruption);
		this.#render(scaledDelta);

		requestAnimationFrame(() => this.#animate());
	}

	#addSlowMotionListeners() {
		const target = this.container ?? window;
		const enterSlowMotion = () => {
			this.targetTimeScale = this.slowMotionScale;
		};
		const exitSlowMotion = () => {
			this.targetTimeScale = 1.0;
		};

		target.addEventListener("pointerdown", enterSlowMotion);
		window.addEventListener("pointerup", exitSlowMotion);
		window.addEventListener("pointercancel", exitSlowMotion);
	}

	#addHoverDisruptionListeners() {
		const canHover = () => {
			if (!window.matchMedia) return true;
			return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
		};

		const updateHover = (event) => {
			if (!canHover() || (event.pointerType && event.pointerType !== "mouse")) {
				this.hoverDisruption.active = false;
				return;
			}

			this.hoverDisruption.active = true;
			this.hoverDisruption.ndc.set(
				(event.clientX / window.innerWidth) * 2 - 1,
				-(event.clientY / window.innerHeight) * 2 + 1,
			);
		};

		const endHover = () => {
			this.hoverDisruption.active = false;
		};

		window.addEventListener("pointermove", updateHover);
		window.addEventListener("pointerout", (event) => {
			if (!event.relatedTarget) endHover();
		});
		window.addEventListener("blur", endHover);
	}

	async #setupControls() {
		if (!import.meta.env.DEV) return;

		await this.#waitForSceneReady();

		const { default: Controls } = await import("../controls/Controls");
		this.controls = new Controls(this, this.scene);
	}

	#waitForSceneReady() {
		return new Promise((resolve) => {
			const check = () => {
				if (
					this.scene?.particles &&
					this.scene?.motionBlur &&
					this.scene?.tracery &&
					this.scene?.background
				) {
					resolve();
					return;
				}

				requestAnimationFrame(check);
			};

			check();
		});
	}

	#render(delta) {
		if (!this.context.renderer) return;
		if (this.scene.composer) {
			this.scene.render(delta);
		} else {
			this.context.renderer.render(this.scene.scene, this.scene.camera);
		}
	}

	#addResizeListener() {
		window.addEventListener("resize", () => this.#onResize());
	}

	#onResize() {
		const { width, height } = this.context.getFullScreenDimensions();
		this.context.onResize(width, height);
		this.scene.onResize(width, height);
	}
}

export default Three;
