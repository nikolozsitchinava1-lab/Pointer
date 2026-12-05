import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import gestureControlTemplate from '../python/gesture_control.py?raw';
import macReceiverTemplate from '../python/mac_receiver.py?raw';
import requirementsTemplate from '../python/requirements.txt?raw';
import readmeTemplate from '../python/README.md?raw';
import { DEFAULT_CONFIG, GestureConfig, GESTURE_SPECS } from './types/gesture';
import { applyConfigToPython } from './utils/configGenerator';
import { createZipBlob, triggerFileDownload } from './utils/zip';
import { GestureSandbox } from './components/GestureSandbox';
import { ConfigPanel } from './components/ConfigPanel';
import { CodeViewer, ProjectFile, SetupGuide } from './components/CodeAndSetupView';

type ActiveTab = 'sandbox' | 'source' | 'setup';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('sandbox');
  const [config, setConfig] = useState<GestureConfig>(DEFAULT_CONFIG);

  const customizedGestureScript = useMemo(
    () => applyConfigToPython(gestureControlTemplate, config),
    [config]
  );

  const projectFiles: ProjectFile[] = useMemo(
    () => [
      {
        id: 'gesture_control.py',
        label: 'gesture_control.py',
        description: 'Main Python 3 webcam + MediaPipe Hands controller with your live CONFIG baked in',
        content: customizedGestureScript,
      },
      {
        id: 'mac_receiver.py',
        label: 'mac_receiver.py',
        description: 'Lightweight macOS UDP receiver using Quartz / PyAutoGUI for Windows-to-Mac mode',
        content: macReceiverTemplate,
      },
      {
        id: 'requirements.txt',
        label: 'requirements.txt',
        description: 'Pinned Python dependencies (opencv-python, mediapipe, pyautogui, pyobjc-framework-Quartz)',
        content: requirementsTemplate,
      },
      {
        id: 'README.md',
        label: 'README.md',
        description: 'Step-by-step setup, macOS permissions, Windows-to-Mac bridge, and .exe build guide',
        content: readmeTemplate,
      },
    ],
    [customizedGestureScript]
  );

  const handleDownloadZip = () => {
    const zipBlob = createZipBlob(
      projectFiles.map((f) => ({ name: f.id, content: f.content }))
    );
    triggerFileDownload('airpointer-gesture-mac.zip', zipBlob);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('sandbox')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            AirPointer Studio
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('sandbox')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'sandbox'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Calibration Sandbox
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('source')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'source'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Python Source
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('setup')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'setup'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Setup Guide
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Package</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-6 py-6 space-y-6">
        {/* Clean Editorial Intro */}
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              Hand Gesture Mac Controller
            </h1>
            <p className="text-sm text-slate-600">
              Python 3, OpenCV, MediaPipe Hands, and PyAutoGUI / Quartz mouse control. Tune your comfort zone, smoothing, and pinch thresholds here, then download the ready-to-run package.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Python 3.9–3.12</span>
            <span aria-hidden="true">·</span>
            <span>OpenCV + MediaPipe</span>
            <span aria-hidden="true">·</span>
            <span>{config.TARGET_MODE === 'remote_mac' ? 'Windows → Mac Mode' : 'Local Mac / PC Mode'}</span>
          </div>
        </section>

        {activeTab === 'sandbox' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
            <div className="xl:col-span-8 space-y-6">
              <GestureSandbox config={config} />

              {/* Gesture Reference Table */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <h2 className="text-xs font-semibold text-slate-900">
                    Gesture Mapping Specification
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-500">
                        <th className="px-4 py-2.5 font-medium">Gesture</th>
                        <th className="px-4 py-2.5 font-medium">Hand Pose</th>
                        <th className="px-4 py-2.5 font-medium">Desktop Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {GESTURE_SPECS.map((spec) => (
                        <tr key={spec.id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                            {spec.name}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{spec.trigger}</td>
                          <td className="px-4 py-2.5 text-slate-600">{spec.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="xl:col-span-4">
              <ConfigPanel config={config} onChange={setConfig} />
            </div>
          </div>
        )}

        {activeTab === 'source' && <CodeViewer files={projectFiles} />}

        {activeTab === 'setup' && (
          <SetupGuide config={config} onDownloadZip={handleDownloadZip} />
        )}
      </main>
    </div>
  );
}
