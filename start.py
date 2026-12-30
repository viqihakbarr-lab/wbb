import http.server,functools,os,webbrowser
ROOT=os.path.dirname(os.path.abspath(__file__))
PORT=8765  # alamat baru: belum punya cache lama di browser
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store')  # browser tidak boleh menyimpan file apa pun
        super().end_headers()
    def send_head(self):
        del self.headers['If-Modified-Since']  # selalu kirim isi file, jangan jawab "tidak berubah"
        return super().send_head()
class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address=os.name!='nt'  # di Windows: jangan sampai menumpuk di atas server lama
try:
    s=Server(('127.0.0.1',PORT),functools.partial(H,directory=ROOT))
except OSError:
    input(f'Port {PORT} masih dipakai server lain. Tutup dulu jendela itu, lalu jalankan lagi. (Enter)');raise SystemExit(1)
url=f'http://127.0.0.1:{PORT}'
print('Folder yang dijalankan:',ROOT);print('Buka:',url)
webbrowser.open(url);s.serve_forever()
