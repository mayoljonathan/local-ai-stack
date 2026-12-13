import os, json, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

def metrics(path='/samples/current.json', url=None):
    out=[]
    try:
        with open(path) as f:
            data=json.load(f)
        if abs(time.time()-data['ts'])>25:
            raise ValueError('stale')
        out.extend('monitor_%s %s'%(k,float(v)) for k,v in data.items() if k!='ts')
        out.append('monitor_sampler_up 1')
    except Exception:
        out.append('monitor_sampler_up 0')
    try:
        with urllib.request.urlopen(url or os.environ["OLLAMA_BASE_URL"].rstrip("/") + "/api/ps",timeout=2) as response:
            models=json.load(response)['models']
        for m in models:
            label='{model='+json.dumps(m['name'],ensure_ascii=False)+'}'
            for k in ['size','size_vram','context_length']:
                if k in m:
                    out.append('monitor_model_'+k+label+' '+str(int(m[k])))
        out.extend(['monitor_loaded '+str(len(models)), 'monitor_ollama_up 1'])
    except Exception:
        out.append('monitor_ollama_up 0')
    return ('\n'.join(out)+'\n').encode()

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path!='/metrics':
            return self.send_error(404)
        data=metrics()
        self.send_response(200)
        self.send_header('Content-Type','text/plain; version=0.0.4; charset=utf-8')
        self.end_headers()
        self.wfile.write(data)
    def log_message(self,*args):
        pass

if __name__=='__main__':
    ThreadingHTTPServer(('',9108),Handler).serve_forever()
