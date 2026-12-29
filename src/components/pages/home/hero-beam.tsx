import { useEffect, useRef, useState } from 'react';

import { cn } from '@/utils/utils';

/*
  Volumetric light rays rising from an origin below the panel, in brand
  orange, drawn by a WebGL2 fragment shader modeled on React Bits'
  LightRays (David Haz, MIT + Commons Clause).

  One pass draws the whole fan: a cone of shimmering rays around an aim
  axis, a glow pooled at the source, and haze drifting through the beam.
  The ray color is brand orange; light stock multiplies the canvas onto
  the paper and dark stock emits it, the same blend the CSS fan used.

  The panel is decorative: it never takes pointer events. Cursor motion
  is tracked on the window so the fan can lean toward the pointer and a
  click inside the panel can send a pulse through the rays.

  Under prefers-reduced-motion the shader paints one static frame and
  the loop stays parked, matching the global rule that flattens CSS
  animation.
*/

const GRAIN =
	"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23g)'/%3E%3C/svg%3E\")";

/* React Bits LightRays defaults, origin excepted (bottom-center, to match
   the hero's fan). Distortion stays 0 so the columns don't wave.
   Atmosphere stays 0. Hue follows the old --beam-ray stops. */
const SETTINGS = {
	speed: 1,
	spread: 0.5,
	length: 1.28,
	density: 1,
	sharpness: 0.35,
	glow: 0,
	haze: 0.25,
	atmosphere: 0,
	fade: 1.5,
	saturation: 1,
	influence: 0.1,
	distortion: 0,
	maxRatio: 2
};

/* The source sits a fifth below the panel and the rays travel up, like the
   fan the shader replaced. */
const ORIGIN = { anchor: [0.5, 1.2], dir: [0, -1] };

/* Same stops as the CSS fan on main: primary, orange-light, orange-muted. */
const BRAND_FALLBACK = [0.945, 0.353, 0.141];
const BRAND_MID_FALLBACK = [0.945, 0.545, 0.243];
const BRAND_FAR_FALLBACK = [0.953, 0.776, 0.655];

const PIXEL_BUDGET = 2.4e6;
const MAX_PULSES = 4;

const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uScale;
uniform float uTime;
uniform vec2 uSource;
uniform vec2 uAim;
uniform float uReach;
uniform vec3 uColor;
uniform vec3 uColorMid;
uniform vec3 uColorFar;
uniform float uSpread;
uniform float uLength;
uniform float uFade;
uniform float uSaturation;
uniform float uDistortion;
uniform float uDensity;
uniform float uSharpness;
uniform float uGlow;
uniform float uHaze;
uniform float uAtmosphere;
uniform float uIntensity;
uniform vec4 uShadow;
uniform vec4 uPulses[${MAX_PULSES}];
uniform vec2 uIntro;
uniform float uLight;
uniform float uOpacity;
out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), w.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), w.x), w.y);
}

float shape(float strength, float width) {
  float edge = max(mix(0.5, 0.08, uSharpness), width);
  return mix(strength, smoothstep(0.62 - edge, 0.62 + edge, strength), uSharpness);
}

