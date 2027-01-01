@echo off
python -c "import pathlib,sys; exec(pathlib.Path(sys.argv[1]).read_text(encoding='ascii').split('# PYTHON START'+chr(10),1)[1])" "%~f0"
if errorlevel 1 pause
exit /b

# PYTHON START
import functools
import http.server
import pathlib
import sys
import webbrowser

folder = pathlib.Path(sys.argv[1]).resolve().parent
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(folder))
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"Blackwater Mill: {url}", flush=True)
    print("Press Ctrl+C or close this window to stop.", flush=True)
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
