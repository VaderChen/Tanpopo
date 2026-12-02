#!/bin/bash
# 在 Linux 主機執行。只在新建的暫存資料夾內模擬站台的安裝與更新。
set -euo pipefail
src=$(dirname -- "$(realpath -e -- "$0")")
fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
base="$fixture/執行檔 staging"; app="$fixture/測試 安裝"; models="$fixture/models"
entry="$app/llama-runtime/prebuilt/linux-amd64/bin/llama-server"
mkdir -p -- "$base/profiles" "$models/模型 Q8" "${entry%/*}"
cp -- "$src/restore-inkling-runtimes.sh" "$src/launch-inkling-profile.sh" "$base/"
cat > "$fixture/args.c" <<'C'
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main(int argc, char **argv) {
    const char *names[] = {"TANPOPO_DSPARK_ADAPTIVE", "GGML_VK_ENABLE_SITU", "RADV_PERFTEST"};
    for (size_t i = 0; i < sizeof(names)/sizeof(names[0]); ++i) {
        const char *v = getenv(names[i]);
        printf("env %s=<%s>\n", names[i], v ? v : "");
    }
    for (int i = 1; i < argc; ++i) printf("arg %zu <%s>\n",strlen(argv[i]),argv[i]);
    return argc > 1 && !strcmp(argv[1], "--fixture-exit") ? 16 : 0;
}
C
cc -Wall -Wextra -Werror -o "$fixture/elf" "$fixture/args.c"
cp -p -- "$fixture/elf" "$entry"
normal=unsloth-b12649-mix-c7059d6-vulkan-kvfix/linux-amd64/bin/llama-server
rocm=unsloth-b12649-mix-c7059d6-rocm-gfx1151/bin/llama-server
for rel in "$normal" "$rocm"; do mkdir -p "$base/$(dirname -- "$rel")"; cp -- "$fixture/elf" "$base/$rel"; done
target='模型 Q8/target.gguf'; proposed='模型 Q8/draft.gguf'
printf 'target\n' > "$models/$target"; printf 'draft\n' > "$models/$proposed"
marker=--tanpopo-inkling-vulkan-example
conf="$base/profiles/${marker#--}.conf"
engine_hash=$(sha256sum "$fixture/elf" | cut -d' ' -f1)
printf 'engine=%s\nmodel=%s\ndraft=%s\ndraft_sha256=%s\ndraft_n_max=3\nenv=TANPOPO_DSPARK_ADAPTIVE=1\nenv=RADV_PERFTEST=nogttspill\n' "$normal" "$target" "$proposed" "$(sha256sum "$models/$proposed" | cut -d' ' -f1)" > "$conf"
restore="$base/restore-inkling-runtimes.sh"
printf 'engine_sha256=%s\n' "$engine_hash" >> "$conf"
# 產生與 v3 完全相同的舊入口。
fallback="${entry%/*}/.llama-server.tanpopo-package"
mv "$entry" "$fallback"
{
    printf '%s\n' '#!/bin/bash' '# Tanpopo Inkling marker router v3'
    for backend in rocm vulkan; do
        bin=$rocm; if [[ $backend == vulkan ]]; then bin=$normal; fi
        printf 'if [[ $# -gt 0 && $1 == --tanpopo-inkling-%s-12649 ]]; then\n' "$backend"
        printf '%s\n' '    shift'
        printf '    exec %q "$@"\n' "$base/$bin"
        printf '%s\n' fi
    done
    printf 'exec %q "$@"\n' "$fallback"
} > "$entry"; chmod 755 "$entry"
"$restore" "$app"
sum=$(sha256sum "$entry"); "$restore" "$app"; [[ $(sha256sum "$entry") == "$sum" ]]
args=(-m "$models/$target" --alias 'A B' '' '$(literal)')
export RADV_PERFTEST=other
"$entry" "$marker" "${args[@]}" > "$fixture/result"
RADV_PERFTEST=other,nogttspill TANPOPO_DSPARK_ADAPTIVE=1 "$fixture/elf" -md "$models/$proposed" --spec-type draft-dspark --spec-draft-n-max 3 "${args[@]}" | cmp - "$fixture/result"
"$entry" "$marker" "${args[@]}" --spec-type draft-dspark --spec-draft-n-max 3 > "$fixture/result"
RADV_PERFTEST=other,nogttspill TANPOPO_DSPARK_ADAPTIVE=1 "$fixture/elf" -md "$models/$proposed" "${args[@]}" --spec-type draft-dspark --spec-draft-n-max 3 | cmp - "$fixture/result"
expect_fail() { if "$@" > /dev/null 2>&1; then echo '應拒絕的呼叫意外成功' >&2; exit 1; fi; }
expect_fail "$entry" "$marker" -m "$models/$proposed"
expect_fail "$entry" "$marker" -m "$models/$target" --spec_type draft-mtp
expect_fail "$entry" "$marker" -m "$models/$target" --spec_draft_model fake
"$entry" "$marker" "${args[@]}" --spec-type draft-dspark --spec-draft-n-max 2 | cmp - "$fixture/result"
"$entry" "$marker" "${args[@]}" --spec-type draft-dspark --spec-draft-n-max -1 | cmp - "$fixture/result"
expect_fail env LLAMA_ARG_HF_REPO=alternative "$entry" "$marker" "${args[@]}"
expect_fail "$entry" "$marker" --port 8080
# 一般呼叫及兩個原有標記的參數均逐字保留。
legacy="$base/unsloth-b12588-mix-c0c3de8/linux-amd64/bin/llama-server"
"$entry" --tanpopo-unsloth-inkling --ordinary | cmp - <("$fixture/elf" --tanpopo-unsloth-inkling --ordinary)
mkdir -p -- "${legacy%/*}"; cp -- "$fixture/elf" "$legacy"
"$entry" --tanpopo-unsloth-inkling --ordinary | cmp - <("$fixture/elf" --ordinary)
for route in '--tanpopo-inkling-vulkan-12649' '--tanpopo-inkling-rocm-12649'; do
    "$entry" "$route" "${args[@]}" | cmp - <("$fixture/elf" "${args[@]}")
