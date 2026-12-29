shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
// O que está ao longe: mais claro em cima do que em baixo, e a desfazer-se na cor do céu com a distância ou junto ao horizonte.

uniform vec4 tint : source_color = vec4(1.0);
uniform vec4 shade : source_color = vec4(0.5, 0.5, 0.5, 1.0);
uniform vec4 haze : source_color = vec4(0.8, 0.94, 0.92, 1.0);
uniform float ridge = 0.0; // com mais do que 0, a altura até onde os montes se desfazem no céu
varying vec3 spot;
varying float up;

void vertex() {
	spot = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	up = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz).y;
}

void fragment() {
	if (ridge > 0.0) {
		ALBEDO = mix(haze.rgb, tint.rgb, smoothstep(0.0, ridge, spot.y));
	} else {
		float far = distance(spot.xz, CAMERA_POSITION_WORLD.xz);
		ALBEDO = mix(mix(shade.rgb, tint.rgb, smoothstep(-0.2, 0.95, up)), haze.rgb, smoothstep(30.0, 140.0, far));
	}
}
