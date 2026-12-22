import { useEffect, useState } from 'react';
import type { BatteryStatusInfo, FileNode } from '../../types/os';
import { getAndroidCapabilities, type BridgeCapabilities } from '../../utils/androidBridge';
import { computeUsedStorage, formatBytes } from '../../utils/filesystem';
import { gatherHardwareReport, type HardwareReport } from '../../utils/hardwareInfo';

interface SystemInfoAppProps {
  battery: BatteryStatusInfo;
  files: FileNode[];
}

export function SystemInfoApp({ battery, files }: SystemInfoAppProps) {
  const [caps, setCaps] = useState<BridgeCapabilities | null>(null);
  const [hw, setHw] = useState<HardwareReport | null>(null);

  useEffect(() => {
    getAndroidCapabilities().then(setCaps).catch(() => {});
    gatherHardwareReport().then(setHw).catch(() => {});
  }, []);

  const rows = [
    {
      group: 'Processor & Graphics (Live)',
      items: [
        ['CPU logical cores', hw?.cpuCores ?? 'Detecting...'],
        ['CPU architecture / platform', hw?.cpuArch ?? 'Detecting...'],
        ['GPU renderer (WebGL)', hw?.gpuRenderer ?? 'Detecting...'],
        ['GPU vendor', hw?.gpuVendor ?? 'Detecting...'],
        ['WebGL / Graphics API', hw?.webglVersion ?? 'Detecting...'],
        ['Max GPU texture size', hw?.maxTextureSize ?? 'Detecting...'],
      ],
    },
    {
      group: 'Memory, Display & Storage (Live)',
      items: [
        ['Reported device RAM', hw?.deviceMemoryGb ?? 'Detecting...'],
        ['JS heap usage', hw?.jsHeapSummary ?? 'Detecting...'],
        ['Display resolution', hw?.screenInfo ?? 'Detecting...'],
        ['Color depth / Range', hw ? `${hw.colorDepth} · ${hw.hdrSupport}` : 'Detecting...'],
        ['Browser storage quota', hw?.storageQuota ?? 'Detecting...'],
        ['NEXUS virtual storage', `${formatBytes(computeUsedStorage(files))} used`],
        ['Battery reading', `${battery.level}% ${battery.charging ? '(Charging)' : ''} ${battery.supported ? '' : '(Estimate)'}`],
      ],
    },
    {
      group: 'Target Hardware Profile',
      items: [
        ['Device target', 'Samsung Galaxy Tab A7 Lite (SM-T225)'],
        ['Chipset profile', 'MediaTek Helio P22T (MT8768T · PowerVR GE8320)'],
        ['Physical RAM budget', '3 GB (optimized mode supported)'],
        ['Internal storage profile', '64 GB (expandable microSD via SAF)'],
        ['Root requirement', 'None — official Android APIs only'],
        ['Bridge runtime', caps?.runtimeLabel ?? 'Checking...'],
        ['Freeform windowing', caps?.supportsFreeform ? 'Active' : 'Fallback to split-screen / APK runtime'],
      ],
    },
  ];

  return (
    <div className="h-full overflow-y-auto bg-white p-6 text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <h1 className="text-xl font-semibold">System Information</h1>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Live CPU, GPU, memory, display, network, and Android launcher diagnostics.
      </p>

      <div className="mt-6 space-y-6">
        {rows.map((section) => (
          <div key={section.group}>
            <h2 className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {section.group}
            </h2>
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-white/8 dark:border-white/10">
              {section.items.map(([k, v]) => (
                <div key={k} className="flex flex-wrap justify-between gap-2 px-4 py-2.5 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{k}</span>
                  <span className="max-w-[65%] break-words text-right font-mono font-medium tabular-nums">{v}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
