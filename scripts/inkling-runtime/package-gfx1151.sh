#!/usr/bin/env bash
# 封裝已在 gfx1151 實測的獨立引擎，保留上游聲明及重建所需的補丁。
set -euo pipefail

runtime=${1:?請指定含 bin/llama-server 與 SHA256SUMS 的 Runtime 目錄}
source_dir=${2:?請指定用來建置此引擎的 Unsloth 來源目錄}
archive=${3:?請指定輸出的 tar.gz 檔名}
repo=$(cd "$(dirname "$0")/../.." && pwd -P)
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
name=Tanpopo-Inkling-Vulkan-gfx1151
payload=$stage/$name

[[ $(cat "$runtime/PLATFORM") == linux-amd64 && $(tr '[:upper:]' '[:lower:]' < "$runtime/BACKEND") == vulkan ]]
[[ $(file -b "$runtime/bin/llama-server") == *'ELF 64-bit'*x86-64* ]]
[[ $(wc -l < "$runtime/SHA256SUMS") -eq 1 ]]
grep -Eq '^[[:xdigit:]]{64}  bin/llama-server$' "$runtime/SHA256SUMS"
(cd "$runtime" && shasum -a 256 -c SHA256SUMS)
cmp "$runtime/LICENSE" "$source_dir/LICENSE"
mkdir -p "$payload/bin" "$payload/llama-runtime/patches" "$payload/llama-server/tools/server" "$payload/Licenses" "$payload/scripts/inkling-runtime" "$(dirname "$archive")"
install -m 755 "$runtime/bin/llama-server" "$payload/bin/llama-server"
for f in BACKEND PLATFORM VERSION SHA256SUMS; do install -m 644 "$runtime/$f" "$payload/$f"; done
install -m 644 "$runtime/LICENSE" "$payload/Licenses/llama.cpp.txt"
install -m 644 "$repo/scripts/inkling-runtime/README.md" "$payload/README.md"
install -m 644 "$repo/LICENSE.md" "$repo/THIRD_PARTY_NOTICES.md" "$payload/"
cp -R "$repo/llama-runtime/patches/unsloth-b12649" "$payload/llama-runtime/patches/"
cp "$repo"/llama-server/tools/server/openloader-access-control.{cpp,h} "$payload/llama-server/tools/server/"
for f in launch-inkling-profile.sh restore-inkling-runtimes.sh smoke.sh; do
    install -m 755 "$repo/scripts/inkling-runtime/$f" "$payload/scripts/inkling-runtime/$f"
done
for f in "$source_dir"/licenses/* "$source_dir"/vendor/*/LICENSE* "$source_dir"/vendor/hash/*/LICENSE* \
         "$source_dir"/ui/apps/chat/LICENSE "$source_dir"/ui/apps/chat/alias/LICENSE \
         "$source_dir"/ui/apps/chat/src/lib/vendors/*/LICENSE* "$source_dir"/ui/lib/*/LICENSE; do
    [[ -f $f ]] || continue
    dest="$payload/Licenses/${f#"$source_dir"/}"
    mkdir -p "$(dirname "$dest")"
    install -m 644 "$f" "$dest"
done
(cd "$payload" && shasum -a 256 -c SHA256SUMS)
COPYFILE_DISABLE=1 tar --exclude='*.bak' --exclude='.DS_Store' --exclude='._*' -czf "$stage/runtime.tar.gz" -C "$stage" "$name"
mv "$stage/runtime.tar.gz" "$archive"
