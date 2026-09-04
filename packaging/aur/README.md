# AUR package: paced-bin

Arch Linux / Omarchy package for Paced, repackaging the `.deb` from the
[GitHub releases](https://github.com/samumartinf/paced/releases).

## Files

- `PKGBUILD` — extracts the upstream `.deb`, renames `app` → `paced`
  (binary + icons) and fixes the `.desktop` entry (upstream ships a
  half-renamed one), then installs to standard paths.
- `.SRCINFO` — metadata for the AUR.

## Test locally

```bash
cd packaging/aur/paced-bin
makepkg -f          # builds paced-bin-<ver>-<rel>-x86_64.pkg.tar.zst
namcap PKGBUILD     # lint (optional)
pacman -Qlp *.pkg.tar.zst   # inspect file list
```

## Publish to the AUR

Requires an [AUR account](https://aur.archlinux.org/register) with your SSH key added.

```bash
git clone ssh://aur@aur.archlinux.org/paced-bin.git paced-bin-aur
cd paced-bin-aur
git remote add aur ssh://aur@aur.archlinux.org/paced-bin.git  # if cloned from elsewhere
cp ../PKGBUILD ../.SRCINFO .
git add PKGBUILD .SRCINFO
git commit -m "paced-bin v0.1.21"
git push
```

On release days, bump `pkgver`, refresh `sha512sums` (the tag scheme is
`paced-v<version>`), regenerate `.SRCINFO`, and push again.

## Omarchy

Once on the AUR, Omarchy users can install with:

```bash
paru -S paced-bin
# or
omarchy-pkg-install paced-bin
```

A later PR to the official [omarchy-pkgs](https://github.com/omacom/omarchy-pkgs)
repository (`pkgbuilds/<package>/` + `.omarchy/package.json` with `"source": "aur"`)
would make it available without an AUR helper.
