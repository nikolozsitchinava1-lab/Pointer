import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import gestureControlTemplate from '../python/gesture_control.py?raw';
import requirementsTemplate from '../python/requirements.txt?raw';
import runWindowsBatTemplate from '../python/run_windows.bat?raw';
import buildExeBatTemplate from '../python/build_exe.bat?raw';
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
        description: 'Main Windows Python 3 webcam + MediaPipe Hands mouse controller with your live CONFIG',
        content: customizedGestureScript,
      },
      {
        id: 'requirements.txt',
        label: 'requirements.txt',
        description: 'Windows Python dependencies (opencv-python, mediapipe, pyautogui)',
        content: requirementsTemplate,
      },
      {
        id: 'run_windows.bat',
        label: 'run_windows.bat',
        description: 'Double-click launcher that creates a venv, installs dependencies, and runs the app',
        content: runWindowsBatTemplate,
      },
      {
        id: 'build_exe.bat',
        label: 'build_exe.bat',
        description: 'Builds a standalone Windows GestureMouseControl.exe via PyInstaller',
        content: buildExeBatTemplate,
      },
      {
        id: 'README.md',
        label: 'README.md',
        description: 'Windows 10 / 11 setup, webcam permissions, and CONFIG tuning reference',
        content: readmeTemplate,
      },
    ],
    [customizedGestureScript]
  );

  const handleDownloadZip = () => {
    const zipBlob = createZipBlob(
      projectFiles.map((f) => ({ name: f.id, content: f.content }))
    );
    triggerFileDownload('windows-gesture-mouse.zip', zipBlob);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('sandbox')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            AirPointer Studio
          </button>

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
              Windows Setup
            </button>
          </nav>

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
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              Windows Hand Gesture Mouse Controller
            </h1>
            <p className="text-sm text-slate-600">
              Python 3, OpenCV DirectShow, MediaPipe Hands, and DPI-aware Win32 / PyAutoGUI mouse control for Windows 10 &amp; 11. Tune your comfort zone and smoothing here, then download the Windows package.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Windows 10 / 11</span>
            <span aria-hidden="true">·</span>
            <span>Python 3.9–3.12</span>
            <span aria-hidden="true">·</span>
            <span>OpenCV + MediaPipe + PyAutoGUI</span>
          </div>
        </section>

        {activeTab === 'sandbox' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
            <div className="xl:col-span-8 space-y-6">
              <GestureSandbox config={config} />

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
                        <th className="px-4 py-2.5 font-medium">Windows Mouse Action</th>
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

        {activeTab === 'setup' && <SetupGuide onDownloadZip={handleDownloadZip} />}
      </main>
    </div>
  );
}