void main() {
  vec2 coord = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uScale;
  vec2 delta = coord - uSource;
  float distance = length(delta);
  vec2 dir = delta / max(distance, 1e-4);
  float cosAngle = dot(dir, uAim);
  float angle = cosAngle + uDistortion * sin(uTime * 2.0 + distance * 0.02) * 0.2;
  float slope = fwidth(angle);
  float depth = distance / uReach;

  float source = exp(-depth * depth * 9.0) * 0.9 + exp(-depth * 3.2) * 0.25;
  float glowLight = uGlow * source * smoothstep(-0.2, 0.6, cosAngle);
  float spread = pow(max(angle, 0.0), 1.0 / uSpread);
  float lengthFalloff = clamp(1.0 - distance / (uReach * uLength), 0.0, 1.0);
  float fadeFalloff = clamp(1.0 - distance / (uReach * uFade), 0.15, 1.0);
  float envelope = spread * lengthFalloff * fadeFalloff;
  float reveal = uIntensity * uIntro.y * (1.0 - smoothstep(uIntro.x - 0.35, uIntro.x, depth));
  if ((envelope * 1.6 + glowLight) * reveal < 0.0015) {
    fragColor = vec4(0.0);
    return;
  }

  float phaseA = angle * 36.2214 * uDensity + uTime * 1.5;
  float phaseB = -angle * 21.11349 * uDensity + uTime * 1.5;
  float phaseC = angle * 22.3991 * uDensity + uTime * 1.1;
  float phaseD = -angle * 18.0234 * uDensity + uTime * 1.1;
  float strengthA = clamp(0.75 + 0.15 * sin(phaseA) + 0.2 * cos(phaseB), 0.0, 1.0);
  float strengthB = clamp(0.75 + 0.15 * sin(phaseC) + 0.2 * cos(phaseD), 0.0, 1.0);
  float widthA = abs(0.15 * 36.2214 * cos(phaseA) + 0.2 * 21.11349 * sin(phaseB)) * uDensity * slope;
  float widthB = abs(0.15 * 22.3991 * cos(phaseC) + 0.2 * 18.0234 * sin(phaseD)) * uDensity * slope;
  float rayLight = envelope * (0.5 * shape(strengthA, widthA) + 0.4 * shape(strengthB, widthB));

  if (uHaze > 0.0) {
    float around = atan(uAim.x * dir.y - uAim.y * dir.x, cosAngle);
    vec2 drift = vec2(around * 2.2 + uTime * 0.035, depth * 2.6 - uTime * 0.11);
    float fog = 0.65 * valueNoise(drift * vec2(3.0, 1.0)) + 0.35 * valueNoise(drift * vec2(7.0, 2.3) + 4.1);
    rayLight *= mix(1.0, 0.25 + 1.2 * fog, uHaze);
  }

  if (uShadow.z > 0.0) {
    vec2 toCursor = uShadow.xy - uSource;
    float cursorDistance = length(toCursor);
    float along = dot(delta, toCursor) / max(cursorDistance * cursorDistance, 1e-4);
    float side = abs(delta.x * toCursor.y - delta.y * toCursor.x) / max(cursorDistance, 1e-4);
    float trail = max(along - 1.0, 0.0);
    float width = uShadow.w * along + 0.22 * trail * cursorDistance;
    float behind = smoothstep(0.97, 1.25, along) * exp(-trail * 1.1);
    float shade = (1.0 - smoothstep(width * 0.3, width * 1.6, side)) * behind;
    rayLight *= 1.0 - uShadow.z * 0.62 * shade;
  }

  float boost = 0.0;
  for (int i = 0; i < ${MAX_PULSES}; i++) {
    vec4 wave = uPulses[i];
    if (wave.z <= 0.0) continue;
    float x = (depth - wave.x) / wave.y;
    boost += wave.z * exp(-x * x);
  }
  float light = (rayLight * (1.0 + boost) + glowLight) * reveal;

  /* Palette along the ray matches --beam-ray on main: primary at the
     source, orange-light through the middle, orange-muted at the tips.
     Dark stock mixes 14% white into the core (color-mix 86% / #fff). */
  vec3 core = mix(mix(uColor, vec3(1.0), 0.14), uColor, uLight);
  vec3 hue = mix(core, uColorMid, smoothstep(0.12, 0.46, depth));
  hue = mix(hue, uColorFar, smoothstep(0.55, 0.95, depth));

  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  float level = light < 0.75 ? light : 0.75 + 0.25 * (1.0 - exp(-(light - 0.75) / 0.25));
  float alpha = level * uOpacity;
  fragColor = vec4(clamp(hue * alpha + grain, 0.0, 1.0), alpha);
}`;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const parseColor = (value: string): number[] | null => {
	const text = String(value || '').trim();
	const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
	if (hex) {
		const full = hex[1].length === 3 ? hex[1].replace(/./g, (digit) => digit + digit) : hex[1];
		return [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16) / 255);
	}
	const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);
	if (rgb) return [rgb[1], rgb[2], rgb[3]].map((channel) => clamp(parseFloat(channel) / 255, 0, 1));
	return null;
};

interface Program {
	program: WebGLProgram;
	uniforms: Record<string, WebGLUniformLocation | null>;
}

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
	const shader = gl.createShader(type);
	if (!shader) return null;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		console.error(gl.getShaderInfoLog(shader));
		gl.deleteShader(shader);
		return null;
	}
	return shader;
};

const link = (gl: WebGL2RenderingContext): Program | null => {
	const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
	const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
	const program = vertex && fragment ? gl.createProgram() : null;
	if (!vertex || !fragment || !program) {
		if (vertex) gl.deleteShader(vertex);
		if (fragment) gl.deleteShader(fragment);
		return null;
	}
	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.linkProgram(program);
	gl.deleteShader(vertex);
	gl.deleteShader(fragment);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		console.error(gl.getProgramInfoLog(program));
		gl.deleteProgram(program);
		return null;
	}
	const uniforms: Program['uniforms'] = {};
	const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
	for (let index = 0; index < count; index++) {
		const info = gl.getActiveUniform(program, index);
		if (info) uniforms[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(program, info.name);
	}
	return { program, uniforms };
};

const smoother = (t: number) => {
	const x = clamp(t, 0, 1);
	return x * x * x * (x * (x * 6 - 15) + 10);
};

export function HeroBeam({ className }: { className?: string }) {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [generation, setGeneration] = useState(0);

	useEffect(() => {
		const container = containerRef.current;
		const canvas = canvasRef.current;
		if (!container || !canvas) return;

		const gl = canvas.getContext('webgl2', {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			depth: false,
			stencil: false,
			powerPreference: 'high-performance'
		});
		const shader = gl ? link(gl) : null;
		/* No WebGL2 or no shader: the panel keeps its background, haze and
		   grain, and the rays simply do not draw. */
		if (!gl || !shader) return;

		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const theme = {
			light: true,
			color: [...BRAND_FALLBACK],
			mid: [...BRAND_MID_FALLBACK],
			far: [...BRAND_FAR_FALLBACK]
		};
		const vao = gl.createVertexArray();
		const size = { width: 1, height: 1, ratio: 1 };
		const pointer = { x: 0.5, y: 0.5, inside: false, seen: false };
		const aim = { x: 0.5, y: 0.5 };
		const shade = { x: 0.5, y: 0.5, presence: 0 };
		const pulses: { age: number }[] = [];
		const pulseData = new Float32Array(MAX_PULSES * 4);
		let time = 0;
		let opening = !reduced && generation === 0 ? 0 : 1;
		let raf = 0;
		let last = 0;
		let visible = true;
		let pageVisible = document.visibilityState !== 'hidden';
		let lost = false;

		const readTheme = () => {
			const root = document.documentElement;
			const css = getComputedStyle(root);
			theme.light = !root.classList.contains('dark');
			const primary = parseColor(css.getPropertyValue('--color-orange-primary'));
			const mid = parseColor(css.getPropertyValue('--color-orange-light'));
			const far = parseColor(css.getPropertyValue('--color-orange-muted'));
			if (primary) theme.color = primary;
			if (mid) theme.mid = mid;
			if (far) theme.far = far;
		};
		readTheme();

		let resizePending = false;
		const applyResize = () => {
			const rect = container.getBoundingClientRect();
			const cssWidth = Math.max(1, rect.width);
			const cssHeight = Math.max(1, rect.height);
			const detail = SETTINGS.density * (0.35 + 0.65 * SETTINGS.sharpness);
			const sampling = clamp(0.35 + 0.3 * detail, 0.5, 2);
			const ratio = Math.min(
				window.devicePixelRatio || 1,
				SETTINGS.maxRatio,
				sampling,
				Math.sqrt(PIXEL_BUDGET / (cssWidth * cssHeight))
			);
			const width = Math.max(1, Math.round(cssWidth * ratio));
			const height = Math.max(1, Math.round(cssHeight * ratio));
			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}
			size.width = cssWidth;
			size.height = cssHeight;
			size.ratio = width / cssWidth;
		};

		const resize = () => {
			resizePending = true;
			wake();
		};

		const frame = (now: number) => {
			raf = 0;
			if (resizePending) {
				resizePending = false;
				applyResize();
			}
			if (lost) return;
			const dt = clamp((now - last) / 1000 || 0, 0, 0.05);
			last = Math.max(last, now);
			/* Reduced motion freezes the clock: one static frame per wake. */
			if (!reduced) time += dt * SETTINGS.speed;
			if (opening < 1) opening = Math.min(1, opening + dt / 1.8);

			if (!reduced) {
				const steer = 1 - Math.exp(-dt / 0.2);
				const aimX = pointer.seen ? pointer.x : 0.5;
				const aimY = pointer.seen ? pointer.y : 0.5;
				aim.x += (aimX - aim.x) * steer;
				aim.y += (aimY - aim.y) * steer;
				const glide = 1 - Math.exp(-dt / 0.08);
				shade.x += (pointer.x - shade.x) * glide;
				shade.y += (pointer.y - shade.y) * glide;
				shade.presence +=
					((pointer.inside ? 1 : 0) - shade.presence) *
					(1 - Math.exp(-dt / (pointer.inside ? 0.25 : 0.5)));

				for (let index = pulses.length - 1; index >= 0; index--) {
					pulses[index].age += dt;
					if (pulses[index].age >= 2) pulses.splice(index, 1);
				}
				pulseData.fill(0);
				pulses.forEach((pulse, index) => {
					const t = pulse.age;
					pulseData[index * 4] = 0.05 + t * 1.05;
					pulseData[index * 4 + 1] = 0.14 + t * 0.14;
					pulseData[index * 4 + 2] = 0.9 * smoother(t / 0.15) * (1 - smoother(t / 2));
				});
			}

			const width = size.width;
			const height = size.height;
			const sourceX = ORIGIN.anchor[0] * width;
			const sourceY = ORIGIN.anchor[1] * height;
			let dirX = ORIGIN.dir[0];
			let dirY = ORIGIN.dir[1];
			if (pointer.seen && SETTINGS.influence > 0) {
				const mx = aim.x * width - sourceX;
				const my = aim.y * height - sourceY;
				const ml = Math.hypot(mx, my) || 1;
				const bx = dirX + (mx / ml - dirX) * SETTINGS.influence;
				const by = dirY + (my / ml - dirY) * SETTINGS.influence;
				const bl = Math.hypot(bx, by) || 1;
				dirX = bx / bl;
				dirY = by / bl;
			}
			const eased = 1 - Math.pow(1 - opening, 3);

			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);
			// biome-ignore lint/correctness/useHookAtTopLevel: WebGL method, not a React hook.
			gl.useProgram(shader.program);
			gl.bindVertexArray(vao);
			const u = shader.uniforms;
			gl.uniform2f(u.uResolution, canvas.width, canvas.height);
			gl.uniform1f(u.uScale, size.ratio);
			gl.uniform1f(u.uTime, time);
			gl.uniform2f(u.uSource, sourceX, sourceY);
			gl.uniform2f(u.uAim, dirX, dirY);
			/* Vertical reach: the hero is wide and short, so max(width,height)
			   made length: 3 cover three panel-widths — the columns never
			   tapered before the top edge. */
			gl.uniform1f(u.uReach, height);
			gl.uniform3f(u.uColor, theme.color[0], theme.color[1], theme.color[2]);
			gl.uniform3f(u.uColorMid, theme.mid[0], theme.mid[1], theme.mid[2]);
			gl.uniform3f(u.uColorFar, theme.far[0], theme.far[1], theme.far[2]);
			gl.uniform1f(u.uSpread, SETTINGS.spread);
			gl.uniform1f(u.uLength, SETTINGS.length);
			gl.uniform1f(u.uFade, SETTINGS.fade);
			gl.uniform1f(u.uSaturation, SETTINGS.saturation);
			gl.uniform1f(u.uDistortion, SETTINGS.distortion);
			/* Light stock multiplies onto paper, so the same energy reads
			   thinner than on dark. Match the old --beam-density 1.25 bump. */
			gl.uniform1f(u.uDensity, SETTINGS.density * (theme.light ? 1.25 : 1));
			gl.uniform1f(u.uSharpness, SETTINGS.sharpness);
			gl.uniform1f(u.uGlow, SETTINGS.glow);
			gl.uniform1f(u.uHaze, SETTINGS.haze);
			gl.uniform1f(u.uAtmosphere, SETTINGS.atmosphere);
			gl.uniform1f(u.uIntensity, theme.light ? 1.4 : 1);
			gl.uniform4f(u.uShadow, shade.x * width, shade.y * height, shade.presence, 16);
			gl.uniform4fv(u.uPulses, pulseData);
			gl.uniform2f(u.uIntro, eased * 2.6, smoother(opening / 0.5));
			gl.uniform1f(u.uLight, theme.light ? 1 : 0);
			gl.uniform1f(u.uOpacity, 1);
			gl.drawArrays(gl.TRIANGLES, 0, 3);

			const settling =
				Math.abs(aim.x - (pointer.seen ? pointer.x : 0.5)) > 1e-4 ||
				Math.abs(aim.y - (pointer.seen ? pointer.y : 0.5)) > 1e-4 ||
				(shade.presence > 1e-3 &&
					Math.abs(shade.x - pointer.x) + Math.abs(shade.y - pointer.y) > 1e-4) ||
				Math.abs((pointer.inside ? 1 : 0) - shade.presence) > 1e-3 ||
				pulses.length > 0;
			const busy = !reduced && (SETTINGS.speed > 0 || opening < 1 || settling);
			if (busy && visible && pageVisible) raf = requestAnimationFrame(frame);
		};

		const wake = () => {
			if (raf || lost || !visible || !pageVisible) return;
			last = performance.now();
			raf = requestAnimationFrame(frame);
		};

		const locate = (event: PointerEvent) => {
			const rect = container.getBoundingClientRect();
			return {
				x: (event.clientX - rect.left) / Math.max(1, rect.width),
				y: (event.clientY - rect.top) / Math.max(1, rect.height),
				inside:
					event.clientX >= rect.left &&
					event.clientX <= rect.right &&
					event.clientY >= rect.top &&
					event.clientY <= rect.bottom
			};
		};

		/* The scrim and the mark sit above the fan, so pointer events never
		   reach it. Track the window and test the panel's bounds instead. */
		const onPointerMove = (event: PointerEvent) => {
			const spot = locate(event);
			if (!pointer.inside && spot.inside) {
				shade.x = spot.x;
				shade.y = spot.y;
			}
			pointer.x = spot.x;
			pointer.y = spot.y;
			pointer.inside = spot.inside;
			pointer.seen = true;
			wake();
		};
		const onPointerDown = (event: PointerEvent) => {
			const spot = locate(event);
			if (!spot.inside) return;
			pulses.push({ age: 0 });
			if (pulses.length > MAX_PULSES) pulses.shift();
			wake();
		};
		const onLeave = () => {
			pointer.inside = false;
			wake();
		};
		const onPointerUp = (event: PointerEvent) => {
			if (event.pointerType !== 'mouse') onLeave();
		};
		if (!reduced) {
			window.addEventListener('pointermove', onPointerMove, { passive: true });
			window.addEventListener('pointerdown', onPointerDown, { passive: true });
			window.addEventListener('pointerup', onPointerUp, { passive: true });
			window.addEventListener('pointercancel', onPointerUp, { passive: true });
			document.documentElement.addEventListener('pointerleave', onLeave);
		}

		const onLost = (event: Event) => {
			event.preventDefault();
			lost = true;
			cancelAnimationFrame(raf);
			raf = 0;
		};
		const onRestored = () => setGeneration((value) => value + 1);
		canvas.addEventListener('webglcontextlost', onLost);
		canvas.addEventListener('webglcontextrestored', onRestored);

		const resizeObserver = new ResizeObserver(() => {
			resize();
			wake();
		});
		resizeObserver.observe(container);

		const intersection = new IntersectionObserver((entries) => {
			visible = entries.some((entry) => entry.isIntersecting);
			wake();
		});
		intersection.observe(container);

		const onVisibility = () => {
			pageVisible = document.visibilityState !== 'hidden';
			wake();
		};
		document.addEventListener('visibilitychange', onVisibility);

		const onThemeChange = () => {
			readTheme();
			wake();
		};
		const themeObserver = new MutationObserver(onThemeChange);
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class']
		});

		resize();
		wake();

		return () => {
			cancelAnimationFrame(raf);
			resizeObserver.disconnect();
			intersection.disconnect();
			themeObserver.disconnect();
			if (!reduced) {
				window.removeEventListener('pointermove', onPointerMove);
				window.removeEventListener('pointerdown', onPointerDown);
				window.removeEventListener('pointerup', onPointerUp);
				window.removeEventListener('pointercancel', onPointerUp);
				document.documentElement.removeEventListener('pointerleave', onLeave);
			}
			document.removeEventListener('visibilitychange', onVisibility);
			canvas.removeEventListener('webglcontextlost', onLost);
			canvas.removeEventListener('webglcontextrestored', onRestored);
			if (!gl.isContextLost()) {
				gl.deleteVertexArray(vao);
				gl.deleteProgram(shader.program);
			}
		};
	}, [generation]);

	return (
		<div
			ref={containerRef}
			aria-hidden="true"
			className={cn(
				'pointer-events-none absolute inset-0 overflow-hidden bg-background',
				className
			)}
		>
			<canvas
				ref={canvasRef}
				className="absolute inset-0 block h-full w-full [mix-blend-mode:var(--beam-blend)]"
			/>

			{/* Side and top fade only. No radial haze — it read as a halo
			    where the columns meet. */}
			<div
				className="absolute inset-0"
				style={{
					background:
						'linear-gradient(to right, hsl(var(--background)) 0%, transparent 7%, transparent 93%, hsl(var(--background)) 100%), linear-gradient(to top, transparent 0%, transparent 48%, hsl(var(--background) / 0.45) 70%, hsl(var(--background) / 0.88) 88%, hsl(var(--background)) 100%)'
				}}
			/>

			{/* Film grain over the whole panel, so the gradients read as light on
			    stock rather than as flat CSS. */}
			<div
				className="absolute inset-0 opacity-[0.11] mix-blend-multiply dark:mix-blend-screen"
				style={{ backgroundImage: GRAIN, backgroundSize: '180px 180px' }}
			/>
		</div>
	);
}
