shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
// O mar: ondas claras que andam devagar, e ao longe a cor do céu, para não se ver onde acaba.

uniform vec4 water : source_color = vec4(0.31, 0.72, 0.87, 1.0);
uniform vec4 haze : source_color = vec4(0.8, 0.94, 0.92, 1.0);
uniform float waves = 1.0;
varying vec3 spot;

void vertex() {
	spot = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float ripple(vec2 at, float time) {
	at += 0.35 * sin(at.yx * 1.3 + time * 0.6);
	return sin(at.x * 1.1 + sin(at.y * 0.7 + time * 0.4) * 1.7) * sin(at.y * 2.3 + sin(at.x * 0.9 - time * 0.5) * 1.3);
}

void fragment() {
	float far = distance(spot.xz, CAMERA_POSITION_WORLD.xz);
	float near = 1.0 - smoothstep(25.0, 70.0, far);
	float line = smoothstep(0.86, 0.93, ripple(spot.xz, TIME)) * near * waves;
	float swell = ripple(spot.xz * 0.13, TIME * 0.3) * 0.05 * (1.0 - smoothstep(60.0, 140.0, far)) * waves;
	vec3 color = mix(water.rgb * (1.0 + swell), vec3(1.0), line * 0.45);
	ALBEDO = mix(color, haze.rgb, smoothstep(30.0, 165.0, far));
}
