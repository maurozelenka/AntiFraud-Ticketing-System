import React, { useEffect, useRef, useState } from "react";

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_base;
uniform sampler2D u_normals;
uniform sampler2D u_depth;
uniform vec2 u_mouse;
uniform vec2 u_light;
uniform float u_mode; // 0 = relit, 1 = normals, 2 = depth

void main() {
  float d0 = texture2D(u_depth, v_uv).r;
  vec2 pUv = clamp(v_uv - u_mouse * (d0 - 0.32) * 0.024, vec2(0.002), vec2(0.998));

  vec3 baseCol = texture2D(u_base, pUv).rgb;
  vec3 nTex = texture2D(u_normals, pUv).rgb;
  float depth = texture2D(u_depth, pUv).r;

  if (u_mode > 1.5) {
    gl_FragColor = vec4(vec3(depth), 1.0);
    return;
  }
  if (u_mode > 0.5) {
    gl_FragColor = vec4(nTex, 1.0);
    return;
  }

  // Decode camera-space 3D surface normals (Nano Banana 3 RGB contract)
  vec3 v = nTex * 2.0 - 1.0;
  vec3 N = normalize(vec3(-v.r, v.g, max(0.12, v.b)));

  // Real-time 3D point light in UV + depth space
  vec3 P = vec3(pUv, depth * 0.34);
  vec3 Lpos = vec3(u_light, 0.62);
  vec3 Lvec = Lpos - P;
  float dist = length(Lvec);
  vec3 L = Lvec / max(dist, 0.0001);
  vec3 V = normalize(vec3(0.5 - pUv.x, 0.5 - pUv.y, 1.4));
  vec3 H = normalize(L + V);

  float atten = 1.0 / (1.0 + 2.6 * dist * dist);
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 52.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  // Foreground object mask from metric depth so diagonal hero light beam shines behind the phone
  float mask = smoothstep(0.06, 0.22, depth);

  vec3 lightTint = vec3(0.62, 0.80, 1.0);
  vec3 lit = baseCol * (0.86 + 0.56 * diff * atten)
           + lightTint * (spec * 0.95 * atten)
           + vec3(0.45, 0.72, 1.0) * (rim * 0.26 * atten);

  gl_FragColor = vec4(lit, mask);
}
`;

export default function HeroRelightPhone() {
  const canvasRef = useRef(null);
  const [viewMode, setViewMode] = useState(0); // 0 = 3D Relit, 1 = Normals, 2 = Depth
  const modeRef = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    modeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
    if (!gl) return undefined;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uBase = gl.getUniformLocation(prog, "u_base");
    const uNormals = gl.getUniformLocation(prog, "u_normals");
    const uDepth = gl.getUniformLocation(prog, "u_depth");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const uLight = gl.getUniformLocation(prog, "u_light");
    const uMode = gl.getUniformLocation(prog, "u_mode");

    let loadedCount = 0;
    let mounted = true;
    let rafId = 0;

    function loadTex(unit, url, uniform) {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([6, 8, 13, 255])
      );
      gl.uniform1i(uniform, unit);

      const img = new Image();
      img.onload = () => {
        if (!mounted) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        loadedCount += 1;
        if (loadedCount === 3) {
          setReady(true);
        }
      };
      img.src = url;
    }

    loadTex(0, "/assets/relight/hero_phone_base.png", uBase);
    loadTex(1, "/assets/relight/hero_phone_normals.png", uNormals);
    loadTex(2, "/assets/relight/hero_phone_depth.png", uDepth);

    let targetMx = 0;
    let targetMy = 0;
    let mx = 0;
    let my = 0;
    let targetLx = 0.68;
    let targetLy = 0.28;
    let lx = 0.68;
    let ly = 0.28;
    let pointerActive = false;

    const handleMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
      pointerActive = true;
      targetLx = Math.max(-0.2, Math.min(1.2, nx));
      targetLy = Math.max(-0.2, Math.min(1.2, ny));
      targetMx = Math.max(-1, Math.min(1, (nx - 0.5) * 2));
      targetMy = Math.max(-1, Math.min(1, (ny - 0.5) * 2));
    };

    const handleLeave = () => {
      pointerActive = false;
    };

    window.addEventListener("pointermove", handleMove);
    canvas.addEventListener("pointerleave", handleLeave);

    const startTime = performance.now();
    const render = (now) => {
      if (!mounted) return;
      const t = (now - startTime) * 0.001;
      if (!pointerActive) {
        targetLx = 0.5 + Math.cos(t * 0.85) * 0.36;
        targetLy = 0.42 + Math.sin(t * 0.65) * 0.24;
        targetMx = Math.cos(t * 0.85) * 0.28;
        targetMy = Math.sin(t * 0.65) * 0.2;
      }
      mx += (targetMx - mx) * 0.09;
      my += (targetMy - my) * 0.09;
      lx += (targetLx - lx) * 0.12;
      ly += (targetLy - ly) * 0.12;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform2f(uLight, lx, ly);
      gl.uniform1f(uMode, modeRef.current);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      mounted = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handleMove);
      canvas.removeEventListener("pointerleave", handleLeave);
    };
  }, []);

  return (
    <div
      style={{
        position: "relative",
        width: "min(440px, 92vw)",
        aspectRatio: "4 / 5",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <canvas
        ref={canvasRef}
        width={960}
        height={1200}
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "24px",
          display: "block",
          opacity: ready ? 1 : 0,
          transition: "opacity 0.5s ease",
        }}
      />

      {ready && (
        <div
          style={{
            position: "absolute",
            bottom: "12px",
            display: "inline-flex",
            gap: "6px",
            padding: "4px",
            borderRadius: "999px",
            background: "rgba(8, 11, 18, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.22)",
            backdropFilter: "blur(8px)",
          }}
        >
          {[
            { id: 0, label: "3D Relight" },
            { id: 1, label: "Normales 3D" },
            { id: 2, label: "Profundidad" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              style={{
                border: "none",
                borderRadius: "999px",
                padding: "4px 11px",
                fontSize: "11px",
                fontWeight: 600,
                fontFamily: "inherit",
                cursor: "pointer",
                background: viewMode === m.id ? "#F4F7FB" : "transparent",
                color: viewMode === m.id ? "#06080D" : "#94A3B8",
                transition: "all 0.18s ease",
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
