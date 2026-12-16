import asyncio
import contextlib
import os
import re
from pathlib import Path
from typing import AsyncIterator

DOCKER_NAME_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_.-]*$")


def tail_file_sync(file_path: str, n: int = 100) -> list[str]:
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"Log file not found: {file_path}")

    if n <= 0:
        return []

    chunk_size = 8192
    with open(path, "rb") as f:
        f.seek(0, os.SEEK_END)
        file_size = f.tell()
        if file_size == 0:
            return []

        pos = file_size
        blocks: list[bytes] = []
        newline_count = 0

        while pos > 0 and newline_count <= n:
            read_size = min(chunk_size, pos)
            pos -= read_size
            f.seek(pos, os.SEEK_SET)
            chunk = f.read(read_size)
            blocks.append(chunk)
            newline_count += chunk.count(b"\n")

        raw = b"".join(reversed(blocks))
        lines = raw.decode("utf-8", errors="replace").splitlines()
        return lines[-n:]


async def tail_file(file_path: str, n: int = 100) -> list[str]:
    return await asyncio.to_thread(tail_file_sync, file_path, n)


async def tail_docker(container: str, n: int = 100) -> list[str]:
    if not DOCKER_NAME_RE.match(container):
        raise ValueError("Invalid Docker container name")

    proc = await asyncio.create_subprocess_exec(
        "docker",
        "logs",
        "--tail",
        str(n),
        container,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    stdout, _ = await asyncio.wait_for(proc.communicate(), timeout=10.0)
    if proc.returncode != 0:
        err_text = stdout.decode("utf-8", errors="replace").strip()
        raise RuntimeError(err_text or f"docker logs exited with {proc.returncode}")
    return stdout.decode("utf-8", errors="replace").splitlines()


async def follow_file(file_path: str) -> AsyncIterator[str]:
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"Log file not found: {file_path}")

    offset = path.stat().st_size
    remainder = ""

    while True:
        await asyncio.sleep(0.3)
        if not path.is_file():
            continue
        size = path.stat().st_size
        if size < offset:
            # File truncated or rotated
            offset = 0
            remainder = ""
        if size > offset:
            def _read_new() -> tuple[bytes, int]:
                with open(path, "rb") as f:
                    f.seek(offset, os.SEEK_SET)
                    data = f.read(size - offset)
                    return data, f.tell()

            data, offset = await asyncio.to_thread(_read_new)
            text = remainder + data.decode("utf-8", errors="replace")
            parts = text.splitlines(keepends=True)
            remainder = ""
            for p in parts:
                if p.endswith("\n") or p.endswith("\r"):
                    yield p.rstrip("\r\n")
                else:
                    remainder = p


async def follow_docker(container: str) -> AsyncIterator[str]:
    if not DOCKER_NAME_RE.match(container):
        raise ValueError("Invalid Docker container name")

    proc = await asyncio.create_subprocess_exec(
        "docker",
        "logs",
        "-f",
        "--tail",
        "0",
        container,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        assert proc.stdout is not None
        while True:
            line_bytes = await proc.stdout.readline()
            if not line_bytes:
                break
            yield line_bytes.decode("utf-8", errors="replace").rstrip("\r\n")
    finally:
        if proc.returncode is None:
            proc.terminate()
            with contextlib.suppress(Exception):
                await asyncio.wait_for(proc.wait(), timeout=2.0)
            if proc.returncode is None:
                proc.kill()
