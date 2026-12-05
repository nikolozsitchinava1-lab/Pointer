import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, Terminal } from 'lucide-react';
import { triggerFileDownload } from '../utils/zip';

export interface ProjectFile {
  id:
    | 'gesture_control.py'
    | 'requirements.txt'
    | 'run_windows.bat'
    | 'build_exe.bat'
    | 'README.md';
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
  onDownloadZip: () => void;
}

export const SetupGuide: React.FC<SetupGuideProps> = ({ onDownloadZip }) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Windows 10 / 11 Setup &amp; Run Instructions
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Download the ZIP archive containing your customized <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">gesture_control.py</code>,{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">requirements.txt</code>,{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">run_windows.bat</code>, and{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">build_exe.bat</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download Windows ZIP</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Terminal className="h-4 w-4 text-slate-500" />
            <span>01. Quick Launch or PowerShell Setup</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Extract the ZIP folder and double-click <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">run_windows.bat</code>, or run these commands in PowerShell (requires Python 3.9–3.12 with PATH enabled):
          </p>
          <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-slate-100 overflow-x-auto">
{`py -3.11 -m venv venv
.\\venv\\Scripts\\activate
pip install -r requirements.txt
python gesture_control.py`}
          </pre>
          <p className="text-xs text-slate-500 leading-relaxed">
            Ensure webcam access is enabled in Windows Settings → Privacy &amp; security → Camera. Focus the OpenCV preview window and press <code className="font-mono">Q</code> to quit.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Terminal className="h-4 w-4 text-slate-500" />
            <span>02. Package as a Standalone Windows .exe</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            To run without opening PowerShell every time, double-click <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">build_exe.bat</code> or compile with PyInstaller:
          </p>
          <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-slate-100 overflow-x-auto">
{`pip install pyinstaller
pyinstaller --onefile --clean --name GestureMouseControl gesture_control.py`}
          </pre>
          <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
            <li>
              <strong className="font-medium text-slate-900">High-DPI Support:</strong> Automatically enables Per-Monitor DPI awareness so display scaling (125%–200%) never offsets your cursor.
            </li>
            <li>
              <strong className="font-medium text-slate-900">DirectShow Camera:</strong> Uses <code className="font-mono">cv2.CAP_DSHOW</code> so built-in Windows laptop cameras initialize immediately.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
