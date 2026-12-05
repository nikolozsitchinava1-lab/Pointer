import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, Terminal } from 'lucide-react';
import { GestureConfig } from '../types/gesture';
import { triggerFileDownload } from '../utils/zip';

export interface ProjectFile {
  id: 'gesture_control.py' | 'mac_receiver.py' | 'requirements.txt' | 'README.md';
  label: string;
  description: string;
  content: string;
}

interface CodeViewerProps {
  files: ProjectFile[];
}

export const CodeViewer: React.FC<CodeViewerProps> = ({ files }) => {
  const [selectedId, setSelectedId] = useState<ProjectFile['id']>('gesture_control.py');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeFile = files.find((f) => f.id === selectedId) ?? files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked by iframe permissions
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {files.map((file) => {
            const active = file.id === activeFile.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedId(file.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>{file.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedId === activeFile.id ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedId === activeFile.id ? 'Copied' : 'Copy File'}</span>
          </button>

          <button
            type="button"
            onClick={() => triggerFileDownload(activeFile.id, activeFile.content)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download {activeFile.label}</span>
          </button>
        </div>
      </div>

      <div className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500 flex items-center justify-between">
        <span>{activeFile.description}</span>
        <span className="font-mono tabular-nums">
          {activeFile.content.split('\n').length} lines
        </span>
      </div>

      <div className="max-h-[620px] overflow-auto bg-slate-950 p-4 text-xs leading-relaxed text-slate-100 font-mono">
        <pre className="whitespace-pre">{activeFile.content}</pre>
      </div>
    </div>
  );
};

interface SetupGuideProps {
  config: GestureConfig;
  onDownloadZip: () => void;
}

export const SetupGuide: React.FC<SetupGuideProps> = ({ config, onDownloadZip }) => {
  const [osTab, setOsTab] = useState<'windows_to_mac' | 'mac_local'>(
    config.TARGET_MODE === 'remote_mac' ? 'windows_to_mac' : 'mac_local'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Setup & Run Instructions
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Download the project archive containing your customized <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">gesture_control.py</code>,{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">mac_receiver.py</code>, and{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">requirements.txt</code>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setOsTab('windows_to_mac')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                osTab === 'windows_to_mac'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Windows PC → Mac
            </button>
            <button
              type="button"
              onClick={() => setOsTab('mac_local')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                osTab === 'mac_local'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Direct on Mac
            </button>
          </div>

          <button
            type="button"
            onClick={onDownloadZip}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download ZIP</span>
          </button>
        </div>
      </div>

      {osTab === 'windows_to_mac' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Terminal className="h-4 w-4 text-slate-500" />
              <span>01. Start the Mac Receiver</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              On your Mac, install PyAutoGUI and native Quartz bindings, then start the lightweight UDP listener. It prints your Mac&apos;s local IP address automatically.
            </p>
            <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-slate-100 overflow-x-auto">
{`python3 -m venv venv
source venv/bin/activate
pip install pyautogui pyobjc-framework-Quartz
python mac_receiver.py`}
            </pre>
            <p className="text-xs text-slate-500 leading-relaxed">
              macOS permission required: System Settings → Privacy &amp; Security → Accessibility → enable Terminal (or iTerm / VS Code).
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Terminal className="h-4 w-4 text-slate-500" />
              <span>02. Run the Webcam App on Windows</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              On your Windows laptop (Python 3.9–3.12), set <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">TARGET_MODE = &quot;remote_mac&quot;</code> and your Mac&apos;s IP in the Config panel, then launch:
            </p>
            <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-slate-100 overflow-x-auto">
{`py -3.11 -m venv venv
.\\venv\\Scripts\\activate
pip install -r requirements.txt
python gesture_control.py`}
            </pre>
            <p className="text-xs text-slate-500 leading-relaxed">
              Optional Windows <code className="font-mono">.exe</code> build: run{' '}
              <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">
                pip install pyinstaller &amp;&amp; pyinstaller --onefile gesture_control.py
              </code>
              .
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Terminal className="h-4 w-4 text-slate-500" />
              <span>01. Install Dependencies on macOS</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Requires Python 3.9–3.12 for prebuilt MediaPipe wheels. Includes OpenCV, MediaPipe Hands, PyAutoGUI, and Quartz CoreGraphics acceleration.
            </p>
            <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-slate-100 overflow-x-auto">
{`python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python gesture_control.py`}
            </pre>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Terminal className="h-4 w-4 text-slate-500" />
              <span>02. Grant macOS Permissions</span>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
              <li>
                <strong className="font-medium text-slate-900">Camera access:</strong> Open System Settings → Privacy &amp; Security → Camera and enable your terminal app.
              </li>
              <li>
                <strong className="font-medium text-slate-900">Accessibility access:</strong> Open System Settings → Privacy &amp; Security → Accessibility and enable your terminal app so Quartz/PyAutoGUI can move and click the cursor.
              </li>
              <li>
                <strong className="font-medium text-slate-900">Quit shortcut:</strong> Focus the OpenCV preview window and press <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">Q</code> at any time.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
