#!/bin/bash
# 更新完成後執行，可指定另一個安裝目錄來驗證。
set -euo pipefail
fail() { echo "$*" >&2; exit 1; }
reviewed= package_elf=
if [[ ${1:-} == --migrate-reviewed ]]; then
    (( $# == 4 )) || fail "用法：--migrate-reviewed 已核對的舊啟動器 套件ELF Tanpopo安裝目錄"
    reviewed=$(realpath -e -- "$2")
    package_elf=$(realpath -ms -- "$3")
    shift 3
fi
(( $# <= 1 )) || fail "用法：restore-inkling-runtimes.sh [Tanpopo 安裝目錄]"
base=$(dirname -- "$(realpath -e -- "$0")")
app="$base/../Tanpopo"
if (( $# )); then app=$1; fi
app=$(realpath -e -- "$app")
rocm="$base/unsloth-b12649-mix-c7059d6-rocm-gfx1151/bin/llama-server"
vulkan_previous="$base/unsloth-b12649-mix-c7059d6-vulkan/linux-amd64/bin/llama-server"
vulkan="$base/unsloth-b12649-mix-c7059d6-vulkan-kvfix/linux-amd64/bin/llama-server"
markers=(--tanpopo-inkling-rocm-12649 --tanpopo-inkling-vulkan-12649)
engines=("$rocm" "$vulkan")
elf() { [[ -f "$1" && -x "$1" ]] && [[ $(od -An -tx1 -N4 -- "$1" | tr -d ' \n') == 7f454c46 ]]; }
for engine in "${engines[@]}"; do elf "$engine" || fail "找不到有效的永久引擎：$engine"; done
entry=
for rel in llama-server/prebuilt/linux-amd64/bin/llama-server llama-runtime/prebuilt/linux-amd64/bin/llama-server; do
    if [[ -e "$app/$rel" || -L "$app/$rel" ]]; then entry="$app/$rel"; break; fi
done
if [[ -z "$entry" ]]; then entry="$app/llama-runtime/prebuilt/linux-amd64/bin/llama-server"; fi
entry_dir=$(dirname -- "$entry")
resolved_dir=$(realpath -m -- "$entry_dir")
[[ "$resolved_dir" == "$app/"* ]] || fail "入口的目錄不在指定安裝範圍內"
fallback="$entry_dir/.llama-server.tanpopo-package"
mkdir -p -- "$entry_dir"
exec 9>"$entry_dir/.tanpopo-restore.lock"
flock -x 9
if [[ -n $reviewed ]]; then
    exec 8>"$entry_dir/.tanpopo-perf-marker.lock"
    flock -x 8
fi
tmp=$(mktemp -d -- "$entry_dir/.tanpopo-restore-XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
write_router() {
    local header=$1 count=$2 index
    printf '%s\n' '#!/bin/bash' "$header"
    if [[ "$header" == '# Tanpopo Inkling marker router v4' || "$header" == '# Tanpopo Vulkan profile router v5' ]]; then
        printf 'base=%q\n' "$base"
        local prefix='inkling-'
        if [[ "$header" == '# Tanpopo Vulkan profile router v5' ]]; then prefix='(inkling-)?'; fi
        printf 'if [[ ${1:-} =~ ^--tanpopo-%svulkan-([a-z][a-z0-9-]*)$ && -f "$base/profiles/${1#--}.conf" ]]; then\n' "$prefix"
        cat <<'ROUTE'
    exec "$base/launch-inkling-profile.sh" "$@"
fi
legacy="$base/unsloth-b12588-mix-c0c3de8/linux-amd64/bin/llama-server"
if [[ ${1:-} == --tanpopo-unsloth-inkling && -x "$legacy" ]]; then
    shift
    exec "$legacy" "$@"
fi
ROUTE
    fi
    for (( index=0; index<count; index++ )); do
        printf 'if [[ $# -gt 0 && $1 == %s ]]; then\n' "${markers[index]}"
        printf '%s\n' '    shift'
        printf '    exec %q "$@"\n' "${engines[index]}"
        printf '%s\n' 'fi'
    done
    printf 'exec %q "$@"\n' "$fallback"
}
[[ -x "$base/launch-inkling-profile.sh" ]] || fail "找不到效能設定啟動器"
shopt -s nullglob
for profile in "$base"/profiles/*.conf; do
    name=${profile##*/}
    "$base/launch-inkling-profile.sh" --check-profile "--${name%.conf}"
done
write_router '# Tanpopo Vulkan profile router v5' "${#markers[@]}" > "$tmp/wrapper"
chmod 755 "$tmp/wrapper"
bash -n "$tmp/wrapper"
if cmp -s -- "$tmp/wrapper" "$entry"; then
    elf "$fallback" || fail "現有 wrapper 缺少有效的套件入口，請重新安裝套件"
    echo "現有 ROCm 與 Vulkan 路由與套件入口正常"
    exit 0
fi
# 若先前已安裝本站的 ROCm 版本，只允許從完全一致的舊路由升級。
write_router '# Tanpopo ROCm marker router v1' 1 > "$tmp/legacy"
write_router '# Tanpopo Inkling marker router v3' "${#markers[@]}" > "$tmp/v3"
(
    engines[1]=$vulkan_previous
    write_router '# Tanpopo Inkling marker router v2' "${#markers[@]}"
) > "$tmp/previous"
write_router '# Tanpopo Inkling marker router v4' "${#markers[@]}" > "$tmp/v4"
if cmp -s -- "$tmp/v4" "$entry" || cmp -s -- "$tmp/legacy" "$entry" || cmp -s -- "$tmp/previous" "$entry" || cmp -s -- "$tmp/v3" "$entry"; then
    elf "$fallback" || fail "舊路由的套件入口已失效，請重新安裝套件"
    mv -fT -- "$tmp/wrapper" "$entry"
    echo "已升級 ROCm 與 Vulkan 路由"
    exit 0
fi
if [[ -n $reviewed ]]; then
    [[ -f $reviewed && ! $reviewed -ef $entry ]] && cmp -s -- "$reviewed" "$entry" || fail "現役啟動器已改變，停止遷移"
    elf "$package_elf" && [[ $package_elf != "$entry" && $package_elf != "$fallback" ]] || fail "套件備援入口無效"
    ln -s -- "$package_elf" "$tmp/package"
elif [[ -e "$entry" || -L "$entry" ]]; then
    elf "$entry" || fail "現有入口不是可執行的套件 ELF，為避免疊加 wrapper，請在更新完成後執行"
    if [[ -L "$entry" ]]; then
        resolved=$(realpath -e -- "$entry")
        [[ "$resolved" != "$entry" && "$resolved" != "$fallback" ]] || fail "套件連結路徑會造成循環"
        ln -s -- "$resolved" "$tmp/package"
    else
        ln -- "$entry" "$tmp/package"
    fi
else
    original=
    for path in "$app/llama.cpp/current/bin/llama-server" "$app/llama.cpp/build/bin/llama-server" "$HOME/services/llama.cpp/current/bin/llama-server" "$HOME/services/llama.cpp/bin/llama-server" "$HOME/llama.cpp/build/bin/llama-server"; do
        if [[ -e "$path" || -L "$path" ]]; then original=$path; break; fi
    done
    if [[ -z "$original" ]]; then original=$(type -P llama-server || true); fi
    [[ -n "$original" ]] && elf "$original" || fail "找不到 Tanpopo 的預設套件 ELF，尚未更動入口"
    ln -s -- "$original" "$tmp/package"
fi
elf "$tmp/package" || fail "套件備援入口無法驗證"
if [[ -L "$tmp/package" || -L "$fallback" || ! "$tmp/package" -ef "$fallback" ]]; then
    mv -fT -- "$tmp/package" "$fallback"
fi
mv -fT -- "$tmp/wrapper" "$entry"
echo "已復原 ROCm 與 Vulkan 路由並保留套件預設引擎"
