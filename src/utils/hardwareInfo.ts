export interface HardwareReport {
  cpuCores: string;
  cpuArch: string;
  gpuVendor: string;
  gpuRenderer: string;
  webglVersion: string;
  maxTextureSize: string;
  deviceMemoryGb: string;
  jsHeapSummary: string;
  screenInfo: string;
  colorDepth: string;
  hdrSupport: string;
  networkType: string;
  networkDownlink: string;
  networkRtt: string;
  online: boolean;
  storageQuota: string;
  platform: string;
  timezone: string;
  language: string;
}

export function detectGpuInfo(): {
  vendor: string;
  renderer: string;
  webglVersion: string;
  maxTextureSize: string;
} {
  if (typeof document === 'undefined') {
    return {
      vendor: 'Unavailable',
      renderer: 'Unavailable',
      webglVersion: 'N/A',
      maxTextureSize: 'N/A',
    };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (!gl) {
      return {
        vendor: 'Unavailable',
        renderer: 'WebGL disabled or unsupported',
        webglVersion: 'None',
        maxTextureSize: 'N/A',
      };
    }

    const webglVersion = gl.getParameter(gl.VERSION) || 'WebGL';
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    let vendor = String(gl.getParameter(gl.VENDOR) || 'Unknown');
    let renderer = String(gl.getParameter(gl.RENDERER) || 'Unknown');

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const unmaskedVendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL);
      const unmaskedRenderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      if (unmaskedVendor) vendor = String(unmaskedVendor);
      if (unmaskedRenderer) renderer = String(unmaskedRenderer);
    }

    return {
      vendor,
      renderer,
      webglVersion: String(webglVersion),
      maxTextureSize: maxTex ? `${maxTex} × ${maxTex} px` : 'Unknown',
    };
  } catch {
    return {
      vendor: 'Restricted',
      renderer: 'Blocked by browser privacy settings',
      webglVersion: 'Restricted',
      maxTextureSize: 'N/A',
    };
  }
}

export async function gatherHardwareReport(): Promise<HardwareReport> {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const navExt = nav as unknown as {
    deviceMemory?: number;
    userAgentData?: { platform?: string; architecture?: string };
    connection?: { effectiveType?: string; downlink?: number; rtt?: number };
    storage?: { estimate?: () => Promise<{ usage?: number; quota?: number }> };
  } | null;

  const perfExt = (typeof performance !== 'undefined' ? performance : null) as unknown as {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  } | null;

  const gpu = detectGpuInfo();

  let storageQuota = 'Browser estimate unavailable';
  if (navExt?.storage?.estimate) {
    try {
      const est = await navExt.storage.estimate();
      if (est.quota) {
        const usedMb = ((est.usage ?? 0) / (1024 * 1024)).toFixed(1);
        const quotaGb = (est.quota / (1024 * 1024 * 1024)).toFixed(1);
        storageQuota = `${usedMb} MB used of ${quotaGb} GB browser quota`;
      }
    } catch {
      // ignore
    }
  }

  let jsHeapSummary = 'Restricted by browser';
  if (perfExt?.memory) {
    const usedMb = (perfExt.memory.usedJSHeapSize / (1024 * 1024)).toFixed(0);
    const limitMb = (perfExt.memory.jsHeapSizeLimit / (1024 * 1024)).toFixed(0);
    jsHeapSummary = `${usedMb} MB / ${limitMb} MB JS heap`;
  }

  const hdr =
    typeof window !== 'undefined' && window.matchMedia?.('(dynamic-range: high)').matches
      ? 'HDR capable'
      : 'SDR (standard dynamic range)';

  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
    } catch {
      return 'Local';
    }
  })();

  return {
    cpuCores: nav?.hardwareConcurrency ? `${nav.hardwareConcurrency} logical cores` : 'Unknown',
    cpuArch:
      navExt?.userAgentData?.architecture ||
      (nav?.userAgent.includes('aarch64') || nav?.userAgent.includes('arm') ? 'ARM64 / ARM' : nav?.platform || 'Unknown'),
    gpuVendor: gpu.vendor,
    gpuRenderer: gpu.renderer,
    webglVersion: gpu.webglVersion,
    maxTextureSize: gpu.maxTextureSize,
    deviceMemoryGb: navExt?.deviceMemory ? `${navExt.deviceMemory} GB reported` : 'Restricted by browser',
    jsHeapSummary,
    screenInfo:
      typeof window !== 'undefined'
        ? `${window.screen.width} × ${window.screen.height} (Viewport ${window.innerWidth} × ${window.innerHeight} @ ${window.devicePixelRatio.toFixed(1)}x DPR)`
        : 'Unknown',
    colorDepth: typeof window !== 'undefined' ? `${window.screen.colorDepth}-bit color` : 'Unknown',
    hdrSupport: hdr,
    networkType: navExt?.connection?.effectiveType ? navExt.connection.effectiveType.toUpperCase() : 'Standard',
    networkDownlink: navExt?.connection?.downlink ? `${navExt.connection.downlink} Mbps est.` : 'Unavailable',
    networkRtt: navExt?.connection?.rtt !== undefined ? `${navExt.connection.rtt} ms` : 'Unavailable',
    online: nav?.onLine ?? true,
    storageQuota,
    platform: navExt?.userAgentData?.platform || nav?.platform || 'Web / Android',
    timezone,
    language: nav?.language || 'en-US',
  };
}
