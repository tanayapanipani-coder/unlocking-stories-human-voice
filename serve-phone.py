"""Serve the prototype over HTTPS to phones on the same Wi-Fi.  Run: python3 serve-phone.py"""
import errno, functools, http.server, os, pathlib, ssl, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent
CERT = ROOT / '.cert'
PORT = 5444
OK = {'index.html', 'moomat.html', 'moomat.js', 'moomat-screen.js', 'moomat.css', 'app.js', 'ar.js', 'hand.js', 'reef.js', 'data.js', 'shapes.js', 'post.js', 'timings.js', 'styles.css', 'assets', 'vendor'}

def wifi_ip():
    for dev in ('en0', 'en1'):
        ip = subprocess.run(['ipconfig', 'getifaddr', dev], capture_output=True, text=True).stdout.strip()
        if ip: return ip
    sys.exit('No Wi-Fi address found. Connect to Wi-Fi and run this again.')

class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):  # only the app's own files: no listings, no dotfiles, nothing else in the folder
        rel = os.path.relpath(self.translate_path(self.path), ROOT)
        parts = pathlib.Path(rel).parts
        if rel != '.' and (parts[0] not in OK or any(p.startswith('.') for p in parts) or os.path.isdir(ROOT / rel)):
            return self.send_error(404)
        return super().send_head()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache'); super().end_headers()

ip = wifi_ip(); CERT.mkdir(mode=0o700, exist_ok=True); key, crt, mark = CERT / 'key.pem', CERT / 'cert.pem', CERT / 'ip'
if not (key.exists() and crt.exists() and mark.exists() and mark.read_text() == ip):
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '90', '-subj', '/CN=unlocking-stories', '-addext', f'subjectAltName=IP:{ip}', '-keyout', str(key), '-out', str(crt)], check=True, capture_output=True)
    key.chmod(0o600); mark.write_text(ip)
try:
    srv = http.server.ThreadingHTTPServer((ip, PORT), functools.partial(Handler, directory=str(ROOT)))
except OSError as e:
    if e.errno != errno.EADDRINUSE: raise
    sys.exit(f'Port {PORT} is already in use, most likely because this is already running. Try https://{ip}:{PORT} on your phone.')
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(crt, key)
srv.socket = ctx.wrap_socket(srv.socket, server_side=True, do_handshake_on_connect=False)
print(f'On your phone, same Wi-Fi: https://{ip}:{PORT}', flush=True)
try: srv.serve_forever()
except KeyboardInterrupt: pass
