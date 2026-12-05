@echo off
setlocal
cd /d "%~dp0"

if not exist "venv\Scripts\python.exe" (
    call run_windows.bat
    exit /b 0
)

call "venv\Scripts\activate.bat"
pip install pyinstaller
pyinstaller --onefile --clean --name GestureMouseControl gesture_control.py

echo.
echo Build complete: dist\GestureMouseControl.exe
pause
