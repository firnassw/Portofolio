"""Minimal stand-in for the `brotli` package so fontTools can read .woff2 files.

fontTools only needs brotli.decompress() to read WOFF2. Node.js ships Brotli in its
zlib module, so we pipe the bytes through it instead of installing another package.
"""
import subprocess

_JS = (
    "const c=[];process.stdin.on('data',d=>c.push(d));"
    "process.stdin.on('end',()=>process.stdout.write(require('zlib').brotliDecompressSync(Buffer.concat(c))));"
)


class error(Exception):
    pass


def decompress(data: bytes) -> bytes:
    res = subprocess.run(["node", "-e", _JS], input=data, capture_output=True)
    if res.returncode != 0:
        raise error(res.stderr.decode(errors="replace"))
    return res.stdout


def compress(*_args, **_kwargs):
    raise error("compress is not available; save fonts as WOFF (zlib) instead")