done
"$entry" --ordinary "$marker" '' | cmp - <("$fixture/elf" --ordinary "$marker" '')
if "$entry" --fixture-exit; then exit 1; else [[ $? == 16 ]]; fi
cp "$conf" "$fixture/good"; printf 'env=UNKNOWN_ACTIVE=1\n' >> "$conf"; expect_fail "$restore" "$app"
[[ $(sha256sum "$entry") == "$sum" ]]; cp "$fixture/good" "$conf"
printf bad > "$models/$proposed"; expect_fail "$restore" "$app"; expect_fail "$entry" "$marker" "${args[@]}"
printf 'draft\n' > "$models/$proposed"; "$restore" "$app"
# 通用 Vulkan 設定沿用相同路由，並以設定選擇草稿演算法。
shared=--tanpopo-vulkan-fixture
shared_conf="$base/profiles/${shared#--}.conf"
cp "$conf" "$shared_conf"
printf 'spec_type=draft-dspine\n' >> "$shared_conf"
"$restore" "$app"
"$entry" "$shared" -m "$models/$target" > "$fixture/dspine-args"
grep -Fx -- 'arg 12 <draft-dspine>' "$fixture/dspine-args" >/dev/null
expect_fail "$entry" "$shared" -m "$models/$target" --spec-type draft-dspark
"$entry" "$shared" -m "$models/$target" --spec-draft-p-min 0.2 | cmp - <(
    RADV_PERFTEST=other,nogttspill TANPOPO_DSPARK_ADAPTIVE=1 "$fixture/elf" -md "$models/$proposed" \
        --spec-type draft-dspine --spec-draft-n-max 3 -m "$models/$target" --spec-draft-p-min 0.2)
