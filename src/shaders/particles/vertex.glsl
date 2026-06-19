#include <common>
#include <shadowmap_pars_vertex>

uniform sampler2D texturePosition;
uniform sampler2D particleDataTexture;
uniform float uPointSize;
uniform vec3 uLightDirection;
uniform vec3 uPalette[5];
uniform vec3 uTint;
uniform float uTintStrength;
uniform float uSaturation;
uniform float uBrightness;

attribute vec2 reference;

varying float vLife;
varying vec3 vColor;
varying vec3 vLightDir;
varying vec3 vViewDir;

vec3 getPaletteColor(float paletteIndex) {
	int index = int(paletteIndex + 0.5);
	if (index == 0) return uPalette[0];
	if (index == 1) return uPalette[1];
	if (index == 2) return uPalette[2];
	if (index == 3) return uPalette[3];
	return uPalette[4];
}

vec3 adjustColor(vec3 color) {
	float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
	color = mix(vec3(luminance), color, uSaturation);
	color = mix(color, color * uTint, uTintStrength);
	return clamp(color + vec3(uBrightness), 0.0, 1.0);
}

void main() {
	vec4 positionInfo = texture2D(texturePosition, reference);
	vec4 particleData = texture2D(particleDataTexture, reference);
	float sizeRandom = mix(0.5, 2.0, particleData.r);
	vLife = positionInfo.w;
	vColor = adjustColor(getPaletteColor(particleData.g));

	vec3 transformed = positionInfo.xyz;
	vec3 transformedNormal = vec3(0.0, 0.0, 1.0);
	vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
	vec4 mvPosition = viewMatrix * worldPosition;

	vLightDir = normalize((viewMatrix * vec4(uLightDirection, 0.0)).xyz);
	vViewDir = normalize(-mvPosition.xyz);

	#include <shadowmap_vertex>

	gl_PointSize = uPointSize * sizeRandom / length(mvPosition.xyz) * smoothstep(0.0, 0.3, vLife);
	gl_Position = projectionMatrix * mvPosition;
}
