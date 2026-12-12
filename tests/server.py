import http.server as http
import ssl

server = http.ThreadingHTTPServer(('127.0.0.1', 8443), http.SimpleHTTPRequestHandler)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain('/tmp/cert.pem', '/tmp/key.pem')
server.socket = ctx.wrap_socket(server.socket, server_side=True)
server.serve_forever()
