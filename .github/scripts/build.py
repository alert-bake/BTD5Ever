#!/usr/bin/env python3
"""Validate and build the static BTD5Ever browser game using Python's stdlib."""
from __future__ import annotations
import argparse, base64, re, shutil, sys, tempfile, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "dist"
ARCHIVE = ROOT / "BTD5Ever-project.zip"
ARCHIVE_B64 = ROOT / "BTD5Ever-project.zip.b64"
RUNTIME_DIRS = {"src", "styles", "assets"}

def get_source(temp: Path) -> Path:
    if (ROOT / "index.html").is_file():
        return ROOT
    archive = ARCHIVE
    if not archive.is_file() and ARCHIVE_B64.is_file():
        archive = temp / "source.zip"
        archive.write_bytes(base64.b64decode(ARCHIVE_B64.read_text(encoding="ascii"), validate=True))
    if not archive.is_file():
        raise FileNotFoundError("No source tree or BTD5Ever-project.zip(.b64) archive found")
    with zipfile.ZipFile(archive) as bundle:
        bad = bundle.testzip()
        if bad:
            raise ValueError(f"Corrupt ZIP member: {bad}")
        for member in bundle.infolist():
            (temp / member.filename).resolve().relative_to(temp.resolve())
        bundle.extractall(temp)
    source = temp / "BTD5Ever"
    if not (source / "index.html").is_file():
        raise ValueError("Archive must contain BTD5Ever/index.html")
    return source

def runtime_files(source: Path) -> list[Path]:
    files = [source / "index.html"]
    for folder in RUNTIME_DIRS:
        directory = source / folder
        if directory.exists():
            files.extend(p for p in directory.rglob("*") if p.is_file())
    return sorted(set(files))

def local_path(value: str) -> str | None:
    value = value.strip().strip("'\\" ")
    if not value or value.startswith(("#", "data:", "blob:", "javascript:", "mailto:", "tel:")):
        return None
    parsed = urlsplit(value)
    return None if parsed.scheme or parsed.netloc else (unquote(parsed.path) or None)

def diagnose(source: Path, files: list[Path]) -> list[str]:
    errors = []
    known = {p.relative_to(source).as_posix() for p in files}
    if "index.html" not in known:
        return ["Missing required entry point: index.html"]
    html = (source / "index.html").read_text(encoding="utf-8")
    for ref in re.findall(r'''(?:src|href)\s*=\s*["']([^"']+)["']''', html, re.I):
        path = local_path(ref)
        if path and path not in known:
            errors.append(f"index.html references missing file: {path}")
    for file in files:
        rel = file.relative_to(source).as_posix()
        ext = file.suffix.lower()
        if ext not in {".js", ".mjs", ".css", ".svg"}:
            continue
        content = file.read_text(encoding="utf-8")
        if ext in {".js", ".mjs"}:
            refs = re.findall(r'''(?:from\s*|import\s*\()\s*["']([^"']+)["']''', content)
            for ref in refs:
                path = local_path(ref)
                if path and path.startswith("."):
                    target = (file.parent / path).resolve()
                    try: target.relative_to(source.resolve())
                    except ValueError:
                        errors.append(f"{rel} imports outside project: {ref}"); continue
                    if not target.is_file(): errors.append(f"{rel} imports missing file: {ref}")
        elif ext == ".css":
            for ref in re.findall(r'''url\(\s*["']?([^)'" ]+)''', content, re.I):
                path = local_path(ref)
                if path:
                    target = (file.parent / path).resolve()
                    try: target.relative_to(source.resolve())
                    except ValueError:
                        errors.append(f"{rel} references path outside project: {ref}"); continue
                    if not target.is_file(): errors.append(f"{rel} references missing asset: {ref}")
        else:
            try: ET.fromstring(content)
            except ET.ParseError as error: errors.append(f"{rel} is invalid SVG/XML: {error}")
    return errors

def build(source: Path, files: list[Path]) -> int:
    if OUTPUT.exists(): shutil.rmtree(OUTPUT)
    OUTPUT.mkdir(parents=True)
    for file in files:
        target = OUTPUT / file.relative_to(source)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(file, target)
    return len(files)

def main() -> int:
    parser = argparse.ArgumentParser(description="Build and diagnose BTD5Ever")
    parser.add_argument("--check", action="store_true", help="diagnose without writing dist/")
    args = parser.parse_args()
    try:
        with tempfile.TemporaryDirectory(prefix="btd5ever-build-") as temp:
            source = get_source(Path(temp))
            files = runtime_files(source)
            errors = diagnose(source, files)
            print(f"BTD5Ever diagnostics: {len(files)} runtime files")
            if errors:
                for error in errors: print(f"ERROR: {error}")
                print(f"FAILED: {len(errors)} issue(s)")
                return 1
            print("PASS: HTML references, JS imports, CSS assets, and SVG/XML")
            if args.check:
                print("CHECK ONLY: dist/ was not modified")
            else:
                print(f"BUILD OK: copied {build(source, files)} runtime files to dist/")
                print("Serve: python -m http.server 8000 --directory dist")
            return 0
    except (OSError, ValueError, zipfile.BadZipFile, ET.ParseError) as error:
        print(f"BUILD ERROR: {error}")
        return 1

if __name__ == "__main__":
    sys.exit(main())
