#!/usr/bin/env python3
import subprocess
import os
import signal
import shutil
import sys
import time

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(SCRIPT_DIR, "backend")
FRONTEND_DIR = os.path.join(SCRIPT_DIR, "frontend")

venv_python = os.path.join(SCRIPT_DIR, "backend", ".venv", "Scripts", "python.exe")
if not os.path.exists(venv_python):
    venv_python = os.path.join(SCRIPT_DIR, "backend", ".venv", "bin", "python")

npm_exe = shutil.which("npm.cmd" if sys.platform == "win32" else "npm")
if not npm_exe:
    npm_exe = shutil.which("npm")

backend_proc = None
frontend_proc = None
shutting_down = False

def stop_process_tree(proc):
    if not proc or proc.poll() is not None:
        return

    if sys.platform == "win32":
        subprocess.run(
            ["taskkill", "/PID", str(proc.pid), "/T", "/F"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            pass
        return

    try:
        os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
        proc.wait(timeout=5)
    except (ProcessLookupError, subprocess.TimeoutExpired):
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        except ProcessLookupError:
            pass

def cleanup(signum=None, frame=None):
    global shutting_down
    if shutting_down:
        return
    shutting_down = True

    print()
    print("Shutting down OpenHome...")
    for proc in (backend_proc, frontend_proc):
        stop_process_tree(proc)
    print("Shutdown complete.")
    sys.exit(0)

def server_popen(args, cwd):
    kwargs = {"cwd": cwd}
    if sys.platform == "win32":
        kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    else:
        kwargs["start_new_session"] = True
    return subprocess.Popen(args, **kwargs)

def start_servers():
    global backend_proc, frontend_proc

    if not npm_exe:
        raise RuntimeError("npm was not found on PATH")

    print("Starting Django backend...")
    backend_proc = server_popen(
        [venv_python, os.path.join(BACKEND_DIR, "manage.py"), "runserver", "8000"],
        cwd=BACKEND_DIR,
    )
    print(f"Django backend started (PID: {backend_proc.pid})")

    print("Starting React frontend...")
    frontend_proc = server_popen(
        [npm_exe, "run", "dev"],
        cwd=FRONTEND_DIR,
    )
    print(f"React frontend started (PID: {frontend_proc.pid})")

try:
    signal.signal(signal.SIGINT, cleanup)
    signal.signal(signal.SIGTERM, cleanup)
except Exception:
    pass

try:
    start_servers()
except Exception as exc:
    print(f"Startup failed: {exc}")
    cleanup()

print()
print("All services running. Press Ctrl+C to shut down cleanly.")

while True:
    time.sleep(0.5)
    for proc, name in [(backend_proc, "Django"), (frontend_proc, "React")]:
        if proc and proc.poll() is not None:
            print(f"\n{name} stopped unexpectedly. Shutting down...")
            cleanup()
