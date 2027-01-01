// The dusk sky as a function of direction. The dome draws it and the water mirrors it.
export const SKY = /* glsl */ `
uniform vec3 uSkyStops[4];     // zenith, upper, mid, horizon
uniform vec3 uCloudTint[3];    // shadow, body, lit from below
uniform sampler2D uClouds;
uniform float uSkyDark;
uniform vec4 uSwirl;           // where on the dome (x, z of its direction), turn, radius of the eye; 0 = none
uniform float uCloudTime;
uniform float uCloudNear;      // 0 drops the second layer

vec3 skyGradient(vec3 dir) {
  float up = degrees(asin(clamp(dir.y, -1.0, 1.0)));
  vec3 color = mix(uSkyStops[3], uSkyStops[2], smoothstep(1.0, 7.5, up));
  color = mix(color, uSkyStops[1], smoothstep(5.0, 13.0, up));
  color = mix(color, uSkyStops[0], smoothstep(12.0, 45.0, up));
  // The band above the horizon glows towards the sun and cools away from it.
  float side = dot(normalize(dir.xz + 1e-5), normalize(uSunDir.xz)) * 0.5 + 0.5;
  float band = 1.0 - smoothstep(0.0, 9.0, up);
  color = mix(color, color * mix(vec3(0.80, 0.78, 0.92), vec3(1.12, 1.05, 0.92), side), band);
  return color;
}

/** One layer of painted cloud: how much it covers and how much light it catches. */
vec2 cloudLayer(vec3 dir, float drift, float lift) {
  float up = degrees(asin(clamp(dir.y, 0.0, 1.0)));
  float round = atan(dir.x * uSunDir.z - dir.z * uSunDir.x, dot(dir.xz, uSunDir.xz)) / 3.14159265;
  vec2 uv = vec2(round * 2.0 + drift, pow(up / 90.0, 0.62) * lift);
  vec4 tex = texture2D(uClouds, uv);
  float away = abs(mod(uv.x + 1.0, 2.0) - 1.0);
  // The picture is painted for one evening: its light fades away from the sun. Levelled out here.
  return vec2(tex.a, sqrt(clamp((tex.r - 0.085) / mix(0.66, 0.28, away), 0.0, 1.0)));
}

vec3 skyColor(vec3 dir) {
  vec3 color = skyGradient(dir);
  float up = degrees(asin(clamp(dir.y, -1.0, 1.0)));
  float toSun = max(dot(dir, uSunDir), 0.0);
  vec3 at = dir;
  float eye = 1.0;
  if (uSwirl.w > 0.0) {
    vec3 middle = normalize(vec3(uSwirl.x, 0.75, uSwirl.y));
    float d = acos(clamp(dot(dir, middle), -1.0, 1.0));
    float a = uSwirl.z * exp(-d * 2.2);
    at = dir * cos(a) + cross(middle, dir) * sin(a) + middle * dot(middle, dir) * (1.0 - cos(a));
    eye = smoothstep(uSwirl.w * 0.7, uSwirl.w, d);
  }
  if (at.y > 0.0) {
    float glow = (0.9 + 0.3 * smoothstep(-0.6, 0.9, dot(normalize(at.xz), normalize(uSunDir.xz)))) * (1.0 - 0.6 * smoothstep(18.0, 50.0, up));
    float thin = smoothstep(0.5, 4.0, up) * eye;
    vec2 far = cloudLayer(at, 0.31 + uCloudTime * 0.00083, 1.0);
    vec3 paint = mix(uCloudTint[0], uCloudTint[1], smoothstep(0.05, 0.4, far.y));
    paint = mix(paint, uCloudTint[2], smoothstep(0.55, 0.95, far.y) * glow);
    color = mix(color, paint, far.x * thin * 0.95);
#ifndef SKY_SIMPLE
    if (uCloudNear > 0.5) {
      vec2 close = cloudLayer(at, 0.94 + uCloudTime * 0.0022, 0.8);
      paint = mix(uCloudTint[0] * 0.92, uCloudTint[1], smoothstep(0.15, 0.6, close.y));
      paint = mix(paint, uCloudTint[2] * 1.05, smoothstep(0.55, 0.95, close.y) * glow);
      color = mix(color, paint, close.x * smoothstep(3.0, 12.0, up) * eye * 0.6);
    }
#endif
  }
  color += uSunColor * (pow(toSun, 90.0) * 0.55 + pow(toSun, 14.0) * 0.16);
  return color * (1.0 - 0.75 * uSkyDark);
}
`;
