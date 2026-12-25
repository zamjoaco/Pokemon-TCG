import os
import re
import subprocess
import sys


GARAGE = ["/garage", "--config", "/etc/garage.toml"]
ENV = os.environ.copy()


def run(*args, check=True):
    result = subprocess.run([*GARAGE, *args], capture_output=True, text=True, env=ENV)
    if check and result.returncode != 0:
        # Name only the subcommand: the arguments can hold the secret key.
        sys.exit(f"garage {' '.join(args[:2])} failed: {result.stderr.strip()}")
    return result


status = run("status").stdout
node_id = next(line.split()[0] for line in status.splitlines() if re.fullmatch(r"[0-9a-f]{16}", line.split()[0]))
layout = run("layout", "show").stdout
layout_version = int(next(re.search(r"version: (\d+)", line).group(1) for line in layout.splitlines() if "current cluster layout version" in line.lower()))

if node_id not in layout:
    run("layout", "assign", node_id, "--zone", "local", "--capacity", "1G")
    layout = run("layout", "show").stdout
    layout_version = int(next(re.search(r"version: (\d+)", line).group(1) for line in layout.splitlines() if "current cluster layout version" in line.lower()))

if layout_version == 0 or "STAGED ROLE CHANGES" in layout:
    run("layout", "apply", "--version", str(layout_version + 1))

key_id = os.environ["GARAGE_ACCESS_KEY_ID"]
key_info = run("key", "info", key_id, check=False)
if key_info.returncode != 0:
    run("key", "import", key_id, os.environ["GARAGE_SECRET_ACCESS_KEY"], "--yes", "-n", "pokeduelist")

bucket_info = run("bucket", "info", "card-images", check=False)
if bucket_info.returncode != 0:
    run("bucket", "create", "card-images")

run("bucket", "allow", "card-images", "--key", key_id, "--read", "--write", "--owner")
