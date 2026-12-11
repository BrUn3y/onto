from urllib.request import urlopen

with urlopen("http://127.0.0.1:8000/healthz", timeout=3):
    pass
