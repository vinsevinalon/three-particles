#include ../utils/curl.glsl;

uniform sampler2D textureDefaultPosition;
uniform float uTime;
uniform float uSpeed;
uniform float uDieSpeed;
uniform float uCurlSize;
uniform float uDeltaFrames;
uniform vec3 uDisruptionPosition;
uniform float uDisruptionRadius;
uniform float uDisruptionStrength;
uniform float uDisruptionActive;
uniform vec2 uSpreadBounds;
uniform float uSpreadDepth;
uniform float uSpreadStrength;

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

void main() {
	vec2 uv = gl_FragCoord.xy / resolution.xy;

	vec4 positionInfo = texture2D(texturePosition, uv);
	vec4 defaultPosition = texture2D(textureDefaultPosition, uv);
	vec3 position = positionInfo.xyz;
	float life = positionInfo.a - uDieSpeed * uDeltaFrames;

	if (life < 0.0) {
		position = defaultPosition.xyz;
		life = 0.5 + fract(defaultPosition.w * 21.4131 + uTime);
	} else {
		vec3 flow = curl(position * uCurlSize, uTime, 0.1 + (1.0 - life) * 0.1);

		flow /= length(flow) + 1e-4;

		position += flow * uSpeed * uDeltaFrames;

		vec2 seed = uv * resolution.xy + defaultPosition.xy;
		vec3 spreadTarget = vec3(
			(hash12(seed + 11.17) * 2.0 - 1.0) * uSpreadBounds.x,
			(hash12(seed + 37.41) * 2.0 - 1.0) * uSpreadBounds.y,
			(hash12(seed + 73.73) * 2.0 - 1.0) * uSpreadDepth
		);
		float spreadPull = min(
			uDisruptionActive * uSpreadStrength * uDeltaFrames,
			0.35
		);
		position = mix(position, spreadTarget, spreadPull);

		float disruptionDistance = length(vec3(
			position.xy - uDisruptionPosition.xy,
			(position.z - uDisruptionPosition.z) * 0.25
		));
		float disruption =
			(1.0 - smoothstep(0.0, uDisruptionRadius, disruptionDistance)) *
			uDisruptionActive;

		if (disruption > 0.0) {
			vec3 away = position - uDisruptionPosition;
			away.z *= 0.35;
			away = normalize(away + vec3(1e-4));

			vec3 tangent = normalize(
				vec3(-away.y, away.x, away.z * 0.25) + vec3(1e-4)
			);
			float pulse = sin(uTime * 12.0 + disruptionDistance * 0.35) * 0.5 + 0.5;

			position +=
				(away + tangent * pulse * 0.6) *
				uDisruptionStrength *
				disruption *
				uDeltaFrames;
			life = max(life - disruption * 0.006 * uDeltaFrames, 0.0);
		}
	}

	gl_FragColor = vec4(position, life);
}
