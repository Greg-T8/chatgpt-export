# ---------------------------------------------------------------------------
# Description   : Package the browser extension for release or development.
# Context       : ChatGPT Markdown Export extension.
# Author        : Greg Tate & coding agent
# Last Modified : 2026-12-04
# Revision History:
#   2026-12-04 - Build named development packages without replacing releases.
# ---------------------------------------------------------------------------
"""Build browser packages in dist/."""

import argparse
import json
import re
import shutil
import zipfile
from pathlib import Path

# Share the same source and manifest across browser targets.
ROOT = Path(__file__).parent
DIST = ROOT / "dist"
INCLUDE = ["src", "lib", "popup", "icons"]
BACKGROUND_SCRIPT = "src/background.js"


def main() -> None:
    """Build normal packages or an isolated set of named development packages."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dev", metavar="LABEL", help="Name a separate dev build.")
    args = parser.parse_args()
    if args.dev and not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,39}", args.dev):
        parser.error("--dev must use 1 to 40 lowercase letters, numbers, or hyphens")

    # Keep development runs out of the release paths.
    dist = DIST / f"chatgpt-export-{args.dev}" if args.dev else DIST
    if not args.dev:
        shutil.rmtree(dist, ignore_errors=True)
    dist.mkdir(parents=True, exist_ok=True)
    base = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    for target in ("chrome", "chromium", "edge", "firefox"):
        build(target, base, dist, args.dev)


def configure_firefox(manifest: dict, label: str | None) -> None:
    """Adapt the manifest for Firefox and avoid sharing the stable add-on ID."""
    manifest["background"] = {"scripts": [BACKGROUND_SCRIPT]}
    settings = manifest.setdefault("browser_specific_settings", {})
    gecko = settings.setdefault("gecko", {})
    gecko["strict_min_version"] = "140.0"
    gecko["data_collection_permissions"] = {"required": ["none"]}
    settings["gecko_android"] = {"strict_min_version": "142.0"}
    if label:
        name, domain = gecko["id"].split("@", 1)
        gecko["id"] = f"{name}-{label}@{domain}"


def build(target: str, base: dict, dist: Path, label: str | None) -> None:
    """Copy loadable sources and write the archive for one browser target."""
    suffix = f"-{label}" if label else ""
    out = dist / f"{target}{suffix}"
    manifest = json.loads(json.dumps(base))
    if target == "firefox":
        configure_firefox(manifest, label)
    else:
        manifest["background"] = {"service_worker": BACKGROUND_SCRIPT}
        manifest.pop("browser_specific_settings", None)
    if label:
        manifest["name"] += f" ({label})"
        manifest["action"]["default_title"] = manifest["name"]

    # Enumerate only current source files so dev rebuilds never archive stale files.
    files = [Path("manifest.json")]
    for directory in INCLUDE:
        source = ROOT / directory
        shutil.copytree(source, out / directory, dirs_exist_ok=True)
        files.extend(path.relative_to(ROOT) for path in source.rglob("*") if path.is_file())
    (out / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    archive = dist / f"chatgpt-export-{target}{suffix}-{base['version']}.zip"
    write_archive(archive, out, files, prefix=f"{archive.stem}/")

    # Store uploads use the archive root and are only produced for releases.
    store_names = {
        "chrome": "chrome-web-store",
        "edge": "edge-addons",
        "firefox": "firefox-amo",
    }
    if not label and target in store_names:
        store = dist / f"chatgpt-export-{store_names[target]}-{base['version']}.zip"
        write_archive(store, out, files)


def write_archive(archive: Path, root: Path, files: list[Path], prefix: str = "") -> None:
    """Write the installable files under the requested archive prefix."""
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, allowZip64=True) as package:
        for file in sorted(files):
            package.write(root / file, prefix + file.as_posix())
    print("OK", archive.name)


if __name__ == "__main__":
    main()
