/**
 * Probes WebGL availability and software renderer status using a temporary canvas,
 * immediately releasing the probe context so it never counts against browser context limits.
 */
export function probeWebGLCapabilities() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: false, renderer: '' };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');

    if (!gl) {
      return { supported: false, isSoftwareGl: false, renderer: '' };
    }

    let renderer = '';
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      renderer = String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '');
    } else {
      renderer = String(gl.getParameter(gl.RENDERER) || '');
    }

    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Microsoft Basic Render Driver/i.test(
      renderer,
    );

    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) {
      loseExt.loseContext();
    }

    return { supported: true, isSoftwareGl, renderer };
  } catch {
    return { supported: false, isSoftwareGl: false, renderer: '' };
  }
}
