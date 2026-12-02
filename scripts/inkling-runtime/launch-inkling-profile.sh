#!/bin/bash
# 讀取站台已驗證的設定。每行是名稱=值，不執行設定檔內的指令。
set -euo pipefail
fail() { echo "$*" >&2; exit 2; }
base=$(dirname -- "$(realpath -e -- "$0")")
check=0
if [[ ${1:-} == --check-profile ]]; then check=1; shift; fi
marker=${1:-}
[[ $marker =~ ^--tanpopo-(inkling-)?vulkan-[a-z][a-z0-9-]*$ ]] || fail '未知的 Vulkan 效能模式'
shift
config="$base/profiles/${marker#--}.conf"
[[ -f $config ]] || fail '找不到該 Vulkan 模式的設定'
engine= engine_sha256= model= draft= draft_sha256= draft_n_max= draft_p_min= spec_type=
declare -A seen=()
environment=()
while IFS= read -r line || [[ -n $line ]]; do
    [[ -z $line || $line == '#'* ]] && continue
    [[ $line == *=* ]] || fail '效能設定格式錯誤'
    key=${line%%=*}
    value=${line#*=}
    [[ -n $value ]] || fail '效能設定不得為空'
    case $key in
        engine|engine_sha256|model|draft|draft_sha256|draft_n_max|draft_p_min|spec_type) id=$key ;;
        env)
            case $value in
                GGML_VK_ENABLE_SITU=1|TANPOPO_INKLING_VK_ADAPTIVE_CHUNKS=1|TANPOPO_DSPARK_ADAPTIVE=1|RADV_PERFTEST=nogttspill) ;;
                GGML_VK_MAX_NODES_PER_SUBMIT=*) [[ ${value#*=} =~ ^[1-9][0-9]{0,4}$ ]] || fail 'Vulkan 提交節點數無效' ;;
                *) fail '不支援此環境設定' ;;
            esac
            id=${value%%=*}
            ;;
        *) fail '不支援的效能欄位' ;;
    esac
    [[ -z ${seen[$id]+x} ]] || fail '效能設定欄位重複'
    seen[$id]=1
    if [[ $key == env ]]; then
        if [[ $value == RADV_PERFTEST=nogttspill ]]; then
            current=${RADV_PERFTEST:-}
            case ",$current," in *,nogttspill,*) ;; *) current="${current:+$current,}nogttspill" ;; esac
            value="RADV_PERFTEST=$current"
        fi
        environment+=("$value")
    else
        printf -v "$key" '%s' "$value"
    fi