cp "$shared_conf" "$fixture/dspine-default"
for threshold in 0 0.35 1; do
    cp "$fixture/dspine-default" "$shared_conf"
    printf 'draft_p_min=%s\n' "$threshold" >> "$shared_conf"
    expected=( -md "$models/$proposed" --spec-type draft-dspine --spec-draft-n-max 3 )
    "$entry" "$shared" -m "$models/$target" | cmp - <(
        RADV_PERFTEST=other,nogttspill TANPOPO_DSPARK_ADAPTIVE=1 "$fixture/elf" "${expected[@]}" --spec-draft-p-min "$threshold" -m "$models/$target")
    "$entry" "$shared" -m "$models/$target" --draft-p-min 0.9 | cmp - <(
        RADV_PERFTEST=other,nogttspill TANPOPO_DSPARK_ADAPTIVE=1 "$fixture/elf" "${expected[@]}" -m "$models/$target" --draft-p-min "$threshold")
done
expect_fail "$entry" "$shared" -m "$models/$target" --spec-draft-p-min
expect_fail "$entry" "$shared" -m "$models/$target" --spec-draft-p-min --alias example
expect_fail "$entry" "$shared" -m "$models/$target" --draft-p-min 0 --spec-draft-p-min 1
for invalid in -0.1 1.01 nan; do
    cp "$fixture/dspine-default" "$shared_conf"
    printf 'draft_p_min=%s\n' "$invalid" >> "$shared_conf"
    expect_fail "$entry" "$shared" -m "$models/$target"
done
cp "$fixture/dspine-default" "$shared_conf"
sed -i 's/^spec_type=.*/spec_type=unknown/' "$shared_conf"
expect_fail "$restore" "$app"
printf 'engine=%s\nengine_sha256=%s\nmodel=%s\nspec_type=draft-dspine\n' "$normal" "$engine_hash" "$target" > "$shared_conf"
expect_fail "$restore" "$app"
rm -- "$shared_conf"
# 一般模式不帶草稿，拒絕混入 DSpark。移除設定後重複還原可恢復原本雙後端。
printf 'engine=%s\nmodel=%s\nenv=GGML_VK_ENABLE_SITU=1\n' "$normal" "$target" > "$conf"
printf 'engine_sha256=%s\n' "$engine_hash" >> "$conf"
printf 'engine=%s\nengine_sha256=%s\nmodel=%s\ndraft_p_min=0\n' "$normal" "$engine_hash" "$target" > "$shared_conf"
expect_fail "$restore" "$app"
rm -- "$shared_conf"
"$restore" "$app"; "$entry" "$marker" "${args[@]}" | cmp - <(GGML_VK_ENABLE_SITU=1 "$fixture/elf" "${args[@]}")
expect_fail "$entry" "$marker" "${args[@]}" --spec-type draft-dspark
mv "$conf" "$fixture/removed"; "$restore" "$app"; "$entry" "$marker" | cmp - <("$fixture/elf" "$marker")
# 模擬下一版套件替換整個入口，及未知第三方 wrapper。
cp "$fixture/elf" "$fixture/new"; mv -fT "$fixture/new" "$entry"; "$restore" "$app"; "$restore" "$app"
tmpapp="$fixture/unknown"; bad="$tmpapp/llama-runtime/prebuilt/linux-amd64/bin/llama-server"; mkdir -p "${bad%/*}"
printf '#!/bin/sh\nexit 0\n' > "$bad"; chmod 755 "$bad"; original=$(sha256sum "$bad"); expect_fail "$restore" "$tmpapp"; [[ $(sha256sum "$bad") == "$original" ]]
cp -- "$bad" "$fixture/reviewed"; printf '# 自快照後新增的內容\n' >> "$bad"
expect_fail "$restore" --migrate-reviewed "$fixture/reviewed" "$fixture/elf" "$tmpapp"
cp -- "$fixture/reviewed" "$bad"; "$restore" --migrate-reviewed "$fixture/reviewed" "$fixture/elf" "$tmpapp"
"$bad" --ordinary | cmp - <("$fixture/elf" --ordinary)
echo 'PASS 安裝更新、重入、v3 遷移、雙後端、草稿配對、草稿信心門檻、模式與環境、失敗驗證、回復舊設定'
