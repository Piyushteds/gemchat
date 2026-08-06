$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"
$python = Join-Path $backend ".venv\Scripts\python.exe"
$ollama = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"

function Stop-PortProcess($port) {
    $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
    foreach ($connection in $connections) {
        if ($connection.OwningProcess -and $connection.OwningProcess -ne 0) {
            Stop-Process -Id $connection.OwningProcess -Force -ErrorAction SilentlyContinue
        }
    }
}

if (!(Test-Path $python)) {
    Write-Host "Creating backend virtual environment..."
    py -m venv (Join-Path $backend ".venv")
}

Write-Host "Installing backend requirements..."
& $python -m pip install -r (Join-Path $backend "requirements.txt")

if (Test-Path $ollama) {
    Write-Host "Checking Ollama model..."
    & $ollama list
} else {
    Write-Host "Ollama not found. Install Ollama first, then run: ollama pull llama3"
}

Write-Host "Stopping old servers on ports 8000 and 5500..."
Stop-PortProcess 8000
Stop-PortProcess 5500

Write-Host "Starting backend terminal at http://127.0.0.1:8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backend'; .\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000"

Write-Host "Starting frontend terminal at http://127.0.0.1:5500/index.html"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontend'; ..\backend\.venv\Scripts\python.exe -m http.server 5500 --bind 127.0.0.1"

Start-Sleep -Seconds 2
Write-Host ""
Write-Host "Open this link:"
Write-Host "http://127.0.0.1:5500/index.html"