done < "$config"
resolve_file() {
    local root=$1 rel=$2 path
    [[ -n $rel && $rel != /* && /$rel/ != */../* ]] || return 1
    path=$(realpath -e -- "$root/$rel") || return 1
    [[ $path == "$root/"* && -f $path && -r $path ]] || return 1
    printf '%s\n' "$path"
}
engine=$(resolve_file "$base" "$engine") && [[ -x $engine && $(od -An -tx1 -N4 -- "$engine" | tr -d ' \n') == 7f454c46 ]] || fail '設定的引擎不是永久目錄內的有效 ELF'
[[ $engine_sha256 =~ ^[0-9a-f]{64}$ ]] || fail '引擎缺少合法 SHA-256'
if (( check )); then
    printf '%s  %s\n' "$engine_sha256" "$engine" | sha256sum --check --status || fail '引擎校驗失敗'
fi
models=$(realpath -e -- "$base/../models") || fail '找不到站台的模型目錄'
model=$(resolve_file "$models" "$model") || fail '找不到本設定配對的目標模型'
if [[ -n $draft || -n $draft_sha256 || -n $draft_n_max || -n $draft_p_min || -n $spec_type ]]; then
    spec_type=${spec_type:-draft-dspark}
    case "$spec_type" in draft-dspark|draft-dspine) ;; *) fail '不支援的草稿推測模式' ;; esac
    [[ $draft_sha256 =~ ^[0-9a-f]{64}$ ]] || fail '草稿模型缺少合法 SHA-256'
    draft=$(resolve_file "$models" "$draft") || fail '找不到配對的草稿模型'
    [[ $model != "$draft" ]] || fail '目標模型與草稿模型重複'
    [[ -z $draft_n_max || $draft_n_max =~ ^[1-9][0-9]{0,2}$ ]] || fail '草稿長度無效'
    [[ -z $draft_p_min || $draft_p_min =~ ^(0(\.[0-9]+)?|1(\.0+)?|\.[0-9]+)$ ]] || fail '草稿信心門檻必須介於 0 與 1 之間'
    printf '%s  %s\n' "$draft_sha256" "$draft" | sha256sum --check --status || fail '草稿模型校驗失敗'
fi
(( ! check )) || exit 0
if (( $# == 1 )) && [[ $1 == --version || $1 == --help ]]; then exec env "${environment[@]}" "$engine" "$@"; fi
# 站台效能設定只接受配對的本機模型。API 存取控制及其他服務參數原樣傳遞。
for name in LLAMA_ARG_MODEL_URL LLAMA_ARG_DOCKER_REPO LLAMA_ARG_HF_REPO LLAMA_ARG_HF_FILE LLAMA_ARG_MODELS_PRESET LLAMA_ARG_MODELS_DIR LLAMA_ARG_SHARD LLAMA_ARG_SPEC_DRAFT_HF_REPO LLAMA_ARG_SPEC_DRAFT_MODEL LLAMA_ARG_SPEC_TYPE; do
    [[ -z ${!name:-} ]] || fail '環境變數另有模型或推測模式設定'
done
selection=0
saw_type=0
declare -A supplied=()
want_type=${spec_type:-none}
args=("$@")
for (( i=0; i<${#args[@]}; i++ )); do
    opt=${args[i]}
    if [[ $opt == --* ]]; then opt=${opt//_/-}; fi
    case $opt in
        -m|--model)
            (( selection == 0 && i + 1 < ${#args[@]} )) || fail '本模式需要單一目標模型'
            i=$((i+1))
            [[ ${args[i]} -ef $model ]] || fail '目前選擇的模型不符合此效能設定'
            selection=1 ;;
        --spec-type)
            (( saw_type == 0 && i + 1 < ${#args[@]} )) || fail '推測模式重複或缺少值'
            i=$((i+1)); [[ ${args[i]} == "$want_type" ]] || fail '推測模式與此設定不相容'
            saw_type=1 ;;
        --spec-draft-n-max|--spec-draft-p-min|--draft-p-min)
            key=draft_p_min
            if [[ $opt == --spec-draft-n-max ]]; then key=draft_n_max; fi
            if [[ -n ${!key} ]]; then
                [[ -z ${supplied[$key]+x} && -n ${args[i+1]:-} ]] || fail '草稿參數重複或缺少值'
                case ${args[i+1]} in --*|-[a-zA-Z]*) fail '草稿參數缺少值' ;; esac
                i=$((i+1)); args[i]=${!key}
                supplied[$key]=1
            fi ;;
        -mu|-hf|-hfr|-hff|-dr|--model-url|--hf-repo|--hf-file|--docker-repo|--models-preset|--models-dir|--ple|--shard|-md|-hfd|-hfrd|--spec-draft-hf|--hf-repo-draft|--model-draft|--spec-draft-model) fail '本模式已固定配對的模型來源' ;;
    esac
done
(( selection == 1 )) || fail '本模式需要明確指定目標模型'
extra=()
if [[ -n $draft ]]; then
    extra+=(-md "$draft")
    if (( ! saw_type )); then extra+=(--spec-type "$want_type"); fi
    if [[ -n $draft_n_max && -z ${supplied[draft_n_max]+x} ]]; then extra+=(--spec-draft-n-max "$draft_n_max"); fi
    if [[ -n $draft_p_min && -z ${supplied[draft_p_min]+x} ]]; then extra+=(--spec-draft-p-min "$draft_p_min"); fi
fi
exec env "${environment[@]}" "$engine" "${extra[@]}" "${args[@]}"
