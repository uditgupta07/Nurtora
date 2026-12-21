"""Run from the project root with a built web client and local Playwright Chromium."""

import datetime, os, subprocess, sys, tempfile, time, secrets, base64
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from pathlib import Path

with tempfile.TemporaryDirectory() as d:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name(
        [x509.NameAttribute(x509.NameOID.COMMON_NAME, "preview.onrender.com")]
    )
    now = datetime.datetime.now(datetime.UTC)
    cert = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=1))
        .not_valid_after(now + datetime.timedelta(hours=1))
        .sign(key, hashes.SHA256())
    )
    k = Path(d) / "tmp.key"
    c = Path(d) / "tmp.crt"
    k.write_bytes(
        key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    c.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    os.environ.update(
        RENDER_EXTERNAL_HOSTNAME="preview.onrender.com",
        RENDER="true",
        NURTORA_DEMO_CODE=base64.b64encode(secrets.token_bytes(32)).decode(),
    )
    p = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "server.app:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8015",
            "--no-proxy-headers",
            "--no-access-log",
            "--ssl-keyfile",
            str(k),
            "--ssl-certfile",
            str(c),
        ]
    )
    try:
        time.sleep(2)
        assert p.poll() is None
        subprocess.run(["node", "web/tests/hosted.cjs"], check=True)
    finally:
        p.terminate()
        p.wait()
