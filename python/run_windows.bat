@echo off
setlocal
cd /d "%~dp0"

if not exist "venv\Scripts\python.exe" (
    echo Creating Python virtual environment...
    where py >nul 2>nul
    if %errorlevel%==0 (
        py -3 -m venv venv
    ) else (
        python -m venv venv
    )
    if errorlevel 1 (
        echo Failed to create virtual environment. Make sure Python 3.9-3.12 is installed.
        pause
        exit /b 1
    )
)

call "venv\Scripts\activate.bat"
python -m pip install --upgrade pip >nul
pip install -r requirements.txt
if errorlevel 1 (
    echo Failed to install dependencies. Check your Python version (3.9-3.12 recommended).
    pause
    exit /b 1
)

echo Starting Windows Gesture Mouse Controller...
python gesture_control.py
pause
