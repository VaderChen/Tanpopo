(() => {
  const LANGUAGE_KEY = "tanpopo.uiLanguage";
  const THEME_KEY = "tanpopo.uiTheme";
  const byId = (id) => document.getElementById(id);

  // 介面以繁體中文作為字串來源，避免各頁面各自維護一套翻譯流程。
  const rows = [
    ["執行狀態", "Runtime", "実行状態", "실행 상태"],
    ["啟動參數", "Launch profiles", "起動プロファイル", "시작 프로필"],
    ["簡易對話", "Chat", "チャット", "간단 대화"],
    ["模型下載", "Model download", "モデルのダウンロード", "모델 다운로드"],
    ["模型下載分類", "Model download sections", "モデルダウンロード分類", "모델 다운로드 분류"],
    ["下載中心", "Download center", "ダウンロードセンター", "다운로드 센터"],
    ["新增模型與查看下載進度", "Add models and view download progress", "モデルの追加とダウンロード進捗", "모델 추가 및 다운로드 진행 상황"],
    ["已下載模型", "Downloaded models", "ダウンロード済みモデル", "다운로드한 모델"],
    ["依 MLX、GGUF 格式瀏覽", "Browse by MLX and GGUF format", "MLX・GGUF 形式別に表示", "MLX 및 GGUF 형식별 보기"],
    ["列出目前模型目錄中可辨識的 MLX 與 GGUF 模型。", "Lists recognizable MLX and GGUF models in the configured model folders.", "設定されたモデルフォルダー内で認識可能な MLX・GGUF モデルを表示します。", "설정된 모델 폴더에서 인식 가능한 MLX 및 GGUF 모델을 표시합니다."],
    ["個模型", "models", "モデル", "개 모델"],
    ["尚未下載模型", "No models downloaded yet", "ダウンロード済みのモデルはありません", "아직 다운로드한 모델이 없습니다"],
    ["下載完成後會顯示在這裡。", "Downloaded models will appear here.", "ダウンロードが完了すると、ここに表示されます。", "다운로드가 완료되면 여기에 표시됩니다."],
    ["修改於", "Modified", "更新", "수정"],
    ["確定要刪除此模型嗎？模型檔案將從硬碟移除，且無法復原。", "Delete this model? Its files will be removed from disk and cannot be recovered.", "このモデルを削除しますか？モデルファイルはディスクから削除され、元に戻せません。", "이 모델을 삭제하시겠습니까? 모델 파일이 디스크에서 제거되며 복구할 수 없습니다."],
    ["確定要刪除此模型的完整目錄嗎？目錄內所有檔案都會從硬碟移除，且無法復原。", "Delete this model's entire directory? Every file in the directory will be removed from disk and cannot be recovered.", "このモデルのディレクトリ全体を削除しますか？ディレクトリ内の全ファイルがディスクから削除され、元に戻せません。", "이 모델의 전체 디렉터리를 삭제하시겠습니까? 디렉터리 안의 모든 파일이 디스크에서 제거되며 복구할 수 없습니다."],
    ["刪除中…", "Deleting…", "削除しています…", "삭제하는 중…"],
    ["模型已刪除", "Model deleted", "モデルを削除しました", "모델을 삭제했습니다"],
    ["移除 Fast GGUF", "Remove Fast GGUF", "Fast GGUF を削除", "Fast GGUF 제거"],
    ["確定要移除此模型的 Fast GGUF 嗎？原始 GGUF 與模型目錄不會刪除；下次以 MLX 載入時需要重新建立 Fast GGUF。", "Remove this model's Fast GGUF? The original GGUF and model directory will be kept; Fast GGUF must be rebuilt the next time MLX loads it.", "このモデルの Fast GGUF を削除しますか？元の GGUF とモデルディレクトリは保持されます。次回 MLX で読み込む際に Fast GGUF の再構築が必要です。", "이 모델의 Fast GGUF를 제거하시겠습니까? 원본 GGUF와 모델 디렉터리는 유지되며 다음 MLX 로드 시 Fast GGUF를 다시 만들어야 합니다."],
    ["正在移除 Fast GGUF…", "Removing Fast GGUF…", "Fast GGUF を削除しています…", "Fast GGUF를 제거하는 중…"],
    ["Fast GGUF 已移除", "Fast GGUF removed", "Fast GGUF を削除しました", "Fast GGUF를 제거했습니다"],
    ["系統設定", "System settings", "システム設定", "시스템 설정"],
    ["登出", "Sign out", "ログアウト", "로그아웃"],
    ["重新整理", "Refresh", "更新", "새로 고침"],
    ["正在重新整理", "Refreshing", "更新しています", "새로 고치는 중"],
    ["正在更新 Runtime、模型與日誌資料…", "Updating runtime, model, and log data…", "Runtime、モデル、ログ情報を更新しています…", "Runtime, 모델 및 로그 데이터를 업데이트하는 중…"],
    ["讀取中", "Loading", "読み込み中", "불러오는 중"],
    ["請稍候", "Please wait", "しばらくお待ちください", "잠시 기다려 주세요"],
    ["準備中…", "Preparing…", "準備しています…", "준비하는 중…"],
    ["模型準備進度", "Model preparation progress", "モデル準備の進捗", "모델 준비 진행률"],
    ["模型組裝進度", "Model assembly progress", "モデル構築の進捗", "모델 구성 진행률"],
    ["清除", "Clear", "消去", "지우기"],
    ["取消", "Cancel", "キャンセル", "취소"],
    ["約", "About", "約", "약"],
    ["新增", "Add", "追加", "추가"],
    ["刪除", "Delete", "削除", "삭제"],
    ["儲存參數", "Save profile", "プロファイルを保存", "프로필 저장"],
    ["傳送", "Send", "送信", "전송"],
    ["登入", "Sign in", "ログイン", "로그인"],
    ["帳號", "Account", "アカウント", "계정"],
    ["密碼", "Password", "パスワード", "비밀번호"],
    ["記住我", "Remember me", "ログイン状態を保持", "로그인 유지"],
    ["管理介面", "Admin console", "管理画面", "관리 화면"],
    ["歡迎回來", "Welcome back", "おかえりなさい", "다시 오신 것을 환영합니다"],
    ["使用本機設定檔中的管理帳號登入。", "Sign in with the administrator account stored in the local configuration.", "ローカル設定に保存された管理者アカウントでログインします。", "로컬 설정에 저장된 관리자 계정으로 로그인합니다."],
    ["帳號或密碼錯誤", "Incorrect account or password", "アカウントまたはパスワードが正しくありません", "계정 또는 비밀번호가 올바르지 않습니다"],
    ["讀取模型狀態中…", "Loading model status…", "モデルの状態を読み込んでいます…", "모델 상태를 불러오는 중…"],
    ["載入模型中…", "Loading model…", "モデルを読み込んでいます…", "모델을 불러오는 중…"],
    ["正在載入模型", "Loading model", "モデルを読み込んでいます", "모델을 불러오는 중"],
    ["部分模型可能需要轉換，請耐心等候。", "Some models may require conversion. Please wait patiently.", "一部のモデルは変換が必要な場合があります。しばらくお待ちください。", "일부 모델은 변환이 필요할 수 있습니다. 잠시 기다려 주세요."],
    ["模型需要轉換", "Model conversion required", "モデルの変換が必要です", "모델 변환 필요"],
    ["本次啟動找不到可重用的 Fast GGUF。轉換完成後會永久保存權重，避免下次重新轉換。", "No reusable Fast GGUF was found for this launch. Converted weights will be stored persistently to avoid reconversion next time.", "今回の起動で再利用可能な Fast GGUF が見つかりません。変換済みウェイトは永続保存され、次回の再変換を回避します。", "이번 실행에 재사용 가능한 Fast GGUF가 없습니다. 변환된 가중치는 영구 저장되어 다음 실행에서 다시 변환하지 않습니다."],
    ["不建立 Fast GGUF 直接啟動", "Start without creating Fast GGUF", "Fast GGUF を作成せず起動", "Fast GGUF를 만들지 않고 시작"],
    ["選擇「不建立 Fast GGUF 直接啟動」不會寫入 Fast GGUF；GGUF 權重仍會在記憶體中即時準備為 MLX 可執行格式，下次啟動會再次處理。", "Starting without creating Fast GGUF does not write converted weights to disk. GGUF weights are still prepared in memory for MLX execution and must be processed again on the next launch.", "「Fast GGUF を作成せず起動」を選ぶと変換済みウェイトはディスクに書き込まれません。GGUF ウェイトは MLX 実行用にメモリ内で準備され、次回起動時に再処理されます。", "Fast GGUF를 만들지 않고 시작하면 변환된 가중치를 디스크에 기록하지 않습니다. GGUF 가중치는 MLX 실행을 위해 메모리에서 준비되며 다음 실행 때 다시 처리됩니다."],
    ["預估新增硬碟容量", "Estimated additional disk space", "追加ディスク容量の見積もり", "예상 추가 디스크 용량"],
    ["實際容量可能因權重形狀與檔案系統配置略有差異。", "Actual usage may vary slightly with tensor shapes and filesystem allocation.", "実際の容量はウェイト形状やファイルシステムの割り当てにより多少異なる場合があります。", "실제 용량은 가중치 형태와 파일 시스템 할당에 따라 조금 달라질 수 있습니다."],
    ["轉換並啟動", "Convert and start", "変換して起動", "변환 후 시작"],
    ["正在檢查 Fast GGUF", "Checking Fast GGUF", "Fast GGUF を確認しています", "Fast GGUF를 확인하는 중"],
    ["正在確認此模型是否已有可重用的轉換權重。", "Checking whether reusable converted weights already exist for this model.", "このモデルに再利用可能な変換済みウェイトがあるか確認しています。", "이 모델에 재사용 가능한 변환 가중치가 있는지 확인하는 중입니다."],
    ["正在轉換模型", "Converting model", "モデルを変換しています", "모델을 변환하는 중"],
    ["此模型需要轉換並建立 Fast GGUF；完成前請勿關閉程式。", "This model must be converted to Fast GGUF. Do not close the application until it finishes.", "このモデルは Fast GGUF への変換が必要です。完了するまでアプリを閉じないでください。", "이 모델은 Fast GGUF로 변환해야 합니다. 완료될 때까지 앱을 종료하지 마세요."],
    ["正在建立 Fast GGUF", "Creating Fast GGUF", "Fast GGUF を作成しています", "Fast GGUF를 만드는 중"],
    ["模型已完成轉換，正在寫入 Fast GGUF；後續載入可直接重用。", "Conversion is complete and Fast GGUF is being written. Future loads can reuse it directly.", "変換が完了し、Fast GGUF を書き込んでいます。次回以降は直接再利用できます。", "변환이 완료되어 Fast GGUF를 기록하는 중입니다. 이후 로드에서는 바로 재사용할 수 있습니다."],
    ["正在載入 Fast GGUF", "Loading Fast GGUF", "Fast GGUF を読み込んでいます", "Fast GGUF를 불러오는 중"],
    ["已找到完成的 Fast GGUF，本次不需要重新轉換。", "A completed Fast GGUF was found, so no reconversion is needed this time.", "完成済みの Fast GGUF が見つかったため、今回は再変換しません。", "완성된 Fast GGUF를 찾았으므로 이번에는 다시 변환하지 않습니다."],
    ["正在直接載入模型", "Loading model directly", "モデルを直接読み込んでいます", "모델을 직접 불러오는 중"],
    ["本次不建立 Fast GGUF；正在從 GGUF 即時準備 MLX 執行所需的權重。", "Fast GGUF will not be created. Weights required for MLX execution are being prepared directly from GGUF.", "今回は Fast GGUF を作成しません。GGUF から MLX 実行に必要なウェイトを直接準備しています。", "이번에는 Fast GGUF를 만들지 않습니다. GGUF에서 MLX 실행에 필요한 가중치를 직접 준비하는 중입니다."],
    ["收合提示", "Hide notice", "通知を閉じる", "안내 닫기"],
    ["模型載入完成後即可測試。", "Testing will be available after the model finishes loading.", "モデルの読み込み完了後にテストできます。", "모델 로딩이 완료되면 테스트할 수 있습니다."],
    ["模型載入完成後即可開始對話。", "Chat will be available after the model finishes loading.", "モデルの読み込み完了後にチャットを開始できます。", "모델 로딩이 완료되면 대화를 시작할 수 있습니다."],
    ["模型服務仍在載入中，請稍候", "The model service is still loading. Please wait.", "モデルサービスを読み込み中です。しばらくお待ちください。", "모델 서비스를 아직 불러오는 중입니다. 잠시 기다려 주세요."],
    ["模型 Runtime 已停止或無法連線，請返回執行狀態確認", "The model runtime has stopped or cannot be reached. Check the Runtime page.", "モデル Runtime が停止したか接続できません。実行状態ページを確認してください。", "모델 Runtime이 중지되었거나 연결할 수 없습니다. 실행 상태 페이지를 확인하세요."],
    ["正在取得模型服務狀態…", "Retrieving model service status…", "モデルサービスの状態を取得しています…", "모델 서비스 상태를 가져오는 중…"],
    ["Runtime", "Runtime", "Runtime", "Runtime"],
    ["啟動參數", "Launch profile", "起動プロファイル", "시작 프로필"],
    ["模型", "Model", "モデル", "모델"],
    ["選擇 llama-server 支援的 GGUF 模型", "Select a GGUF model supported by llama-server", "llama-server 対応の GGUF モデルを選択", "llama-server가 지원하는 GGUF 모델 선택"],
    ["選擇 mlx-server 支援的 MLX 或 GGUF 模型", "Select an MLX or GGUF model supported by mlx-server", "mlx-server 対応の MLX または GGUF モデルを選択", "mlx-server가 지원하는 MLX 또는 GGUF 모델 선택"],
    ["模型清單讀取中…", "Loading model list…", "モデル一覧を読み込んでいます…", "모델 목록을 불러오는 중…"],
    ["選擇 mmproj（選用）", "Select mmproj (optional)", "mmproj を選択（任意）", "mmproj 선택(선택 사항)"],
    ["mmproj 清單讀取中…", "Loading mmproj list…", "mmproj 一覧を読み込んでいます…", "mmproj 목록을 불러오는 중…"],
    ["選擇模型後會自動檢查是否支援。", "Support is checked automatically after selecting a model.", "モデル選択後に対応状況を自動確認します。", "모델 선택 후 지원 여부를 자동으로 확인합니다."],
    ["使用配對的 Draft 模型預測多個 Token，提升生成速度。", "Uses a paired Draft model to predict multiple tokens and improve generation speed.", "対応する Draft モデルで複数の Token を予測し、生成速度を向上させます。", "호환되는 Draft 모델로 여러 Token을 예측해 생성 속도를 높입니다."],
    ["MLX MTP（Greedy，Block 2）", "MLX MTP (greedy, block 2)", "MLX MTP（Greedy、Block 2）", "MLX MTP(그리디, 블록 2)"],
    ["找不到配對的 MTP Draft，請先下載後再啟用。", "No matching MTP Draft was found. Download one before enabling MTP.", "対応する MTP Draft が見つかりません。先にダウンロードしてください。", "일치하는 MTP Draft를 찾지 못했습니다. 먼저 다운로드하세요."],
    ["找不到配對的 MTP Draft 模型。是否前往「模型下載」？", "No matching MTP Draft model was found. Open Model download?", "対応する MTP Draft モデルが見つかりません。「モデルのダウンロード」を開きますか？", "일치하는 MTP Draft 모델을 찾지 못했습니다. 모델 다운로드로 이동할까요?"],
    ["找不到配對的 DFlash Draft，請先下載後再啟用。", "No matching DFlash Draft was found. Download one before enabling DFlash.", "対応する DFlash Draft が見つかりません。先にダウンロードしてください。", "일치하는 DFlash Draft를 찾지 못했습니다. 먼저 다운로드하세요."],
    ["找不到配對的 DFlash Draft 模型。是否前往「模型下載」？", "No matching DFlash Draft model was found. Open Model download?", "対応する DFlash Draft モデルが見つかりません。「モデルのダウンロード」を開きますか？", "일치하는 DFlash Draft 모델을 찾지 못했습니다. 모델 다운로드로 이동할까요?"],
    ["選定的 Target 模型不支援 MTP，請改用相容的 MLX 模型或內嵌 MTP 的 GGUF。", "The selected Target model does not support MTP. Select a compatible MLX model or a GGUF with embedded MTP weights.", "選択した Target モデルは MTP に対応していません。対応する MLX モデル、または MTP 内蔵 GGUF を選択してください。", "선택한 Target 모델은 MTP를 지원하지 않습니다. 호환되는 MLX 모델 또는 MTP 내장 GGUF를 선택하세요."],
    ["啟動參數已選用 MTP，將使用 GGUF 內嵌預測層。", "MTP is selected and will use the prediction layers embedded in the GGUF.", "MTP が選択されており、GGUF 内蔵の予測レイヤーを使用します。", "MTP가 선택되었으며 GGUF에 내장된 예측 레이어를 사용합니다."],
    ["本次使用 GGUF 內嵌 MTP 預測層。", "This run uses the MTP prediction layers embedded in the GGUF.", "今回は GGUF 内蔵の MTP 予測レイヤーを使用します。", "이번 실행은 GGUF에 내장된 MTP 예측 레이어를 사용합니다."],
    ["MTP 已由啟動參數啟用；兩者不可同時使用。", "MTP is enabled by the launch profile; these features cannot be used together.", "MTP は起動プロファイルで有効です。両方を同時には使用できません。", "MTP가 시작 프로필에서 활성화되어 두 기능을 동시에 사용할 수 없습니다."],
    ["啟用", "On", "オン", "켜기"],
    ["進階設定", "Advanced settings", "詳細設定", "고급 설정"],
    ["設定快速GGUF模式、KV Cache 量化、MMap 與 DFlash。", "Configure Fast GGUF mode, KV Cache quantization, MMap, and DFlash.", "高速 GGUF モード、KV Cache 量子化、MMap、DFlash を設定します。", "빠른 GGUF 모드, KV Cache 양자화, MMap 및 DFlash를 설정합니다."],
    ["快速GGUF模式", "Fast GGUF mode", "高速 GGUF モード", "빠른 GGUF 모드"],
    ["啟用快速GGUF模式", "Enable Fast GGUF mode", "高速 GGUF モードを有効化", "빠른 GGUF 모드 켜기"],
    ["以 INT4、自動 Group 與 recurrent 控制投影 BF16 提高 MLX + GGUF 生成速度；屬實驗模式，可能明顯影響精度。", "Uses INT4, automatic grouping, and BF16 recurrent control projections to speed up MLX + GGUF generation. This is experimental and may materially affect accuracy.", "INT4、自動 Group、recurrent 制御投影の BF16 化で MLX + GGUF の生成を高速化します。実験的な機能であり、精度に大きく影響する可能性があります。", "INT4, 자동 Group 및 recurrent 제어 투영 BF16을 사용해 MLX + GGUF 생성을 가속합니다. 실험 기능이며 정확도에 큰 영향을 줄 수 있습니다."],
    ["本次啟動已使用快速GGUF模式。", "Fast GGUF mode is enabled for this launch.", "今回の起動では高速 GGUF モードを使用しています。", "이번 실행에는 빠른 GGUF 모드를 사용합니다."],
    ["本次啟動未使用快速GGUF模式。", "Fast GGUF mode is not enabled for this launch.", "今回の起動では高速 GGUF モードを使用していません。", "이번 실행에는 빠른 GGUF 모드를 사용하지 않습니다."],
    ["僅適用於 mlx-server 載入 GGUF。", "Only available when mlx-server loads a GGUF model.", "mlx-server で GGUF を読み込む場合にのみ使用できます。", "mlx-server가 GGUF를 로드할 때만 사용할 수 있습니다."],
    ["已開啟；採用 INT4、自動 Group，並將 recurrent 控制投影保留為 BF16。", "Enabled; uses INT4 and automatic grouping while retaining recurrent control projections as BF16.", "有効です。INT4 と自動 Group を使用し、recurrent 制御投影は BF16 のまま保持します。", "활성화됨; INT4와 자동 Group을 사용하고 recurrent 제어 투영은 BF16으로 유지합니다."],
    ["預設採用較保守的 INT8 與 Group 32。", "The default uses more conservative INT8 and Group 32 settings.", "既定では、より保守的な INT8 と Group 32 を使用します。", "기본값은 더 보수적인 INT8 및 Group 32를 사용합니다."],
    ["啟用 DFlash", "Enable DFlash", "DFlash を有効化", "DFlash 켜기"],
    ["將 GGUF 映射為可回收的檔案頁面，降低載入時的記憶體壓力；執行中用量不一定下降。", "Maps GGUF as reclaimable file-backed pages to reduce memory pressure while loading; runtime usage may not decrease.", "GGUF を再利用可能なファイルバックページとしてマッピングし、読み込み時のメモリ負荷を抑えます。実行中の使用量は減らない場合があります。", "GGUF를 회수 가능한 파일 기반 페이지로 매핑해 로딩 시 메모리 부담을 줄입니다. 실행 중 사용량은 줄지 않을 수 있습니다."],
    ["將模型權重映射為可回收的檔案頁面，降低載入時的記憶體壓力；執行中用量不一定下降。", "Maps model weights as reclaimable file-backed pages to reduce memory pressure while loading; runtime usage may not decrease.", "モデル重みを再利用可能なファイルバックページとしてマッピングし、読み込み時のメモリ負荷を抑えます。実行中の使用量は減らない場合があります。", "모델 가중치를 회수 가능한 파일 기반 페이지로 매핑해 로딩 시 메모리 부담을 줄입니다. 실행 중 사용량은 줄지 않을 수 있습니다."],
    ["啟用 MMap", "Enable MMap", "MMap を有効化", "MMap 켜기"],
    ["本次啟動已使用 MMap。", "MMap is enabled for this launch.", "今回の起動では MMap を使用しています。", "이번 실행에는 MMap을 사용합니다."],
    ["本次啟動未使用 MMap。", "MMap is not enabled for this launch.", "今回の起動では MMap を使用していません。", "이번 실행에는 MMap을 사용하지 않습니다."],
    ["KV Cache 量化", "KV Cache quantization", "KV Cache 量子化", "KV Cache 양자화"],
    ["啟用 KV Cache 量化", "Enable KV Cache quantization", "KV Cache 量子化を有効化", "KV Cache 양자화 켜기"],
    ["降低長 Context 的 KV Cache 記憶體用量；量化格式由啟動參數決定。", "Reduces KV Cache memory usage for long contexts; the launch profile selects the quantization format.", "長い Context の KV Cache メモリ使用量を削減します。量子化形式は起動プロファイルで選択します。", "긴 Context의 KV Cache 메모리 사용량을 줄이며 양자화 형식은 시작 프로필에서 선택합니다."],
    ["KV Cache 量化已啟用；兩者不可同時使用。", "KV Cache quantization is enabled; the two features cannot be used together.", "KV Cache 量子化が有効です。両方を同時には使用できません。", "KV Cache 양자화가 켜져 있어 두 기능을 동시에 사용할 수 없습니다."],
    ["DFlash 已啟用；兩者不可同時使用。", "DFlash is enabled; the two features cannot be used together.", "DFlash が有効です。両方を同時には使用できません。", "DFlash가 켜져 있어 두 기능을 동시에 사용할 수 없습니다."],
    ["本次啟動未使用 KV Cache 量化。", "KV Cache quantization is not enabled for this launch.", "今回の起動では KV Cache 量子化を使用していません。", "이번 실행에는 KV Cache 양자화를 사용하지 않습니다."],
    ["本次啟動已使用 KV Cache Q8。", "KV Cache Q8 is enabled for this launch.", "今回の起動では KV Cache Q8 を使用しています。", "이번 실행에는 KV Cache Q8을 사용합니다."],
    ["本次啟動已使用 KV Cache Q4。", "KV Cache Q4 is enabled for this launch.", "今回の起動では KV Cache Q4 を使用しています。", "이번 실행에는 KV Cache Q4를 사용합니다."],
    ["已開啟；本次將使用 Q8。", "Enabled; this launch will use Q8.", "有効です。今回は Q8 を使用します。", "켜짐. 이번 실행에는 Q8을 사용합니다."],
    ["已開啟；本次將使用 Q4。", "Enabled; this launch will use Q4.", "有効です。今回は Q4 を使用します。", "켜짐. 이번 실행에는 Q4를 사용합니다."],
    ["可用格式：Q8（預設關閉）。", "Available format: Q8 (off by default).", "使用可能な形式：Q8（既定ではオフ）。", "사용 가능한 형식: Q8(기본값 꺼짐)."],
    ["可用格式：Q4（預設關閉）。", "Available format: Q4 (off by default).", "使用可能な形式：Q4（既定ではオフ）。", "사용 가능한 형식: Q4(기본값 꺼짐)."],
    ["請先選擇 GGUF 模型。", "Select a GGUF model first.", "先に GGUF モデルを選択してください。", "먼저 GGUF 모델을 선택하세요."],
    ["已開啟；速度會受儲存裝置及分頁壓力影響。", "Enabled. Speed depends on storage performance and paging pressure.", "有効です。速度はストレージ性能とページング負荷に左右されます。", "켜짐. 속도는 저장 장치 성능과 페이징 부하에 따라 달라집니다."],
    ["預設關閉。", "Off by default.", "既定ではオフです。", "기본값은 꺼짐입니다."],
    ["本次啟動未使用 DFlash。", "DFlash is not enabled for this launch.", "今回の起動では DFlash を使用していません。", "이번 실행에는 DFlash를 사용하지 않습니다."],
    ["無法確認模型架構，DFlash 不可用。", "The model architecture could not be identified, so DFlash is unavailable.", "モデル構成を確認できないため、DFlash は使用できません。", "모델 아키텍처를 확인할 수 없어 DFlash를 사용할 수 없습니다."],
    ["模型支援 DFlash，但尚未找到配對的 Draft。", "The model supports DFlash, but no matching Draft was found.", "モデルは DFlash に対応していますが、一致する Draft が見つかりません。", "모델은 DFlash를 지원하지만 일치하는 Draft를 찾지 못했습니다."],
    ["關閉", "Off", "オフ", "끄기"],
    ["載入並啟動", "Load and start", "読み込んで起動", "불러와서 시작"],
    ["停止服務", "Stop service", "サービスを停止", "서비스 중지"],
    ["模型服務日誌", "Model service log", "モデルサービスログ", "모델 서비스 로그"],
    ["保留最近 128 KiB", "Keeping the latest 128 KiB", "最新 128 KiB を保持", "최근 128 KiB 유지"],
    ["展開日誌", "Show logs", "ログを表示", "로그 펼치기"],
    ["收合日誌", "Hide logs", "ログを隠す", "로그 접기"],
    ["尚無日誌。", "No logs yet.", "ログはまだありません。", "아직 로그가 없습니다."],
    ["參數列表", "Profiles", "プロファイル一覧", "프로필 목록"],
    ["編輯啟動參數", "Edit launch profile", "起動プロファイルを編集", "시작 프로필 편집"],
    ["參數名稱", "Profile name", "プロファイル名", "프로필 이름"],
    ["Draft GGUF（選用）", "Draft GGUF (optional)", "Draft GGUF（任意）", "Draft GGUF(선택 사항)"],
    ["監聽 Host", "Listen host", "待受ホスト", "수신 호스트"],
    ["監聽 Port", "Listen port", "待受ポート", "수신 포트"],
    ["Threads（0 = 自動）", "Threads (0 = auto)", "スレッド（0 = 自動）", "스레드(0 = 자동)"],
    ["MMap 記憶體保留目標", "MMap memory reserve target", "MMap メモリ予約目標", "MMap 메모리 예약 목표"],
    ["降低長 Context 的 KV Cache 記憶體用量；Q4 較省記憶體，Q8 保留較高精度。", "Reduces KV Cache memory usage for long contexts. Q4 uses less memory, while Q8 preserves higher precision.", "長い Context の KV Cache メモリ使用量を削減します。Q4 はより省メモリで、Q8 はより高い精度を維持します。", "긴 Context의 KV Cache 메모리 사용량을 줄입니다. Q4는 메모리를 더 절약하고 Q8은 더 높은 정밀도를 유지합니다."],
    ["MMap 保留", "MMap reserve", "MMap 予約", "MMap 예약"],
    ["自動", "Auto", "自動", "자동"],
    ["會嘗試為每個運算裝置保留的記憶體目標，但不是硬性的使用上限。", "Attempts to reserve this amount on each compute device, but it is not a hard usage limit.", "各演算デバイスにこのメモリ量を確保しようとしますが、厳密な使用上限ではありません。", "각 연산 장치에 이 메모리 용량을 남겨 두려고 하지만 엄격한 사용 한도는 아닙니다."],
    ["記憶體保留目標", "Memory reserve target", "メモリ予約目標", "메모리 예약 목표"],
    ["額外參數（每行一個 argument）", "Extra arguments (one per line)", "追加引数（1 行につき 1 つ）", "추가 인수(한 줄에 하나)"],
    ["命令預覽", "Command preview", "コマンドプレビュー", "명령 미리 보기"],
    ["下載模型", "Download models", "モデルをダウンロード", "모델 다운로드"],
    ["模型格式", "Model format", "モデル形式", "모델 형식"],
    ["搜尋 Repository", "Search repositories", "Repository を検索", "Repository 검색"],
    ["關閉搜尋", "Close search", "検索を閉じる", "검색 닫기"],
    ["搜尋關鍵字", "Search keyword", "検索キーワード", "검색 키워드"],
    ["輸入模型名稱或關鍵字", "Enter a model name or keyword", "モデル名またはキーワードを入力", "모델 이름 또는 키워드 입력"],
    ["搜尋", "Search", "検索", "검색"],
    ["搜尋中…", "Searching…", "検索しています…", "검색 중…"],
    ["依目前模型格式篩選搜尋結果；Revision 固定使用 main。", "Results are filtered by the current model format; Revision is fixed to main.", "現在のモデル形式で検索結果を絞り込みます。Revision は main に固定されます。", "현재 모델 형식으로 검색 결과를 필터링하며 Revision은 main으로 고정됩니다."],
    ["輸入關鍵字後搜尋 Hugging Face Repository。", "Enter a keyword to search Hugging Face repositories.", "キーワードを入力して Hugging Face Repository を検索します。", "키워드를 입력하여 Hugging Face Repository를 검색하세요."],
    ["請輸入搜尋關鍵字", "Enter a search keyword", "検索キーワードを入力してください", "검색 키워드를 입력하세요"],
    ["正在搜尋 Hugging Face Repository…", "Searching Hugging Face repositories…", "Hugging Face Repository を検索しています…", "Hugging Face Repository를 검색하는 중…"],
    ["找到 Repository", "Repositories found", "見つかった Repository", "찾은 Repository"],
    ["找不到符合的 Repository。", "No matching repositories found.", "一致する Repository が見つかりません。", "일치하는 Repository를 찾지 못했습니다."],
    ["Repository 搜尋失敗", "Repository search failed", "Repository の検索に失敗しました", "Repository 검색 실패"],
    ["排序", "Sort", "並び順", "정렬"],
    ["下載數", "Downloads", "ダウンロード数", "다운로드 수"],
    ["讚數", "Likes", "いいね数", "좋아요 수"],
    ["字母", "Alphabetical", "アルファベット", "알파벳"],
    ["已選用 Repository", "Repository selected", "Repository を選択しました", "Repository 선택됨"],
    ["選用", "Select", "選択", "선택"],
    ["已選用", "Selected", "選択済み", "선택됨"],
    ["次下載", "downloads", "ダウンロード", "다운로드"],
    ["個讚", "likes", "件のいいね", "좋아요"],
    ["更新於", "Updated", "更新", "업데이트"],
    ["快速選擇常用模型", "Quickly select a popular model", "よく使われるモデルを選択", "자주 사용하는 모델 빠른 선택"],
    ["常用模型", "Popular models", "よく使われるモデル", "자주 사용하는 모델"],
    ["從外部 JSON 名單選擇後，自動填入下載資訊。", "Select from the external JSON catalog to fill in the download details.", "外部 JSON カタログから選択すると、ダウンロード情報を自動入力します。", "외부 JSON 목록에서 선택하면 다운로드 정보를 자동으로 입력합니다."],
    ["GGUF 模型", "GGUF models", "GGUF モデル", "GGUF 모델"],
    ["MLX 模型", "MLX models", "MLX モデル", "MLX 모델"],
    ["8B 級", "8B class", "8B クラス", "8B급"],
    ["30B 級", "30B class", "30B クラス", "30B급"],
    ["70B 以上", "70B and above", "70B 以上", "70B 이상"],
    ["MLX 模型（Apple Silicon）", "MLX models (Apple Silicon)", "MLX モデル（Apple Silicon）", "MLX 모델(Apple Silicon)"],
    ["清單讀取中…", "Loading catalog…", "カタログを読み込んでいます…", "목록을 불러오는 중…"],
    ["無法載入常用模型清單", "Unable to load the popular-model catalog", "よく使われるモデルのカタログを読み込めません", "자주 사용하는 모델 목록을 불러올 수 없습니다"],
    ["不支援的常用模型清單格式", "Unsupported popular-model catalog format", "未対応のモデルカタログ形式です", "지원하지 않는 모델 목록 형식입니다"],
    ["目前沒有可用的常用模型。", "No popular models are currently available.", "利用可能なモデルはありません。", "현재 사용할 수 있는 추천 모델이 없습니다."],
    ["已填入快速下載資訊", "Download details filled in", "ダウンロード情報を入力しました", "다운로드 정보를 입력했습니다"],
    ["GGUF 檔名", "GGUF filename", "GGUF ファイル名", "GGUF 파일 이름"],
    ["請先輸入 Repository", "Enter a repository first", "先に Repository を入力してください", "먼저 Repository를 입력하세요"],
    ["正在掃描 GGUF 檔案…", "Scanning GGUF files…", "GGUF ファイルをスキャンしています…", "GGUF 파일을 검색하는 중…"],
    ["找不到可下載的 GGUF 主模型檔案", "No downloadable primary GGUF model files found", "ダウンロード可能なメイン GGUF モデルが見つかりません", "다운로드할 수 있는 기본 GGUF 모델 파일을 찾지 못했습니다"],
    ["無法載入 GGUF 檔案清單", "Unable to load the GGUF file list", "GGUF ファイル一覧を読み込めません", "GGUF 파일 목록을 불러올 수 없습니다"],
    ["重新掃描 GGUF 檔案", "Rescan GGUF files", "GGUF ファイルを再スキャン", "GGUF 파일 다시 검색"],
    ["GGUF 檔案清單已更新", "GGUF file list updated", "GGUF ファイル一覧を更新しました", "GGUF 파일 목록을 업데이트했습니다"],
    ["會掃描 Repository 的主 GGUF 檔案並預選 Q4_0；下載前也會尋找配對的 mmproj 與 DFlash Draft。", "Scans the repository for primary GGUF files and preselects Q4_0. Matching mmproj and DFlash Draft files are also discovered before download.", "Repository のメイン GGUF ファイルをスキャンして Q4_0 を事前選択します。ダウンロード前に対応する mmproj と DFlash Draft も検索します。", "Repository의 기본 GGUF 파일을 검색하고 Q4_0을 미리 선택합니다. 다운로드 전에 일치하는 mmproj 및 DFlash Draft도 검색합니다."],
    ["加入最愛", "Add to favorites", "お気に入りに追加", "즐겨찾기에 추가"],
    ["已加入最愛", "Added to favorites", "お気に入りに追加済み", "즐겨찾기에 추가됨"],
    ["加入我的最愛", "Add to My Favorites", "お気に入りに追加", "내 즐겨찾기에 추가"],
    ["我的最愛", "My Favorites", "お気に入り", "내 즐겨찾기"],
    ["尚未加入常用模型。", "No favorite models yet.", "お気に入りのモデルはまだありません。", "아직 즐겨찾기 모델이 없습니다."],
    ["已加入我的最愛", "Added to My Favorites", "お気に入りに追加しました", "내 즐겨찾기에 추가했습니다"],
    ["從我的最愛移除", "Remove from My Favorites", "お気に入りから削除", "내 즐겨찾기에서 제거"],
    ["確定要從我的最愛移除嗎？", "Remove this entry from My Favorites?", "この項目をお気に入りから削除しますか？", "이 항목을 내 즐겨찾기에서 제거하시겠습니까?"],
    ["已從我的最愛移除", "Removed from My Favorites", "お気に入りから削除しました", "내 즐겨찾기에서 제거했습니다"],
    ["目的檔案存在時覆寫", "Overwrite existing destination files", "既存の保存先ファイルを上書き", "대상 파일이 있으면 덮어쓰기"],
    ["開啟儲存位置", "Open storage location", "保存先を開く", "저장 위치 열기"],
    ["僅能在 Tanpopo 桌面介面使用", "Available only in the Tanpopo desktop app", "Tanpopo デスクトップ画面でのみ使用できます", "Tanpopo 데스크톱 화면에서만 사용할 수 있습니다"],
    ["開啟 MLX 模型目錄", "Open MLX model folder", "MLX モデルフォルダーを開く", "MLX 모델 폴더 열기"],
    ["開啟 GGUF 模型目錄", "Open GGUF model folder", "GGUF モデルフォルダーを開く", "GGUF 모델 폴더 열기"],
    ["僅能在 Tanpopo 本機桌面介面使用", "Available only in the local Tanpopo desktop app", "ローカルの Tanpopo デスクトップ画面でのみ使用できます", "로컬 Tanpopo 데스크톱 화면에서만 사용할 수 있습니다"],
    ["開始下載", "Start download", "ダウンロード開始", "다운로드 시작"],
    ["下載進度", "Download queue", "ダウンロード状況", "다운로드 진행 상황"],
    ["目前沒有下載工作。", "No downloads yet.", "ダウンロードはありません。", "다운로드 작업이 없습니다."],
    ["只存在目前頁面，重新整理後即清除", "Kept only on this page and cleared on refresh", "このページ内のみ保持され、再読み込みで消去されます", "현재 페이지에만 유지되며 새로 고치면 삭제됩니다"],
    ["清除對話", "Clear chat", "会話を消去", "대화 지우기"],
    ["開始一段本機對話", "Start a local chat", "ローカルチャットを始める", "로컬 대화 시작"],
    ["訊息只會傳送給目前執行中的模型，不會保存對話紀錄。", "Messages are sent only to the running model. Chat history is not saved.", "メッセージは実行中のモデルにのみ送信され、会話履歴は保存されません。", "메시지는 실행 중인 모델에만 전송되며 대화 기록은 저장되지 않습니다."],
    ["訊息", "Message", "メッセージ", "메시지"],
    ["模型 API 金鑰", "Model API key", "モデル API キー", "모델 API 키"],
    ["套用", "Apply", "適用", "적용"],
    ["模型 API 金鑰（選用）", "Model API key (optional)", "モデル API キー（任意）", "모델 API 키(선택 사항)"],
    ["僅在 Runtime 啟用金鑰驗證時填寫", "Required only when API-key authentication is enabled for the Runtime", "Runtime で API キー認証が有効な場合のみ入力", "Runtime에서 API 키 인증을 사용하는 경우에만 입력"],
    ["請先於「執行狀態」啟動模型服務。", "Start the model service from Runtime first.", "先に「実行状態」でモデルサービスを起動してください。", "먼저 실행 상태에서 모델 서비스를 시작하세요."],
    ["介面語言", "Interface language", "表示言語", "인터페이스 언어"],
    ["AUTO 會依作業系統與瀏覽器語系自動選擇。", "AUTO follows the operating-system and browser language.", "AUTO は OS とブラウザーの言語に合わせます。", "AUTO는 운영 체제와 브라우저 언어를 따릅니다."],
    ["顯示語言", "Display language", "表示言語", "표시 언어"],
    ["繁體中文", "Traditional Chinese", "繁体字中国語", "번체 중국어"],
    ["介面配色", "Interface colors", "インターフェース配色", "인터페이스 색상"],
    ["選擇全站使用的背景、面板與強調色；切換後會立即預覽。", "Choose the background, panel, and accent colors used throughout the interface. Changes are previewed immediately.", "画面全体の背景、パネル、アクセントカラーを選択します。変更はすぐにプレビューされます。", "전체 화면의 배경, 패널 및 강조 색상을 선택합니다. 변경 사항은 즉시 미리 표시됩니다."],
    ["蒲公英", "Tanpopo", "タンポポ", "민들레"],
    ["目前的暖白與蒲公英綠", "Current warm white and dandelion green", "現在の暖かな白とタンポポグリーン", "현재의 따뜻한 흰색과 민들레 초록색"],
    ["海霧藍", "Ocean mist", "海霧ブルー", "바다 안개 블루"],
    ["清爽冷白與深海藍", "Crisp cool white and deep ocean blue", "爽やかなクールホワイトと深海ブルー", "산뜻한 쿨 화이트와 짙은 바다색"],
    ["櫻花粉", "Sakura", "桜色", "벚꽃 핑크"],
    ["柔和暖粉與莓果紅", "Soft warm pink and berry red", "柔らかなウォームピンクとベリーレッド", "부드러운 웜 핑크와 베리 레드"],
    ["夜藤", "Night wisteria", "夜藤", "밤 등나무"],
    ["深紫黑與柔和紫藤色", "Deep violet black and soft wisteria purple", "深い紫黒と柔らかな藤色", "짙은 보라빛 검정과 부드러운 등나무 보라색"],
    ["桌面模式", "Desktop mode", "デスクトップモード", "데스크톱 모드"],
    ["控制圖形介面關閉後，Tanpopo 是否繼續在後台提供服務。", "Choose whether Tanpopo keeps serving in the background after its window closes.", "ウィンドウを閉じた後も Tanpopo をバックグラウンドで動作させるか設定します。", "창을 닫은 뒤에도 Tanpopo가 백그라운드에서 계속 서비스할지 설정합니다."],
    ["常駐", "Keep running", "常駐", "백그라운드 실행"],
    ["開啟後顯示於系統選單列；關閉視窗只會隱藏 UI。", "When enabled, Tanpopo appears in the system menu bar; closing the window hides only the UI.", "有効にするとシステムメニューバーに表示され、ウィンドウを閉じても UI のみ非表示になります。", "켜면 시스템 메뉴 막대에 표시되며 창을 닫아도 UI만 숨겨집니다."],
    ["模型存放位置", "Model storage", "モデル保存先", "모델 저장 위치"],
    ["GGUF 模型目錄", "GGUF model directory", "GGUF モデルフォルダー", "GGUF 모델 폴더"],
    ["MLX 模型目錄（Apple Silicon）", "MLX model directory (Apple Silicon)", "MLX モデルフォルダー（Apple Silicon）", "MLX 모델 폴더(Apple Silicon)"],
    ["預設 Revision", "Default revision", "既定の Revision", "기본 Revision"],
    ["清除 Access Token", "Clear Access Token", "Access Token を消去", "Access Token 지우기"],
    ["確定要清除本機儲存的 Access Token？需要時必須重新輸入。", "Clear the locally saved Access Token? You will need to enter it again when required.", "ローカルに保存された Access Token を消去しますか？必要な場合は再入力してください。", "로컬에 저장된 Access Token을 지울까요? 필요할 때 다시 입력해야 합니다."],
    ["Access Token 已清除", "Access Token cleared", "Access Token を消去しました", "Access Token을 지웠습니다"],
    ["儲存設定", "Save settings", "設定を保存", "설정 저장"],
    ["正在儲存…", "Saving…", "保存中…", "저장 중…"],
    ["設定已自動儲存", "Settings saved automatically", "設定を自動保存しました", "설정을 자동으로 저장했습니다"],
    ["啟用登入驗證前，請先填寫新密碼與確認密碼，再開啟此開關。", "Enter and confirm a new password before turning sign-in authentication on.", "ログイン認証を有効にする前に、新しいパスワードと確認用パスワードを入力してください。", "로그인 인증을 켜기 전에 새 비밀번호와 확인 비밀번호를 입력하세요."],
    ["一般設定", "General", "一般設定", "일반 설정"],
    ["介面、桌面模式與模型位置", "Interface, desktop mode, and model locations", "インターフェース、デスクトップモード、モデル保存先", "인터페이스, 데스크톱 모드 및 모델 위치"],
    ["模型來源", "Model sources", "モデル取得元", "모델 소스"],
    ["模型來源與設定", "Model sources and settings", "モデル取得元と設定", "모델 소스 및 설정"],
    ["Hugging Face、模型功能與效能校準", "Hugging Face, model features and performance calibration", "Hugging Face、モデル機能と性能校正", "Hugging Face, 모델 기능 및 성능 보정"],
    ["手動比較模型配置，保存最佳結果供後續啟動套用。", "Manually compare model configurations and save the best result for later launches.", "モデル設定を手動で比較し、最良の結果を次回以降の起動用に保存します。", "모델 설정을 수동으로 비교하고 최적 결과를 이후 시작 시 적용하도록 저장합니다."],
    ["啟用效能校準", "Enable performance calibration", "性能校正を有効化", "성능 보정 활성화"],
    ["預設開啟。在執行狀態按「效能校準」可複選模型，自動選擇適用的 Server；無須事先載入模型。每個模型比較 3 組配置、每組測試 3 次，保存中位數最佳的配置。不會自動開始測試；關閉後不再套用已保存的校準結果。", "Enabled by default. Use Calibrate performance on the Runtime page to select multiple models and automatically choose compatible servers; no model needs to be loaded first. Each model compares three configurations with three runs each and saves the best median. Tests never start automatically. Disabling this feature stops applying saved calibration results.", "既定で有効です。実行状態の「性能校正」で複数のモデルを選び、対応する Server を自動選択します。事前読み込みは不要です。各モデルで 3 つの設定を各 3 回測定し、中央値が最良の設定を保存します。テストは自動開始しません。無効にすると保存済みの校正結果を適用しなくなります。", "기본적으로 켜져 있습니다. 실행 상태에서 성능 보정을 눌러 여러 모델을 선택하면 호환 Server가 자동 선택됩니다. 미리 모델을 로드할 필요가 없습니다. 모델마다 설정 3개를 각각 3회 측정하고 중앙값이 가장 좋은 설정을 저장합니다. 테스트는 자동으로 시작하지 않습니다. 끄면 저장된 보정 결과를 적용하지 않습니다."],
    ["儲存效能校準設定", "Save calibration settings", "校正設定を保存", "보정 설정 저장"],
    ["效能校準設定已保存", "Calibration settings saved", "校正設定を保存しました", "보정 설정을 저장했습니다"],
    ["Runtime 保護", "Runtime protection", "Runtime の保護", "Runtime 보호"],
    ["僅在明確啟用後生效；保護偏好會保存在本機設定。", "Takes effect only when explicitly enabled. Protection preferences are saved locally.", "明示的に有効化した場合のみ動作し、保護設定はローカルに保存されます。", "명시적으로 활성화한 경우에만 동작하며 보호 설정은 로컬에 저장됩니다."],
    ["Hugging Face 連線與存取憑證", "Hugging Face connection and credentials", "Hugging Face の接続と認証情報", "Hugging Face 연결 및 인증 정보"],
    ["儲存模型來源", "Save model source", "モデル取得元を保存", "모델 소스 저장"],
    ["模型來源已保存", "Model source saved", "モデル取得元を保存しました", "모델 소스를 저장했습니다"],
    ["實驗性功能", "Experimental features", "実験的機能", "실험적 기능"],
    ["可能改變檔案與儲存行為", "May change file and storage behavior", "ファイルと保存動作が変わる可能性があります", "파일 및 저장 동작이 달라질 수 있습니다"],
    ["這些選項會改變 GGUF 轉換完成後的檔案保留方式，請先確認已有可重新取得的來源。", "These options change which files are kept after GGUF conversion. Make sure the source can be obtained again.", "これらの設定は GGUF 変換後に保持するファイルを変更します。元ファイルを再取得できることを確認してください。", "이 옵션은 GGUF 변환 후 보관할 파일을 변경합니다. 원본을 다시 받을 수 있는지 먼저 확인하세요."],
    ["轉換後移除原 GGUF", "Remove original GGUF after conversion", "変換後に元の GGUF を削除", "변환 후 원본 GGUF 제거"],
    ["Fast GGUF 完整建立或從既有檔案成功載入，且模型服務正常後，才移除本次使用的原始 GGUF。預設關閉；模型服務停止後，必須重新取得原始 GGUF 才能再次載入或改用 llama.cpp。", "The source GGUF used for this launch is removed only after Fast GGUF is fully created or successfully loaded from existing files and the model service is healthy. Disabled by default. After the model service stops, the original GGUF must be obtained again before the model can be loaded or used with llama.cpp.", "Fast GGUF が完全に作成されるか既存ファイルから正常に読み込まれ、モデルサービスも正常になった後にのみ、今回使用した元の GGUF を削除します。既定はオフです。モデルサービス停止後に再び読み込む場合や llama.cpp を使う場合は、元の GGUF を再取得する必要があります。", "Fast GGUF가 완전히 생성되거나 기존 파일에서 성공적으로 로드되고 모델 서비스도 정상일 때만 이번 실행에 사용한 원본 GGUF를 제거합니다. 기본값은 꺼짐입니다. 모델 서비스가 중지된 후 다시 로드하거나 llama.cpp를 사용하려면 원본 GGUF를 다시 받아야 합니다."],
    ["Runtime 保護與校準", "Runtime protection and calibration", "Runtime の保護と校正", "Runtime 보호 및 보정"],
    ["僅在明確啟用後生效；校準資料與保護偏好會保存在本機設定。", "These features take effect only when explicitly enabled. Calibration data and protection preferences are stored locally.", "明示的に有効化した場合のみ動作し、校正データと保護設定はローカルに保存されます。", "명시적으로 활성화한 경우에만 동작하며 보정 데이터와 보호 설정은 로컬에 저장됩니다."],
    ["自動效能校準", "Automatic performance calibration", "自動性能校正", "자동 성능 보정"],
    ["效能校準", "Calibrate performance", "性能校正", "성능 보정"],
    ["校準中…", "Calibrating…", "校正中…", "보정 중…"],
    ["載入模型後，可手動校準效能；校準期間模型服務會重啟數次。", "After loading a model, you can manually calibrate performance. The model service restarts several times during calibration.", "モデルの読み込み後、手動で性能を校正できます。校正中はモデルサービスが数回再起動します。", "모델을 로드한 후 수동으로 성능을 보정할 수 있습니다. 보정 중 모델 서비스가 여러 번 재시작됩니다."],
    ["模型載入完成後即可校準。", "Calibration is available once the model has loaded.", "モデルの読み込み完了後に校正できます。", "모델 로드가 완료되면 보정할 수 있습니다."],
    ["無可用的效能校準設定", "No performance calibration settings are available", "利用可能な性能校正設定がありません", "사용 가능한 성능 보정 설정이 없습니다"],
    ["自動效能校準目前未啟用", "Automatic performance calibration is not enabled", "自動性能校正が有効になっていません", "자동 성능 보정이 활성화되지 않았습니다"],
    ["啟用後，按「效能校準」可複選模型，預設勾選目前模型。每個模型比較 3 組配置、每組測試 3 次，保存中位數最佳的配置。已載入且配置相同時直接測試，切換模型或配置時才重新載入；不會在首次啟動時自動校準，預設關閉。", "When enabled, Calibrate performance lets you select multiple models, with the current model selected by default. Each model compares three configurations with three runs each and saves the best median. Loaded models with matching configurations are reused; only model or configuration changes require reloading. Calibration never starts automatically on first launch. Disabled by default.", "有効にすると「性能校正」で複数のモデルを選択でき、現在のモデルが既定で選択されます。各モデルで 3 つの設定を各 3 回測定し、中央値が最良の設定を保存します。読み込み済みで設定が同じ場合は再利用し、モデルや設定の変更時のみ再読み込みします。初回起動時の自動校正は行いません。既定はオフです。", "활성화하면 성능 보정에서 여러 모델을 선택할 수 있으며 현재 모델이 기본 선택됩니다. 모델마다 설정 3개를 각각 3회 측정하고 중앙값이 가장 좋은 설정을 저장합니다. 이미 로드되어 설정이 같은 모델은 재사용하며 모델이나 설정을 바꿀 때만 다시 로드합니다. 첫 시작 시 자동 보정하지 않습니다. 기본값은 꺼짐입니다."],
    ["選擇要校準的模型", "Select models to calibrate", "校正するモデルを選択", "보정할 모델 선택"],
    ["可複選，預設勾選目前選取的模型。各模型比較 3 組配置，每組測試 3 次。", "Select multiple models; the current selection is checked by default. Each model compares three configurations with three runs each.", "複数選択できます。現在選択中のモデルが既定でチェックされます。各モデルで 3 つの設定を各 3 回測定します。", "여러 모델을 선택할 수 있으며 현재 선택한 모델이 기본 체크됩니다. 모델마다 설정 3개를 각각 3회 측정합니다."],
    ["已載入且配置相同時直接測試；只有切換模型或配置時才重新載入。完成後回到原模型，有校準結果時套用建議配置。", "Loaded models with matching configurations are tested directly. Reloading occurs only when changing models or configurations. On completion, return to the original model and apply its recommendation when available.", "読み込み済みで設定が同じ場合はそのまま測定し、モデルや設定の変更時のみ再読み込みします。完了後は元のモデルに戻り、校正結果があれば推奨設定を適用します。", "이미 로드되어 설정이 같은 모델은 바로 측정하며 모델이나 설정을 바꿀 때만 다시 로드합니다. 완료 후 원래 모델로 돌아가 보정 결과가 있으면 권장 설정을 적용합니다."],
    ["測試進度", "Test progress", "テスト進捗", "테스트 진행 상황"],
    ["單次測試未提供即時百分比時，進度列以進行中呈現；完成後打勾。", "When a test provides no live percentage, its progress bar shows ongoing activity. Completed tests receive a checkmark.", "個別テストでリアルタイムの割合が提供されない場合、進捗バーは実行中を示します。完了後にチェックを表示します。", "개별 테스트가 실시간 비율을 제공하지 않으면 진행 막대는 실행 중으로 표시됩니다. 완료하면 체크 표시가 나타납니다."],
    ["校準結果與建議配置", "Calibration results and recommendations", "校正結果と推奨設定", "보정 결과 및 권장 설정"],
    ["依每組 3 次測試的中位數選出最佳配置；中位數相同時比較平均值。各模型分別比較，不跨模型排名。", "The best configuration is selected by the median of three runs, with the average as a tie-breaker. Comparisons are per model, never across models.", "各設定の 3 回の中央値で最良の設定を選び、同値の場合は平均値で比較します。モデルごとに比較し、モデル間の順位付けはしません。", "각 설정의 3회 측정 중앙값으로 최적 설정을 선택하고 동률이면 평균값을 비교합니다. 모델별로 비교하며 모델 간 순위는 매기지 않습니다."],
    ["開始校準", "Start calibration", "校正を開始", "보정 시작"],
    ["可直接開啟並選擇要校準的模型，不必事先載入。", "Open directly and select models to calibrate; no model needs to be loaded first.", "モデルを事前に読み込まずに、校正画面を開いてモデルを選択できます。", "모델을 미리 로드하지 않고 보정 창을 열어 모델을 선택할 수 있습니다."],
    ["可複選；已有載入的模型會預先勾選，未載入時不預選。各模型比較 3 組配置，每組測試 3 次。", "Select multiple models. Only an already loaded model is checked by default; otherwise nothing is selected. Each model compares three configurations with three runs each.", "複数選択できます。読み込み済みのモデルのみ既定でチェックされ、未読み込みの場合は何も選択されません。各モデルで 3 つの設定を各 3 回測定します。", "여러 모델을 선택할 수 있습니다. 이미 로드된 모델만 기본 체크되며 로드된 모델이 없으면 아무것도 선택되지 않습니다. 모델마다 설정 3개를 각각 3회 측정합니다."],
    ["已載入且配置相同時直接測試；只有切換模型或配置時才重新載入。完成後回到原模型並套用建議配置；原先未載入時，則恢復未載入狀態。", "Loaded models with matching configurations are tested directly. Reload only when changing models or configurations. On completion, restore the original model with its recommendation, or return to the unloaded state if no model was loaded initially.", "読み込み済みで設定が同じ場合はそのまま測定し、モデルや設定の変更時のみ再読み込みします。完了後は元のモデルに推奨設定を適用して戻します。開始時に未読み込みの場合は未読み込み状態に戻します。", "이미 로드되어 설정이 같은 모델은 바로 측정하며 모델이나 설정을 변경할 때만 다시 로드합니다. 완료 후 원래 모델에 권장 설정을 적용하고, 처음에 로드된 모델이 없었다면 미로드 상태로 복원합니다."],
    ["啟用後，無須先載入模型即可按「效能校準」複選模型，並自動選擇適用的 Server。僅預先勾選已載入的模型，未載入時不預選。每個模型比較 3 組配置、每組測試 3 次，保存中位數最佳的配置；不會在首次啟動時自動校準，預設關閉。", "When enabled, open Calibrate performance without first loading a model, select multiple models, and let the app choose a compatible server. Only a loaded model is selected by default. Each model compares three configurations with three runs each and saves the best median. Calibration does not start automatically on first launch. Disabled by default.", "有効にすると事前読み込みなしで「性能校正」を開き、複数のモデルを選択して対応する Server を自動選択できます。読み込み済みのモデルのみ既定で選択します。各モデルで 3 つの設定を各 3 回測定し、中央値が最良の設定を保存します。初回起動時の自動校正は行いません。既定はオフです。", "활성화하면 모델을 미리 로드하지 않고 성능 보정을 열어 여러 모델을 선택하면 호환되는 Server가 자동 선택됩니다. 로드된 모델만 기본 선택됩니다. 모델마다 설정 3개를 각각 3회 측정하고 중앙값이 가장 좋은 설정을 저장합니다. 첫 시작 시 자동 보정하지 않으며 기본값은 꺼짐입니다."],
    ["自動依模型選擇適用的 Server 與啟動配置。", "Automatically choose a compatible server and launch configuration for each model.", "モデルごとに対応する Server と起動設定を自動選択します。", "모델별로 호환되는 Server와 시작 설정을 자동 선택합니다."],
    ["沒有適用的 Server 或啟動配置", "No compatible server or launch configuration", "対応する Server または起動設定がありません", "호환되는 Server 또는 시작 설정이 없습니다"],
    ["正在恢復未載入狀態…", "Returning to the unloaded state…", "未読み込み状態に戻しています…", "미로드 상태로 복원 중…"],
    ["校準完成，結果已保存並恢復未載入狀態。", "Calibration completed; results saved and the unloaded state restored.", "校正が完了し、結果を保存して未読み込み状態に戻しました。", "보정이 완료되어 결과를 저장하고 미로드 상태로 복원했습니다."],
    ["Runtime 預設", "Runtime default", "Runtime の既定値", "Runtime 기본값"],
    ["配置", "Configuration", "設定", "설정"],
    ["未執行", "Not run", "未実行", "실행 안 함"],
    ["目前已載入配置", "Currently loaded configuration", "現在読み込み済みの設定", "현재 로드된 설정"],
    ["目前設定", "Current setting", "現在の設定", "현재 설정"],
    ["實體核心／Batch 512", "Physical cores / Batch 512", "物理コア／Batch 512", "물리 코어 / Batch 512"],
    ["邏輯核心／Batch 1024", "Logical cores / Batch 1024", "論理コア／Batch 1024", "논리 코어 / Batch 1024"],
    ["實體核心／Batch 1536", "Physical cores / Batch 1536", "物理コア／Batch 1536", "물리 코어 / Batch 1536"],
    ["測試 1", "Run 1", "測定 1", "측정 1"],
    ["測試 2", "Run 2", "測定 2", "측정 2"],
    ["測試 3", "Run 3", "測定 3", "측정 3"],
    ["建議配置", "Recommended configuration", "推奨設定", "권장 설정"],
    ["相較第一組配置", "Compared with the first configuration", "最初の設定との比較", "첫 번째 설정 대비"],
    ["已保存，後續啟動自動套用", "Saved; applied automatically on later launches", "保存済み。次回以降の起動時に自動適用", "저장됨. 이후 시작 시 자동 적용"],
    ["結果尚未保存", "Results not saved", "結果は未保存です", "결과가 저장되지 않음"],
    ["已選模型", "Selected models", "選択したモデル", "선택한 모델"],
    ["已選模型（全部格式）", "Selected models (all formats)", "選択したモデル（全形式）", "선택한 모델(모든 형식)"],
    ["全部", "All", "すべて", "전체"],
    ["目前沒有此格式的模型。", "No models of this format are available.", "この形式のモデルはありません。", "이 형식의 모델이 없습니다."],
    ["校準需要先建立 Fast GGUF；此模型已略過", "Calibration requires Fast GGUF to be created first; this model was skipped", "校正には Fast GGUF の作成が必要です。このモデルをスキップしました", "보정하려면 먼저 Fast GGUF를 생성해야 합니다. 이 모델을 건너뛰었습니다"],
    ["執行狀態已變更，請重新開啟校準視窗。", "The runtime state changed. Reopen the calibration dialog.", "実行状態が変わりました。校正画面を開き直してください。", "실행 상태가 변경되었습니다. 보정 창을 다시 여세요."],
    ["正在恢復原模型並套用建議配置…", "Restoring the original model and applying its recommendation…", "元のモデルを復元して推奨設定を適用中…", "원래 모델을 복원하고 권장 설정을 적용하는 중…"],
    ["校準完成，部分模型未完成，請查看結果。", "Calibration finished with incomplete models. Review the results.", "一部のモデルが未完了のまま校正が終了しました。結果を確認してください。", "일부 모델의 보정이 완료되지 않았습니다. 결과를 확인하세요."],
    ["校準完成，結果已保存並恢復原模型。", "Calibration completed; results saved and the original model restored.", "校正が完了し、結果を保存して元のモデルを復元しました。", "보정이 완료되어 결과를 저장하고 원래 모델을 복원했습니다."],
    ["記憶體壓力保護", "Memory pressure protection", "メモリ負荷保護", "메모리 압력 보호"],
    ["啟動前依模型、Context、KV Cache 與可用記憶體估算；必要時先降低 Context 與 Batch／Prefill，仍不足才停用 MTP／DFlash。沒有安全組合時會拒絕啟動；預設關閉。", "Before launch, estimates memory from the model, context, KV cache, and available memory. It first reduces Context and Batch/Prefill, and disables MTP/DFlash only if still necessary. Launch is rejected if no safe combination exists. Disabled by default.", "起動前にモデル、Context、KV Cache、空きメモリから使用量を見積もります。必要に応じて Context と Batch／Prefill を先に下げ、それでも不足する場合のみ MTP／DFlash を無効化します。安全な組み合わせがない場合は起動を拒否します。既定はオフです。", "시작 전에 모델, Context, KV Cache 및 사용 가능한 메모리로 사용량을 추정합니다. 필요하면 먼저 Context와 Batch/Prefill을 낮추고, 그래도 부족할 때만 MTP/DFlash를 끕니다. 안전한 조합이 없으면 시작을 거부합니다. 기본값은 꺼짐입니다."],
    ["已套用自動效能校準", "Automatic performance calibration applied", "自動性能校正を適用しました", "자동 성능 보정을 적용했습니다"],
    ["記憶體壓力保護已調整啟動參數", "Memory pressure protection adjusted the launch parameters", "メモリ負荷保護が起動パラメータを調整しました", "메모리 압력 보호가 시작 매개변수를 조정했습니다"],
    ["自動效能校準完成，已套用最佳設定", "Automatic performance calibration completed; the best setting is now applied", "自動性能校正が完了し、最良の設定を適用しました", "자동 성능 보정이 완료되어 최적 설정을 적용했습니다"],
    ["恢復原啟動設定失敗", "Failed to restore the original launch settings", "元の起動設定を復元できませんでした", "원래 시작 설정을 복원하지 못했습니다"],
    ["直接載入模式不會執行自動效能校準", "Automatic performance calibration is skipped in direct-load mode", "直接読み込みモードでは自動性能校正を実行しません", "직접 로드 모드에서는 자동 성능 보정을 실행하지 않습니다"],
    ["已降低 Batch／Prefill 以減少啟動尖峰記憶體", "Batch/Prefill was reduced to lower peak launch memory", "起動時のピークメモリを抑えるため Batch／Prefill を下げました", "시작 시 최대 메모리를 줄이기 위해 Batch/Prefill을 낮췄습니다"],
    ["可用記憶體不足，已停用 MTP／DFlash", "MTP/DFlash was disabled because available memory is insufficient", "空きメモリが不足しているため MTP／DFlash を無効化しました", "사용 가능한 메모리가 부족하여 MTP/DFlash를 껐습니다"],
    ["Context 已由", "Context reduced from", "Context を", "Context를"],
    ["降為", "to", "から", "에서"],
    ["儲存實驗性設定", "Save experimental settings", "実験設定を保存", "실험 설정 저장"],
    ["啟用後，Fast GGUF 成功載入且模型服務正常時，原始 GGUF 會從硬碟永久移除。確定要啟用？", "When enabled, the original GGUF is permanently removed from disk after Fast GGUF loads successfully and the model service is healthy. Enable this setting?", "有効にすると、Fast GGUF が正常に読み込まれ、モデルサービスが正常になった時点で、元の GGUF はディスクから完全に削除されます。有効にしますか？", "활성화하면 Fast GGUF가 성공적으로 로드되고 모델 서비스가 정상일 때 원본 GGUF가 디스크에서 영구적으로 제거됩니다. 이 설정을 켜시겠습니까?"],
    ["實驗性設定已保存", "Experimental settings saved", "実験設定を保存しました", "실험 설정을 저장했습니다"],
    ["模型功能預設", "Model feature defaults", "モデル機能の既定値", "모델 기능 기본값"],
    ["控制選擇模型時套用的初始功能；進階設定仍可針對本次啟動手動調整。", "Control the initial features applied when a model is selected. Advanced settings can still override them for the current launch.", "モデル選択時に適用する初期機能を設定します。詳細設定では今回の起動に限って上書きできます。", "모델 선택 시 적용할 초기 기능을 설정합니다. 고급 설정에서 이번 실행에 한해 다시 조정할 수 있습니다."],
    ["快速 GGUF 策略", "Fast GGUF strategy", "高速 GGUF 戦略", "빠른 GGUF 전략"],
    ["設定 mlx-server 載入 GGUF 時套用的預設轉換策略；原生 MLX 與 llama-server 不受影響。", "Set the default conversion strategy used when mlx-server loads GGUF. Native MLX and llama-server are unaffected.", "mlx-server が GGUF を読み込むときに適用する既定の変換戦略を設定します。ネイティブ MLX と llama-server には影響しません。", "mlx-server가 GGUF를 불러올 때 적용할 기본 변환 전략을 설정합니다. 네이티브 MLX와 llama-server에는 영향을 주지 않습니다."],
    ["轉換策略", "Conversion strategy", "変換戦略", "변환 전략"],
    ["Mode 1（均衡 · 預設）", "Mode 1 (Balanced · Default)", "Mode 1（バランス · 既定）", "Mode 1 (균형 · 기본)"],
    ["Mode 2（較高精度）", "Mode 2 (Higher accuracy)", "Mode 2（高精度）", "Mode 2 (더 높은 정확도)"],
    ["Mode 3（最快）", "Mode 3 (Fastest)", "Mode 3（最速）", "Mode 3 (가장 빠름)"],
    ["預設", "Default", "既定", "기본"],
    ["快速GGUF模式預設開啟", "Enable Fast GGUF mode by default", "高速 GGUF モードを既定で有効化", "빠른 GGUF 모드를 기본으로 켜기"],
    ["選擇 mlx-server 的 GGUF 模型時自動開啟；關閉後改用一般 GGUF 轉換。", "Automatically enables Fast GGUF when a GGUF model is selected for mlx-server. When disabled, standard GGUF conversion is used.", "mlx-server で GGUF モデルを選択したときに自動で有効化します。無効時は通常の GGUF 変換を使用します。", "mlx-server에서 GGUF 모델을 선택하면 자동으로 켭니다. 끄면 일반 GGUF 변환을 사용합니다."],
    ["啟用快速GGUF模式預設", "Enable the Fast GGUF default", "高速 GGUF の既定値を有効化", "빠른 GGUF 기본값 켜기"],
    ["儲存快速 GGUF 策略", "Save Fast GGUF strategy", "高速 GGUF 戦略を保存", "빠른 GGUF 전략 저장"],
    ["快速 GGUF 策略已保存", "Fast GGUF strategy saved", "高速 GGUF 戦略を保存しました", "빠른 GGUF 전략을 저장했습니다"],
    ["KV Cache 量化預設開啟", "Enable KV Cache quantization by default", "KV Cache 量子化を既定で有効化", "KV Cache 양자화를 기본으로 켜기"],
    ["選擇模型時自動開啟；量化格式仍由啟動參數決定，且不會與 DFlash 同時啟用。", "Automatically enables it when a model is selected. The quantization format still comes from launch arguments, and it is never enabled together with DFlash.", "モデル選択時に自動で有効化します。量子化形式は引き続き起動引数で決まり、DFlash とは同時に有効化されません。", "모델 선택 시 자동으로 켭니다. 양자화 형식은 실행 인자로 결정되며 DFlash와 동시에 켜지지 않습니다."],
    ["啟用 KV Cache 量化預設", "Enable the KV Cache quantization default", "KV Cache 量子化の既定値を有効化", "KV Cache 양자화 기본값 켜기"],
    ["MMap 預設開啟", "Enable MMap by default", "MMap を既定で有効化", "MMap을 기본으로 켜기"],
    ["選擇模型時自動開啟權重檔案映射；實際效果取決於模型格式與儲存裝置。", "Automatically enables weight-file mapping when a model is selected. Actual behavior depends on the model format and storage device.", "モデル選択時に重みファイルのマッピングを自動で有効化します。実際の動作はモデル形式とストレージによります。", "모델 선택 시 가중치 파일 매핑을 자동으로 켭니다. 실제 동작은 모델 형식과 저장 장치에 따라 달라집니다."],
    ["啟用 MMap 預設", "Enable the MMap default", "MMap の既定値を有効化", "MMap 기본값 켜기"],
    ["DFlash 預設開啟", "Enable DFlash by default", "DFlash を既定で有効化", "DFlash를 기본으로 켜기"],
    ["僅在模型支援且找到配對 Draft 模型時自動開啟；不會與 KV Cache 量化同時啟用。", "Automatically enables it only when the model supports DFlash and a matching Draft model is available. It is never enabled together with KV Cache quantization.", "DFlash 対応モデルで対応する Draft モデルが見つかった場合にのみ自動で有効化し、KV Cache 量子化とは同時に有効化しません。", "DFlash를 지원하고 일치하는 Draft 모델이 있을 때만 자동으로 켭니다. KV Cache 양자화와 동시에 켜지지 않습니다."],
    ["啟用 DFlash 預設", "Enable the DFlash default", "DFlash の既定値を有効化", "DFlash 기본값 켜기"],
    ["儲存功能預設", "Save feature defaults", "機能の既定値を保存", "기능 기본값 저장"],
    ["功能預設已保存", "Feature defaults saved", "機能の既定値を保存しました", "기능 기본값을 저장했습니다"],
    ["管理帳號、密碼與登入驗證", "Administrator account, password, and authentication", "管理者アカウント、パスワード、ログイン認証", "관리자 계정, 비밀번호 및 로그인 인증"],
    ["Access Key 與 IP 白名單", "Access keys and IP allowlist", "Access Key と IP 許可リスト", "Access Key 및 IP 허용 목록"],
    ["設定分類", "Settings categories", "設定カテゴリー", "설정 분류"],
    ["管理介面登入", "Admin sign-in", "管理画面ログイン", "관리 화면 로그인"],
    ["帳密只保存於本機服務設定", "Credentials are stored only in the local service configuration", "認証情報はローカルサービス設定にのみ保存されます", "로그인 정보는 로컬 서비스 설정에만 저장됩니다"],
    ["管理帳號密碼", "Administrator credentials", "管理者認証情報", "관리자 로그인 정보"],
    ["管理帳號", "Administrator account", "管理者アカウント", "관리자 계정"],
    ["目前密碼", "Current password", "現在のパスワード", "현재 비밀번호"],
    ["新密碼（留空維持不變）", "New password (leave blank to keep unchanged)", "新しいパスワード（空欄なら変更なし）", "새 비밀번호(비워 두면 변경하지 않음)"],
    ["確認新密碼", "Confirm new password", "新しいパスワードを確認", "새 비밀번호 확인"],
    ["儲存登入設定", "Save sign-in settings", "ログイン設定を保存", "로그인 설정 저장"],
    ["網路安全", "Network security", "ネットワークセキュリティ", "네트워크 보안"],
    ["反向代理", "Reverse proxy", "リバースプロキシ", "리버스 프록시"],
    ["NetPass 公共網路連線", "NetPass public-network connection", "NetPass 公開ネットワーク接続", "NetPass 공용 네트워크 연결"],
    ["反向代理會讓本機暴露在公共網路上", "A reverse proxy exposes this computer to the public internet", "リバースプロキシはこのコンピューターを公開ネットワークに露出させます", "리버스 프록시는 이 컴퓨터를 공용 인터넷에 노출합니다"],
    ["任何取得公開網址的人都可以嘗試連線到這台主機。沒有確切使用目的請勿開啟，使用完畢後請立即停止連線。", "Anyone who obtains the public URL can attempt to connect to this host. Do not enable this without a specific purpose, and stop it immediately after use.", "公開 URL を取得した人は誰でもこのホストへの接続を試みることができます。明確な目的がない場合は有効にせず、使用後は直ちに停止してください。", "공개 URL을 얻은 누구나 이 호스트에 연결을 시도할 수 있습니다. 명확한 목적이 없으면 켜지 말고 사용 후 즉시 중지하세요."],
    ["使用政策與責任說明", "Usage policy and responsibility notice", "利用ポリシーと責任に関する説明", "사용 정책 및 책임 안내"],
    ["請完整閱讀後再確認；未勾選前無法開啟反向代理。", "Read the entire notice before confirming. The reverse proxy cannot be enabled until this is checked.", "内容を最後まで読んでから確認してください。チェックするまでリバースプロキシは有効にできません。", "전체 내용을 읽은 후 확인하세요. 체크하기 전에는 리버스 프록시를 활성화할 수 없습니다."],
    ["NetPass 反向代理為 Tanpopo 與 Mars Semi Corp. 的技術合作成果，僅供技術交流與實驗用途。目前採無償方式提供；Mars Semi Corp. 保留隨時調整使用政策之權利，相關異動將另行公告。", "The NetPass reverse proxy is the result of technical cooperation between Tanpopo and Mars Semi Corp. and is provided solely for technical exchange and experimental use. It is currently offered free of charge. Mars Semi Corp. reserves the right to revise its usage policy at any time, and related changes will be announced separately.", "NetPass リバースプロキシは Tanpopo と Mars Semi Corp. の技術協力による成果であり、技術交流および実験目的に限って提供されます。現在は無償で提供されています。Mars Semi Corp. は利用ポリシーを随時変更する権利を留保し、変更内容は別途告知します。", "NetPass 리버스 프록시는 Tanpopo와 Mars Semi Corp.의 기술 협력 결과물로서 기술 교류 및 실험 목적으로만 제공됩니다. 현재 무료로 제공되며, Mars Semi Corp.는 언제든지 사용 정책을 조정할 권리를 보유하고 관련 변경 사항은 별도로 공지합니다."],
    ["啟用本服務後，本機管理介面與 API 呼叫將可透過公共網路存取。使用者應自行評估使用需求、妥善完成安全設定，並承擔相關網路安全風險。對於因使用本服務所衍生的資安事件、資料外洩或其他損失，Mars Semi Corp. 與本軟體均不承擔任何責任。", "After this service is enabled, the local admin interface and API endpoints become accessible over the public internet. Users must assess their own needs, configure security appropriately, and accept the associated network-security risks. Mars Semi Corp. and this software assume no liability for security incidents, data exposure, or other losses arising from use of the service.", "本サービスを有効にすると、ローカル管理画面およびAPI呼び出しが公開ネットワーク経由で利用可能になります。利用者は必要性を自ら判断し、適切なセキュリティ設定を行ったうえで、関連するネットワークセキュリティ上のリスクを負担するものとします。本サービスの利用に起因するセキュリティ事故、情報漏えい、その他の損失について、Mars Semi Corp. および本ソフトウェアは一切の責任を負いません。", "본 서비스를 활성화하면 로컬 관리 화면과 API 호출에 공용 인터넷을 통해 접근할 수 있습니다. 사용자는 사용 필요성을 직접 판단하고 보안 설정을 적절히 완료한 뒤 관련 네트워크 보안 위험을 부담해야 합니다. 서비스 사용으로 인해 발생하는 보안 사고, 정보 유출 또는 기타 손실에 대해 Mars Semi Corp.와 본 소프트웨어는 어떠한 책임도 지지 않습니다."],
    ["我已閱讀並了解上述使用政策與責任說明。", "I have read and understood the usage policy and responsibility notice above.", "上記の利用ポリシーと責任に関する説明を読み、理解しました。", "위의 사용 정책 및 책임 안내를 읽고 이해했습니다."],
    ["安全性前置檢查", "Security prerequisites", "セキュリティ前提条件", "보안 사전 검사"],
    ["連線前必須同時啟用管理介面帳號密碼，以及至少一組模型 API Access Key。", "Before connecting, enable administrator credentials and at least one model API access key.", "接続前に管理画面のアカウント認証と、少なくとも 1 つのモデル API Access Key を有効にしてください。", "연결 전에 관리 화면 계정 인증과 하나 이상의 모델 API Access Key를 활성화하세요."],
    ["管理介面帳號密碼", "Administrator credentials", "管理画面のアカウント認証", "관리 화면 계정 인증"],
    ["檢查登入驗證", "Checking sign-in authentication", "ログイン認証を確認", "로그인 인증 확인"],
    ["模型 API Access Key", "Model API access key", "モデル API Access Key", "모델 API Access Key"],
    ["檢查金鑰驗證與已核發金鑰", "Checking key authentication and issued keys", "キー認証と発行済みキーを確認", "키 인증 및 발급된 키 확인"],
    ["未啟用", "Disabled", "無効", "사용 안 함"],
    ["沒開啟", "Not enabled", "未有効", "켜지지 않음"],
    ["通過", "Passed", "合格", "통과"],
    ["登入驗證已開啟", "Sign-in authentication is enabled", "ログイン認証は有効です", "로그인 인증이 활성화되었습니다"],
    ["登入驗證尚未開啟", "Sign-in authentication is disabled", "ログイン認証は無効です", "로그인 인증이 비활성화되어 있습니다"],
    ["已核發", "Issued", "発行済み", "발급됨"],
    ["組金鑰", "key(s)", "個のキー", "개 키"],
    ["金鑰驗證尚未開啟", "Key authentication is disabled", "キー認証は無効です", "키 인증이 비활성화되어 있습니다"],
    ["安全性前置檢查已通過。", "Security prerequisites passed.", "セキュリティ前提条件を満たしています。", "보안 사전 검사를 통과했습니다."],
    ["請先完成必要的安全性設定。", "Complete the required security settings first.", "必要なセキュリティ設定を先に完了してください。", "필수 보안 설정을 먼저 완료하세요."],
    ["請先開啟管理介面帳號密碼與模型 API Access Key 驗證", "Enable administrator credentials and model API access-key authentication first.", "管理画面のアカウント認証とモデル API Access Key 認証を先に有効にしてください。", "관리 화면 계정 인증과 모델 API Access Key 인증을 먼저 활성화하세요."],
    ["請先開啟管理介面帳號密碼驗證", "Enable administrator credential authentication first.", "管理画面のアカウント認証を先に有効にしてください。", "관리 화면 계정 인증을 먼저 활성화하세요."],
    ["請先核發 Access Key 並開啟模型 API 金鑰驗證", "Issue an access key and enable model API key authentication first.", "Access Key を発行し、モデル API キー認証を先に有効にしてください。", "Access Key를 발급하고 모델 API 키 인증을 먼저 활성화하세요."],
    ["管理登入設定", "Admin sign-in settings", "管理者ログイン設定", "관리자 로그인 설정"],
    ["Access Key 設定", "Access key settings", "Access Key 設定", "Access Key 설정"],
    ["NetPass 連線", "NetPass connection", "NetPass 接続", "NetPass 연결"],
    ["NetPassClient 以閉源執行檔隨安裝包提供；Tanpopo 不包含或發布其原始碼。", "NetPassClient is supplied as a closed-source executable in the installer; Tanpopo does not include or publish its source code.", "NetPassClient はインストーラーにクローズドソースの実行ファイルとして同梱され、Tanpopo はそのソースコードを含めたり公開したりしません。", "NetPassClient는 설치 프로그램에 비공개 실행 파일로 포함되며 Tanpopo는 해당 소스 코드를 포함하거나 공개하지 않습니다."],
    ["裝置名稱（選用）", "Device name (optional)", "デバイス名（任意）", "장치 이름(선택 사항)"],
    ["留空即保留目前設定", "Leave blank to keep the current setting", "空欄なら現在の設定を保持", "비워 두면 현재 설정 유지"],
    ["清除 NetPass Server API Key", "Clear NetPass Server API key", "NetPass Server API Key を消去", "NetPass Server API Key 지우기"],
    ["確定要清除 NetPass Server API Key？清除後必須重新設定才能連線。", "Clear the NetPass Server API key? You must configure it again before reconnecting.", "NetPass Server API Key を消去しますか？再接続するには、もう一度設定する必要があります。", "NetPass Server API Key를 지우시겠습니까? 다시 연결하려면 키를 다시 설정해야 합니다."],
    ["NetPass Server API Key 已清除", "NetPass Server API key cleared", "NetPass Server API Key を消去しました", "NetPass Server API Key가 지워졌습니다"],
    ["連線狀態", "Connection status", "接続状態", "연결 상태"],
    ["連線成功後會在此揭露可開啟及複製的 NetPass 管理頁面網址。", "After connection, the NetPass admin-page URL will appear here for opening or copying.", "接続後、開いたりコピーしたりできる NetPass 管理画面 URL がここに表示されます。", "연결 후 열거나 복사할 수 있는 NetPass 관리 페이지 URL이 여기에 표시됩니다."],
    ["連線", "Connection", "接続", "연결"],
    ["連線中…", "Connecting…", "接続中…", "연결 중…"],
    ["可使用", "Available", "利用可能", "사용 가능"],
    ["開啟時檢查", "Checked when enabled", "有効化時に確認", "활성화할 때 확인"],
    ["執行中", "Running", "実行中", "실행 중"],
    ["安裝包未包含 NetPassClient", "NetPassClient is not included in this installation", "このインストールには NetPassClient が含まれていません", "이 설치에는 NetPassClient가 포함되어 있지 않습니다"],
    ["NetPassClient 為閉源元件，必須由正式 .app 或 ZIP 發行包提供。", "NetPassClient is closed-source and must be supplied by the official .app or ZIP package.", "NetPassClient はクローズドソースであり、正式な .app または ZIP パッケージから提供する必要があります。", "NetPassClient는 비공개 구성 요소이며 공식 .app 또는 ZIP 패키지에서 제공해야 합니다."],
    ["儲存連線設定", "Save connection settings", "接続設定を保存", "연결 설정 저장"],
    ["停止反向代理", "Stop reverse proxy", "リバースプロキシを停止", "리버스 프록시 중지"],
    ["開啟反向代理", "Enable reverse proxy", "リバースプロキシを有効化", "리버스 프록시 켜기"],
    ["NetPass 連線設定已保存", "NetPass connection settings saved", "NetPass 接続設定を保存しました", "NetPass 연결 설정을 저장했습니다"],
    ["正在建立公共連線…", "Establishing a public connection…", "公開接続を確立しています…", "공개 연결 설정 중…"],
    ["NetPassClient 已啟動，正在等待公開網址。", "NetPassClient started; waiting for the public URL.", "NetPassClient を起動しました。公開 URL を待っています。", "NetPassClient가 시작되었습니다. 공개 URL을 기다리는 중입니다."],
    ["反向代理正在連線", "Reverse proxy is connecting", "リバースプロキシを接続中です", "리버스 프록시 연결 중"],
    ["正在停止反向代理…", "Stopping reverse proxy…", "リバースプロキシを停止しています…", "리버스 프록시 중지 중…"],
    ["反向代理已停止。", "Reverse proxy stopped.", "リバースプロキシを停止しました。", "리버스 프록시가 중지되었습니다."],
    ["反向代理已停止", "Reverse proxy stopped", "リバースプロキシを停止しました", "리버스 프록시 중지됨"],
    ["複製 NetPass 網址", "Copy NetPass URL", "NetPass URL をコピー", "NetPass URL 복사"],
    ["NetPass 網址已複製", "NetPass URL copied", "NetPass URL をコピーしました", "NetPass URL을 복사했습니다"],
    ["系統資訊", "System information", "システム情報", "시스템 정보"],
    ["硬體與作業系統摘要", "Hardware and operating-system summary", "ハードウェアと OS の概要", "하드웨어 및 운영 체제 요약"],
    ["作業系統", "Operating system", "オペレーティングシステム", "운영 체제"],
    ["由服務主機即時讀取的系統版本與執行環境。", "System version and runtime environment read directly from the service host.", "サービスホストから直接読み取ったシステムバージョンと実行環境です。", "서비스 호스트에서 직접 읽은 시스템 버전 및 실행 환경입니다."],
    ["版本", "Version", "バージョン", "버전"],
    ["架構", "Architecture", "アーキテクチャ", "아키텍처"],
    ["主機名稱", "Hostname", "ホスト名", "호스트 이름"],
    ["硬體", "Hardware", "ハードウェア", "하드웨어"],
    ["顯示處理器、圖形處理器、核心數與實體記憶體。", "Shows processors, core counts, and physical memory.", "プロセッサ、コア数、物理メモリを表示します。", "프로세서, 코어 수 및 실제 메모리를 표시합니다."],
    ["處理器", "Processor", "プロセッサ", "프로세서"],
    ["實體核心", "Physical cores", "物理コア", "물리 코어"],
    ["邏輯核心", "Logical cores", "論理コア", "논리 코어"],
    ["圖形處理器", "Graphics processor", "グラフィックスプロセッサ", "그래픽 프로세서"],
    ["實體記憶體", "Physical memory", "物理メモリ", "실제 메모리"],
    ["網路", "Network", "ネットワーク", "네트워크"],
    ["列出非 Loopback 網路介面的連線狀態與位址。", "Lists connection status and addresses for non-loopback network interfaces.", "Loopback 以外のネットワークインターフェースの接続状態とアドレスを表示します。", "Loopback을 제외한 네트워크 인터페이스의 연결 상태와 주소를 표시합니다."],
    ["已連線", "Connected", "接続済み", "연결됨"],
    ["已啟用", "Enabled", "有効", "사용"],
    ["未連線", "Disconnected", "未接続", "연결 안 됨"],
    ["IP 位址", "IP addresses", "IP アドレス", "IP 주소"],
    ["MAC 位址", "MAC address", "MAC アドレス", "MAC 주소"],
    ["沒有可顯示的網路介面。", "No network interfaces to display.", "表示できるネットワークインターフェースがありません。", "표시할 네트워크 인터페이스가 없습니다."],
    ["無法讀取系統資訊", "Unable to read system information", "システム情報を読み取れません", "시스템 정보를 읽을 수 없습니다"],
    ["關於", "About", "このアプリについて", "정보"],
    ["版本資訊與更新檢查", "Version information and updates", "バージョン情報と更新確認", "버전 정보 및 업데이트 확인"],
    ["APP 版本", "App version", "アプリバージョン", "앱 버전"],
    ["GitHub 專案", "GitHub repository", "GitHub リポジトリ", "GitHub 저장소"],
    ["技術報告", "Technical reports", "技術レポート", "기술 보고서"],
    ["模型相容性報告", "Model compatibility report", "モデル互換性レポート", "모델 호환성 보고서"],
    ["效能與精確度報告", "Performance and accuracy report", "性能・精度レポート", "성능 및 정확도 보고서"],
    ["管理頁面網址", "Admin page URLs", "管理画面 URL", "관리 페이지 URL"],
    ["複製管理頁面網址", "Copy admin page URL", "管理画面 URL をコピー", "관리 페이지 URL 복사"],
    ["管理頁面網址已複製", "Admin page URL copied", "管理画面 URL をコピーしました", "관리 페이지 URL을 복사했습니다"],
    ["無法自動複製，請手動選取網址", "Unable to copy automatically; select the URL manually", "自動コピーできません。URL を手動で選択してください", "자동으로 복사할 수 없습니다. URL을 직접 선택하세요"],
    ["最新版本", "Latest version", "最新バージョン", "최신 버전"],
    ["上次檢查", "Last checked", "最終確認", "마지막 확인"],
    ["尚未檢查", "Not checked yet", "未確認", "아직 확인하지 않음"],
    ["正在檢查更新…", "Checking for updates…", "更新を確認しています…", "업데이트 확인 중…"],
    ["檢查更新", "Check for updates", "更新を確認", "업데이트 확인"],
    ["查看新版", "View new version", "新しいバージョンを表示", "새 버전 보기"],
    ["更新檢查失敗", "Update check failed", "更新確認に失敗しました", "업데이트 확인 실패"],
    ["目前已是最新版本。", "You are using the latest version.", "現在のバージョンは最新です。", "현재 최신 버전입니다."],
    ["尚未完成更新檢查。", "The update check has not completed yet.", "更新確認はまだ完了していません。", "업데이트 확인이 아직 완료되지 않았습니다."],
    ["更新並重新啟動","Update and restart","更新して再起動","업데이트 후 재시작"],
    ["自動下載並驗證 → 關閉程式 → 安裝更新 → 重新啟動","Download and verify → Close app → Install update → Restart","自動ダウンロード・検証 → アプリ終了 → 更新 → 再起動","자동 다운로드 및 검증 → 앱 종료 → 업데이트 설치 → 재시작"],
    ["更新進行中…","Updating…","更新中…","업데이트 중…"],
    ["更新進度","Update progress","更新の進捗","업데이트 진행률"],
    ["正在取得官方更新套件…","Getting the official update…","公式更新を取得しています…","공식 업데이트를 확인하는 중…"],
    ["正在自動下載更新…","Downloading the update…","更新を自動ダウンロードしています…","업데이트를 자동 다운로드하는 중…"],
    ["下載完成，正在驗證更新套件…","Download complete. Verifying the update…","ダウンロード完了。更新を検証しています…","다운로드 완료. 업데이트를 검증하는 중…"],
    ["正在準備安裝更新…","Preparing the update…","更新のインストールを準備しています…","업데이트 설치를 준비하는 중…"],
    ["即將關閉程式並安裝更新…","Closing the app to install the update…","アプリを終了して更新します…","업데이트를 설치하기 위해 앱을 종료하는 중…"],
    ["程式已關閉，正在安裝更新…","App closed. Installing the update…","アプリ終了。更新をインストールしています…","앱이 종료되었습니다. 업데이트를 설치하는 중…"],
    ["安裝完成，正在重新啟動程式…","Installation complete. Restarting…","インストール完了。再起動しています…","설치 완료. 앱을 재시작하는 중…"],
    ["更新完成，程式已重新啟動。","Update complete. The app has restarted.","更新が完了し、アプリを再起動しました。","업데이트가 완료되어 앱이 다시 시작되었습니다."],
    ["自動更新僅適用已安裝的發行版本。","Automatic updates require an installed release.","自動更新はインストール済みのリリース版で利用できます。","자동 업데이트는 설치된 릴리스 버전에서 사용할 수 있습니다."],
    ["更新失敗","Update failed","更新に失敗しました","업데이트 실패"],
    ["更新狀態讀取失敗","Unable to read update status","更新状態を取得できません","업데이트 상태를 불러올 수 없습니다"],
    ["尚未收到重新啟動確認，請重新整理頁面或查看更新日誌。","Restart has not been confirmed. Refresh the page or check the update log.","再起動を確認できません。ページを再読み込みするか、更新ログを確認してください。","재시작이 확인되지 않았습니다. 페이지를 새로 고치거나 업데이트 로그를 확인하세요."],
    ["遠端自動更新前必須先開啟管理介面登入驗證","Enable administrator sign-in before updating remotely","リモート更新には管理者ログインを有効にしてください","원격 업데이트 전에 관리자 로그인을 활성화하세요"],
    ["透過 ZIP 更新", "Update from ZIP", "ZIP から更新", "ZIP으로 업데이트"],
    ["上傳與更新中…", "Uploading and updating…", "アップロードして更新中…", "업로드 및 업데이트 중…"],
    ["請選擇 Tanpopo 發布 ZIP。更新期間服務會短暫中斷，完成後將自動重新啟動。", "Select a Tanpopo release ZIP. The service will briefly stop during the update and restart automatically when complete.", "Tanpopo のリリース ZIP を選択してください。更新中はサービスが一時停止し、完了後に自動的に再起動します。", "Tanpopo 릴리스 ZIP을 선택하세요. 업데이트 중 서비스가 잠시 중단되며 완료 후 자동으로 다시 시작됩니다."],
    ["確定要上傳並套用這個 ZIP 更新嗎？", "Upload and apply this ZIP update?", "この ZIP 更新をアップロードして適用しますか？", "이 ZIP 업데이트를 업로드하고 적용할까요?"],
    ["正在上傳並驗證更新 ZIP…", "Uploading and validating the update ZIP…", "更新 ZIP をアップロードして検証しています…", "업데이트 ZIP을 업로드하고 확인하는 중…"],
    ["更新程序已啟動，正在準備安裝。", "The update has started and is preparing the installation.", "更新処理を開始し、インストールを準備しています。", "업데이트가 시작되어 설치를 준비하고 있습니다."],
    ["更新套件已驗證，正在準備安裝。", "The update package was verified and is being prepared.", "更新パッケージを検証し、インストールを準備しています。", "업데이트 패키지 확인이 완료되어 설치를 준비하고 있습니다."],
    ["正在安裝更新套件與 Runtime。", "Installing the update package and Runtime.", "更新パッケージと Runtime をインストールしています。", "업데이트 패키지와 Runtime을 설치하고 있습니다."],
    ["更新已準備完成，正在重新啟動服務。", "The update is ready. Restarting the service.", "更新の準備が完了しました。サービスを再起動しています。", "업데이트 준비가 완료되어 서비스를 다시 시작하는 중입니다."],
    ["ZIP 更新完成，服務已重新啟動。", "ZIP update completed and the service restarted.", "ZIP 更新が完了し、サービスを再起動しました。", "ZIP 업데이트가 완료되어 서비스가 다시 시작되었습니다."],
    ["正在等待服務完成更新並重新啟動…", "Waiting for the service to finish updating and restart…", "サービスの更新完了と再起動を待っています…", "서비스 업데이트 완료 및 재시작을 기다리는 중…"],
    ["ZIP 更新完成，即將重新載入頁面。", "ZIP update completed. Reloading the page…", "ZIP 更新が完了しました。ページを再読み込みします…", "ZIP 업데이트가 완료되었습니다. 페이지를 다시 불러옵니다…"],
    ["ZIP 更新失敗", "ZIP update failed", "ZIP 更新に失敗しました", "ZIP 업데이트 실패"],
    ["請選擇 ZIP 檔案", "Select a ZIP file", "ZIP ファイルを選択してください", "ZIP 파일을 선택하세요"],
    ["存取策略", "Access policy", "アクセスポリシー", "접근 정책"],
    ["目前不使用額外限制", "No additional restrictions", "追加制限は使用していません", "추가 제한을 사용하지 않음"],
    ["要求存取金鑰", "Require an access key", "アクセスキーを要求", "접근 키 필요"],
    ["啟用 IP 白名單", "Enable IP allowlist", "IP 許可リストを有効化", "IP 허용 목록 사용"],
    ["允許的 IP（每行一筆）", "Allowed IPs (one per line)", "許可する IP（1 行につき 1 件）", "허용할 IP(한 줄에 하나)"],
    ["存取金鑰", "Access keys", "アクセスキー", "접근 키"],
    ["金鑰名稱", "Key name", "キー名", "키 이름"],
    ["核發金鑰", "Issue key", "キーを発行", "키 발급"],
    ["請立即複製，關閉後無法再次查看", "Copy it now; it cannot be displayed again after closing", "今すぐコピーしてください。閉じると再表示できません", "지금 복사하세요. 닫은 뒤에는 다시 볼 수 없습니다"],
    ["複製", "Copy", "コピー", "복사"],
    ["我已保存，關閉", "I saved it; close", "保存しました。閉じる", "저장했음, 닫기"],
    ["儲存安全設定", "Save security settings", "セキュリティ設定を保存", "보안 설정 저장"],
    ["選擇模型目錄", "Select model directory", "モデルフォルダーを選択", "모델 폴더 선택"],
    ["上一層", "Parent folder", "上の階層", "상위 폴더"],
    ["選擇此目錄", "Select this folder", "このフォルダーを選択", "이 폴더 선택"],
    ["請求失敗", "Request failed", "リクエストに失敗しました", "요청 실패"],
    ["登入狀態已失效", "Your session has expired", "ログインセッションの有効期限が切れました", "로그인 세션이 만료되었습니다"],
    ["大小未知", "Unknown size", "サイズ不明", "크기 알 수 없음"],
    ["目前沒有保存 Token", "No token is currently saved", "保存済み Token はありません", "현재 저장된 Token이 없습니다"],
    ["變更帳號或密碼後，所有既有登入工作階段都會失效。", "Changing the account or password invalidates all existing sessions.", "アカウントまたはパスワードを変更すると、既存のセッションはすべて無効になります。", "계정 또는 비밀번호를 변경하면 기존 로그인 세션이 모두 만료됩니다."],
    ["尚未核發任何金鑰。", "No access keys have been issued.", "アクセスキーはまだ発行されていません。", "발급된 접근 키가 없습니다."],
    ["撤銷", "Revoke", "無効化", "취소"],
    ["沒有子目錄", "No subfolders", "サブフォルダーはありません", "하위 폴더가 없습니다"],
    ["正在讀取目錄…", "Loading folder…", "フォルダーを読み込んでいます…", "폴더를 불러오는 중…"],
    ["設定已保存。", "Settings saved.", "設定を保存しました。", "설정을 저장했습니다."],
    ["設定已保存", "Settings saved", "設定を保存しました", "설정을 저장했습니다"],
    ["登入驗證已關閉。", "Sign-in authentication is off.", "ログイン認証を無効にしました。", "로그인 인증을 껐습니다."],
    ["管理介面已改為不需登入", "The admin console no longer requires sign-in", "管理画面のログインを不要にしました", "관리 화면에서 로그인이 필요하지 않습니다"],
    ["新密碼與確認密碼不一致。", "The new passwords do not match.", "新しいパスワードが一致しません。", "새 비밀번호가 일치하지 않습니다."],
    ["模型 API 安全設定已保存", "Model API security settings saved", "モデル API のセキュリティ設定を保存しました", "모델 API 보안 설정을 저장했습니다"],
    ["新金鑰已核發，請立即保存", "A new key was issued. Save it now.", "新しいキーを発行しました。今すぐ保存してください。", "새 키를 발급했습니다. 지금 저장하세요."],
    ["金鑰已複製", "Key copied", "キーをコピーしました", "키를 복사했습니다"],
    ["思考中", "Thinking", "思考中", "생각 중"],
    ["生成中…", "Generating…", "生成中…", "생성 중…"],
    ["你", "You", "あなた", "나"],
    ["錯誤", "Error", "エラー", "오류"],
    ["思考過程", "Reasoning", "思考過程", "사고 과정"],
    ["模型未提供最終回答", "The model did not provide a final answer", "モデルから最終回答がありません", "모델이 최종 답변을 제공하지 않았습니다"],
    ["目前的瀏覽器不支援串流回應", "This browser does not support streaming responses", "このブラウザーはストリーミング応答に対応していません", "이 브라우저는 스트리밍 응답을 지원하지 않습니다"],
    ["模型 Runtime 串流失敗", "Model Runtime streaming failed", "モデル Runtime のストリーミングに失敗しました", "모델 Runtime 스트리밍에 실패했습니다"],
    ["模型 Runtime 串流格式錯誤", "Invalid model Runtime stream format", "モデル Runtime のストリーム形式が不正です", "모델 Runtime 스트림 형식이 잘못되었습니다"],
    ["模型 Runtime 串流中斷，回答未完成", "The model Runtime stream was interrupted; the response is incomplete", "モデル Runtime のストリームが中断され、回答が完了していません", "모델 Runtime 스트림이 중단되어 답변이 완료되지 않았습니다"],
    ["模型 Runtime 沒有回傳對話內容", "The model Runtime returned no chat content", "モデル Runtime から会話内容が返されませんでした", "모델 Runtime이 대화 내용을 반환하지 않았습니다"],
    ["取消中…", "Cancelling…", "キャンセル中…", "취소 중…"],
    ["下載已取消", "Download cancelled", "ダウンロードをキャンセルしました", "다운로드를 취소했습니다"],
    ["測試", "Test", "テスト", "테스트"],
    ["測試中…", "Testing…", "テスト中…", "테스트 중…"],
    ["正在測試模型效能…", "Testing model performance…", "モデル性能をテストしています…", "모델 성능을 테스트하는 중…"],
    ["模型載入中，完成後將自動開始測試…", "Loading the model. The test will start automatically when ready…", "モデルを読み込んでいます。完了後、自動的にテストを開始します…", "모델을 불러오는 중입니다. 준비되면 자동으로 테스트를 시작합니다…"],
    ["模型載入逾時，請查看日誌後重新啟動服務", "Model loading timed out. Check the logs and restart the service.", "モデルの読み込みがタイムアウトしました。ログを確認してサービスを再起動してください。", "모델 로딩 시간이 초과되었습니다. 로그를 확인한 후 서비스를 다시 시작하세요."],
    ["模型效能測試逾時，請稍後再試", "The model performance test timed out. Please try again later.", "モデル性能テストがタイムアウトしました。しばらくしてから再試行してください。", "모델 성능 테스트 시간이 초과되었습니다. 잠시 후 다시 시도하세요."],
    ["模型效能測試結果", "Model performance test results", "モデル性能テスト結果", "모델 성능 테스트 결과"],
    ["模型服務運作正常", "The model service is working correctly", "モデルサービスは正常に動作しています", "모델 서비스가 정상적으로 작동합니다"],
    ["輸入 Tokens", "Input tokens", "入力 Tokens", "입력 Tokens"],
    ["輸出 Tokens", "Output tokens", "出力 Tokens", "출력 Tokens"],
    ["生成速度", "Generation speed", "生成速度", "생성 속도"],
    ["平均生成速度", "Average generation speed", "平均生成速度", "평균 생성 속도"],
    ["中位生成速度", "Median generation speed", "生成速度の中央値", "생성 속도 중앙값"],
    ["測試時間", "Test duration", "テスト時間", "테스트 시간"],
    ["重複 3 次測試", "Run 3 tests", "3 回繰り返しテスト", "3회 반복 테스트"],
    ["長輸出測試", "Long-output test", "長文出力テスト", "긴 출력 테스트"],
    ["正在進行重複測試", "Running repeated test", "繰り返しテストを実行中", "반복 테스트 실행 중"],
    ["正在進行長輸出測試（至少 500 Tokens）…", "Running long-output test (at least 500 tokens)…", "長文出力テストを実行中（500 Tokens 以上）…", "긴 출력 테스트 실행 중(최소 500 Tokens)…"],
    ["已完成 3 次效能測試", "Completed 3 performance tests", "3 回の性能テストが完了しました", "성능 테스트 3회 완료"],
    ["長輸出測試完成", "Long-output test completed", "長文出力テストが完了しました", "긴 출력 테스트 완료"],
    ["長輸出測試未達 500 Tokens", "Long-output test produced fewer than 500 tokens", "長文出力テストが 500 Tokens に達しませんでした", "긴 출력 테스트가 500 Tokens에 도달하지 못했습니다"],
    ["Runtime 未回傳完整的速度資料", "The Runtime did not return complete speed data", "Runtime から完全な速度データが返されませんでした", "Runtime이 완전한 속도 데이터를 반환하지 않았습니다"],
    ["關閉視窗", "Close", "閉じる", "닫기"],
    ["模型服務尚未啟動", "The model service is not running", "モデルサービスは起動していません", "모델 서비스가 실행 중이 아닙니다"],
    ["請先到執行狀態載入模型", "Load a model from Runtime first", "先に「実行状態」でモデルを読み込んでください", "먼저 실행 상태에서 모델을 불러오세요"],
    ["無法取得模型狀態", "Unable to retrieve model status", "モデル状態を取得できません", "모델 상태를 가져올 수 없습니다"],
    ["等待中", "Queued", "待機中", "대기 중"],
    ["下載中", "Downloading", "ダウンロード中", "다운로드 중"],
    ["完成", "Completed", "完了", "완료"],
    ["失敗", "Failed", "失敗", "실패"],
    ["新增啟動參數", "New launch profile", "起動プロファイルを追加", "새 시작 프로필"],
    ["尚未保存", "Not saved", "未保存", "저장되지 않음"],
    ["建立參數", "Create profile", "プロファイルを作成", "프로필 만들기"],
    ["啟動參數已保存。", "Launch profile saved.", "起動プロファイルを保存しました。", "시작 프로필을 저장했습니다."],
    ["啟動參數已保存", "Launch profile saved", "起動プロファイルを保存しました", "시작 프로필을 저장했습니다"],
    ["啟動參數已刪除", "Launch profile deleted", "起動プロファイルを削除しました", "시작 프로필을 삭제했습니다"],
    ["不使用 mmproj", "Do not use mmproj", "mmproj を使用しない", "mmproj 사용 안 함"],
    ["Qwen3.5 GGUF 需要搭配同目錄的 mmproj 才能由 mlx-server 正確生成內容；請先下載配對的 mmproj", "Qwen3.5 GGUF requires a matching mmproj in the same folder for correct mlx-server output. Download the matching mmproj first.", "Qwen3.5 GGUF を mlx-server で正しく生成するには、同じフォルダーの対応する mmproj が必要です。先に対応する mmproj をダウンロードしてください。", "Qwen3.5 GGUF를 mlx-server에서 올바르게 생성하려면 같은 폴더의 일치하는 mmproj가 필요합니다. 먼저 일치하는 mmproj를 다운로드하세요."],
    ["找到多個 mmproj，請在執行狀態頁選擇與 GGUF 模型配對的檔案", "Multiple mmproj files were found. Select the file matching the GGUF model on the Runtime page.", "複数の mmproj が見つかりました。実行状態ページで GGUF モデルに対応するファイルを選択してください。", "여러 mmproj 파일을 찾았습니다. 실행 상태 페이지에서 GGUF 모델과 일치하는 파일을 선택하세요."],
    ["尚無可用的 MLX 模型。", "No MLX models are available.", "利用可能な MLX モデルがありません。", "사용 가능한 MLX 모델이 없습니다."],
    ["尚無支援的 MLX 或 GGUF 模型", "No supported MLX or GGUF models", "対応する MLX または GGUF モデルがありません", "지원되는 MLX 또는 GGUF 모델이 없습니다"],
    ["尚無可用的 MLX 或 GGUF 模型。", "No MLX or GGUF models are available.", "利用可能な MLX または GGUF モデルがありません。", "사용 가능한 MLX 또는 GGUF 모델이 없습니다."],
    ["尚無可用的 GGUF 模型。", "No GGUF models are available.", "利用可能な GGUF モデルがありません。", "사용 가능한 GGUF 모델이 없습니다."],
    ["請先選擇 Target 模型。", "Select a Target model first.", "先に Target モデルを選択してください。", "먼저 Target 모델을 선택하세요."],
    ["模型服務已停止", "Model service stopped", "モデルサービスを停止しました", "모델 서비스를 중지했습니다"],
    ["模型服務日誌已清除", "Model service log cleared", "モデルサービスログを消去しました", "모델 서비스 로그를 지웠습니다"],
    ["API Base URL 已複製", "API Base URL copied", "API Base URL をコピーしました", "API Base URL을 복사했습니다"],
    ["資料已更新", "Data refreshed", "データを更新しました", "데이터를 새로 고쳤습니다"]
    ,["簡易對話 · Tanpopo", "Chat · Tanpopo", "チャット · Tanpopo", "간단 대화 · Tanpopo"]
    ,["啟動參數 · Tanpopo", "Launch profiles · Tanpopo", "起動プロファイル · Tanpopo", "시작 프로필 · Tanpopo"]
    ,["模型下載 · Tanpopo", "Model download · Tanpopo", "モデルのダウンロード · Tanpopo", "모델 다운로드 · Tanpopo"]
    ,["系統設定 · Tanpopo", "System settings · Tanpopo", "システム設定 · Tanpopo", "시스템 설정 · Tanpopo"]
    ,["Tanpopo 登入", "Sign in · Tanpopo", "Tanpopo ログイン", "Tanpopo 로그인"]
    ,["儲存參數組合，啟動時再與選定的 GGUF 動態組合", "Save reusable parameters and combine them with the selected GGUF at launch", "再利用可能なパラメーターを保存し、起動時に選択した GGUF と組み合わせます", "재사용할 매개변수를 저장하고 시작할 때 선택한 GGUF와 결합합니다"]
    ,["<選擇的 MLX 模型目錄或 GGUF>", "<selected MLX model directory or GGUF>", "<選択した MLX モデルフォルダーまたは GGUF>", "<선택한 MLX 모델 폴더 또는 GGUF>"]
    ,["llama-server（跨平台／GGUF）", "llama-server (cross-platform / GGUF)", "llama-server（クロスプラットフォーム／GGUF）", "llama-server(크로스 플랫폼/GGUF)"]
    ,["DFlash 等需要 Draft 模型的模式，請選擇模型目錄內相容且配對的 GGUF；MTP 不需要填寫。", "For DFlash and other modes that require a Draft model, select a compatible paired GGUF from the model directory. MTP does not require one.", "DFlash など Draft モデルが必要なモードでは、モデルフォルダー内の互換性がある GGUF を選択してください。MTP では不要です。", "DFlash처럼 Draft 모델이 필요한 모드는 모델 폴더에서 호환되는 GGUF를 선택하세요. MTP에는 필요하지 않습니다."]
    ,["使用官方 repository / resolve / revision / filename 下載方式", "Uses the official repository / resolve / revision / filename download path", "公式の repository / resolve / revision / filename 方式でダウンロードします", "공식 repository / resolve / revision / filename 방식으로 다운로드합니다"]
    ,["每個主 GGUF 會建立獨立目錄；下載前會依 Hugging Face metadata 尋找同一或外部 repository 的配對 mmproj 與 DFlash Draft。", "Each primary GGUF gets its own folder. Hugging Face metadata is used to find matching mmproj and DFlash Draft files in the same or an external repository.", "各メイン GGUF に専用フォルダーを作成し、Hugging Face metadata から同一または外部 repository の mmproj と DFlash Draft を検索します。", "각 기본 GGUF마다 별도 폴더를 만들고 Hugging Face metadata로 같은 repository 또는 외부 repository의 mmproj와 DFlash Draft를 찾습니다."]
    ,["會檢查 repository 內的 config.json 與 safetensors，並把 Tokenizer、Processor、Chat Template 及所有權重下載到獨立的 MLX 模型目錄。", "Checks config.json and safetensors, then downloads the Tokenizer, Processor, Chat Template, and all weights into a dedicated MLX model folder.", "repository の config.json と safetensors を確認し、Tokenizer、Processor、Chat Template、全ウェイトを専用の MLX モデルフォルダーへ保存します。", "repository의 config.json과 safetensors를 확인한 뒤 Tokenizer, Processor, Chat Template 및 모든 가중치를 별도 MLX 모델 폴더에 저장합니다."]
    ,["輸入欄位會優先使用英數鍵盤，不限制帳號密碼可用字元。", "Input fields prefer an alphanumeric keyboard but do not restrict credential characters.", "入力欄は英数字キーボードを優先しますが、使用できる文字は制限しません。", "입력란은 영문·숫자 키보드를 우선 사용하지만 로그인 문자에는 제한이 없습니다."]
    ,["帳號密碼由", "Credentials are managed by", "認証情報は", "로그인 정보는"]
    ,["管理；服務不建立使用者資料庫。", ". The service does not create a user database.", "で管理され、ユーザーデータベースは作成しません。", "에서 관리하며 서비스는 사용자 데이터베이스를 만들지 않습니다."]
    ,["儲存於本機", "Stored locally in", "ローカル保存先", "로컬 저장 위치"]
    ,["Runtime 由應用程式自動管理；此處只設定兩種模型格式的掃描與下載目錄。", "Runtimes are managed automatically; configure only the scan and download folders for the two model formats here.", "Runtime はアプリが自動管理します。ここでは 2 種類のモデル形式の検索・保存先のみ設定します。", "Runtime은 앱이 자동 관리합니다. 여기서는 두 모델 형식의 검색 및 다운로드 폴더만 설정합니다."]
    ,["按資料夾按鈕選擇服務主機上的模型目錄，選取後再儲存設定。", "Use the folder button to select a model directory on the service host, then save the settings.", "フォルダーボタンでサービスホスト上のモデルフォルダーを選択し、設定を保存してください。", "폴더 버튼으로 서비스 호스트의 모델 폴더를 선택한 뒤 설정을 저장하세요."]
    ,["Token 僅在存取 gated 或 private repository 時需要。", "A token is required only for gated or private repositories.", "Token は gated または private repository にアクセスする場合のみ必要です。", "Token은 gated 또는 private repository에 접근할 때만 필요합니다."]
    ,["新安裝預設為", "New installations default to", "新規インストールの既定値は", "새 설치의 기본값은"]
    ,["。密碼不會由管理 API 回傳，也不會顯示既有明文。", ". Passwords are never returned by the management API, and stored plaintext is not displayed.", "です。パスワードは管理 API から返されず、保存済みの平文も表示しません。", "입니다. 비밀번호는 관리 API에서 반환되지 않으며 저장된 원문도 표시하지 않습니다."]
    ,["關閉後不需帳號密碼即可進入所有管理頁面", "When off, all admin pages are accessible without credentials", "無効にすると認証情報なしですべての管理ページへアクセスできます", "끄면 로그인 없이 모든 관리 페이지에 접근할 수 있습니다"]
    ,["策略與金鑰雜湊保存於本機安全設定檔", "Policies and key hashes are stored in a local security file", "ポリシーとキーハッシュはローカルのセキュリティ設定に保存されます", "정책과 키 해시는 로컬 보안 설정 파일에 저장됩니다"]
    ,["金鑰與 IP 白名單可各自使用；兩者同時啟用時，請求必須同時通過兩項檢查。", "Access keys and the IP allowlist can be used independently. When both are enabled, requests must pass both checks.", "アクセスキーと IP 許可リストは個別に使用できます。両方を有効にした場合、両方の検証が必要です。", "접근 키와 IP 허용 목록을 각각 사용할 수 있습니다. 둘 다 켜면 두 검사를 모두 통과해야 합니다."]
    ,["接受 Authorization Bearer 或 X-OpenLoader-Key", "Accept Authorization Bearer or X-OpenLoader-Key", "Authorization Bearer または X-OpenLoader-Key を使用", "Authorization Bearer 또는 X-OpenLoader-Key 허용"]
    ,["依實際連線來源 IP 判斷，不信任轉送標頭", "Uses the direct client IP and does not trust forwarded headers", "実際の接続元 IP を使用し、転送ヘッダーは信頼しません", "실제 연결 원본 IP를 사용하며 전달 헤더는 신뢰하지 않습니다"]
    ,["支援完整 IPv4／IPv6、CIDR，以及", "Supports full IPv4/IPv6 addresses, CIDR, and", "IPv4／IPv6、CIDR、および", "전체 IPv4/IPv6, CIDR 및"]
    ,["萬用字元；單獨輸入", "wildcards. Entering", "ワイルドカードに対応します。", "와일드카드를 지원합니다."]
    ,["代表允許所有 IP。", "alone permits every IP.", "だけを入力するとすべての IP を許可します。", "만 입력하면 모든 IP를 허용합니다."]
    ,["金鑰明文只在核發時顯示一次，系統僅保存 SHA-256 雜湊；兩個 Runtime 會在數秒內同步撤銷結果。", "Key plaintext is shown once at issuance; only a SHA-256 hash is saved. Both Runtimes synchronize revocations within seconds.", "キーの平文は発行時に一度だけ表示され、SHA-256 ハッシュのみ保存されます。両 Runtime は数秒以内に失効を反映します。", "키 원문은 발급 시 한 번만 표시되며 SHA-256 해시만 저장됩니다. 두 Runtime은 몇 초 안에 취소 상태를 동기화합니다."]
    ,["讀取中…", "Loading…", "読み込み中…", "불러오는 중…"]
  ];

  const languages = ["zh-Hant", "en", "ja", "ko"];
  const dictionaries = Object.fromEntries(languages.map((language) => [language, new Map()]));
  rows.forEach((row) => languages.forEach((language, index) => dictionaries[language].set(row[0], row[index])));

  function normalizeLanguage(value) {
    const normalized = String(value || "auto").trim().toLowerCase();
    if (normalized === "auto") return "auto";
    if (["zh-hant", "zh-tw", "zh-hk"].includes(normalized)) return "zh-Hant";
    if (normalized.startsWith("ja")) return "ja";
    if (normalized.startsWith("ko")) return "ko";
    if (normalized.startsWith("en")) return "en";
    return "auto";
  }

  function normalizeTheme(value) {
    const normalized = String(value || "tanpopo").trim().toLowerCase();
    return ["tanpopo", "ocean", "sakura", "wisteria"].includes(normalized) ? normalized : "tanpopo";
  }

  function resolvedLanguage(value = selectedLanguage) {
    const normalized = normalizeLanguage(value);
    if (normalized !== "auto") return normalized;
    const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const candidate of candidates) {
      const language = String(candidate || "").toLowerCase();
      if (language.startsWith("zh") && (language.includes("hant") || language.includes("tw") || language.includes("hk"))) return "zh-Hant";
      if (language.startsWith("ja")) return "ja";
      if (language.startsWith("ko")) return "ko";
      if (language.startsWith("en")) return "en";
    }
    return "en";
  }

  let selectedLanguage = normalizeLanguage(localStorage.getItem(LANGUAGE_KEY) || "auto");
  let selectedTheme = normalizeTheme(localStorage.getItem(THEME_KEY) || "tanpopo");
  const textSources = new WeakMap();
  const attributeSources = new WeakMap();
  const ignoredSelector = "script, style, code, pre, .chat-message, #chatMessages, #logOutput, #commandPreview";

  function t(source) {
    if (typeof source !== "string" || !source) return source;
    const language = resolvedLanguage();
    const exact = dictionaries[language]?.get(source);
    if (exact) return exact;
    const rules = {
      en: [
        [/^有新版本 (.+) 可用。$/, "New version $1 is available."],
        [/^發現新版本 (.+)，請至「系統設定 → 關於」查看。$/, "New version $1 is available. See System settings → About."],
        [/^(.+) 已就緒$/, "$1 ready"], [/^(.+) 執行中$/, "$1 running"],
        [/^(.+) 已停止$/, "$1 stopped"], [/^(.+) 日誌$/, "$1 log"],
        [/^(.+) 已啟動$/, "$1 started"], [/^修改於 (.+)$/, "Modified $1"],
        [/^更新於 (.+)$/, "Updated $1"],
        [/^已啟用，Draft：(.+)$/, "Enabled. Draft: $1"],
        [/^模型架構 (.+) 不支援 DFlash。$/, "Model architecture $1 does not support DFlash."],
        [/^啟動參數指定的 Draft 不存在：(.+)$/, "The Draft selected by the launch profile does not exist: $1"],
        [/^可用 Draft：(.+)（預設關閉）$/, "Available Draft: $1 (off by default)"]
      ],
      ja: [
        [/^有新版本 (.+) 可用。$/, "新しいバージョン $1 を利用できます。"],
        [/^發現新版本 (.+)，請至「系統設定 → 關於」查看。$/, "新しいバージョン $1 を利用できます。「システム設定 → このアプリについて」を確認してください。"],
        [/^(.+) 已就緒$/, "$1 準備完了"], [/^(.+) 執行中$/, "$1 実行中"],
        [/^(.+) 已停止$/, "$1 停止"], [/^(.+) 日誌$/, "$1 ログ"],
        [/^(.+) 已啟動$/, "$1 を起動しました"], [/^修改於 (.+)$/, "更新日時 $1"],
        [/^更新於 (.+)$/, "更新日時 $1"],
        [/^已啟用，Draft：(.+)$/, "有効、Draft：$1"],
        [/^模型架構 (.+) 不支援 DFlash。$/, "モデル構成 $1 は DFlash に対応していません。"],
        [/^啟動參數指定的 Draft 不存在：(.+)$/, "起動プロファイルで指定された Draft がありません：$1"],
        [/^可用 Draft：(.+)（預設關閉）$/, "利用可能な Draft：$1（既定ではオフ）"]
      ],
      ko: [
        [/^有新版本 (.+) 可用。$/, "새 버전 $1을 사용할 수 있습니다."],
        [/^發現新版本 (.+)，請至「系統設定 → 關於」查看。$/, "새 버전 $1을 사용할 수 있습니다. 시스템 설정 → 정보를 확인하세요."],
        [/^(.+) 已就緒$/, "$1 준비됨"], [/^(.+) 執行中$/, "$1 실행 중"],
        [/^(.+) 已停止$/, "$1 중지됨"], [/^(.+) 日誌$/, "$1 로그"],
        [/^(.+) 已啟動$/, "$1 시작됨"], [/^修改於 (.+)$/, "수정: $1"],
        [/^更新於 (.+)$/, "업데이트: $1"],
        [/^已啟用，Draft：(.+)$/, "켜짐. Draft: $1"],
        [/^模型架構 (.+) 不支援 DFlash。$/, "모델 아키텍처 $1은 DFlash를 지원하지 않습니다."],
        [/^啟動參數指定的 Draft 不存在：(.+)$/, "시작 프로필에서 지정한 Draft가 없습니다: $1"],
        [/^可用 Draft：(.+)（預設關閉）$/, "사용 가능한 Draft: $1(기본값 꺼짐)"]
      ]
    }[language] || [];
    for (const [pattern, replacement] of rules) {
      if (pattern.test(source)) return source.replace(pattern, replacement);
    }
    return source;
  }

  function translateTextNode(node, force = false) {
    if (!node.parentElement || node.parentElement.closest(ignoredSelector)) return;
    const raw = node.nodeValue || "";
    const trimmed = raw.trim();
    if (!trimmed) return;
    const previous = textSources.get(node);
    if (!previous || (!force && raw !== previous.rendered)) {
      textSources.set(node, { source: trimmed, rendered: raw });
    }
    const state = textSources.get(node);
    const translated = t(state.source);
    const prefix = raw.match(/^\s*/)?.[0] || "";
    const suffix = raw.match(/\s*$/)?.[0] || "";
    const rendered = `${prefix}${translated}${suffix}`;
    state.rendered = rendered;
    if (raw !== rendered) node.nodeValue = rendered;
  }

  function translateElement(element, force = false) {
    if (!(element instanceof Element) || element.closest(ignoredSelector)) return;
    const state = attributeSources.get(element) || {};
    ["placeholder", "title", "aria-label"].forEach((attribute) => {
      if (!element.hasAttribute(attribute)) return;
      const raw = element.getAttribute(attribute) || "";
      const previous = state[attribute];
      if (!previous || (!force && raw !== previous.rendered)) state[attribute] = { source: raw, rendered: raw };
      const translated = t(state[attribute].source);
      state[attribute].rendered = translated;
      if (raw !== translated) element.setAttribute(attribute, translated);
    });
    attributeSources.set(element, state);
  }

  function translateTree(root = document, force = false) {
    if (root instanceof Text) {
      translateTextNode(root, force);
      return;
    }
    if (root instanceof Element) translateElement(root, force);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node instanceof Text) translateTextNode(node, force);
      else translateElement(node, force);
    }
  }

  function applyLanguage() {
    document.documentElement.lang = resolvedLanguage();
    translateTree(document, true);
    document.dispatchEvent(new CustomEvent("tanpopo:languagechange", {
      detail: { selected: selectedLanguage, resolved: resolvedLanguage() }
    }));
  }

  function setLanguage(value) {
    selectedLanguage = normalizeLanguage(value);
    localStorage.setItem(LANGUAGE_KEY, selectedLanguage);
    applyLanguage();
  }

  function getLanguage() {
    return { selected: selectedLanguage, resolved: resolvedLanguage() };
  }

  function applyTheme() {
    document.documentElement.dataset.theme = selectedTheme;
    document.dispatchEvent(new CustomEvent("tanpopo:themechange", {
      detail: { theme: selectedTheme }
    }));
  }

  function setTheme(value) {
    selectedTheme = normalizeTheme(value);
    localStorage.setItem(THEME_KEY, selectedTheme);
    applyTheme();
  }

  function getTheme() {
    return selectedTheme;
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: {
        "Accept": "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });
    const text = await response.text();
    let payload = {};
    if (text) {
      try { payload = JSON.parse(text); } catch (_) { payload = {}; }
    }
    if (response.status === 401 && payload?.error?.source !== "runtime") {
      location.replace("/login.html");
      throw new Error(t("登入狀態已失效"));
    }
    if (!response.ok) throw new Error(payload?.error?.message || `${t("請求失敗")} (${response.status})`);
    return payload;
  }

  function showMessage(message, kind = "success") {
    const toast = byId("globalMessage");
    if (!toast) return;
    toast.textContent = t(message);
    toast.className = `toast page-toast ${kind}`;
    toast.hidden = false;
    window.clearTimeout(showMessage.timeout);
    showMessage.timeout = window.setTimeout(() => { toast.hidden = true; }, 4800);
  }

  function formatBytes(value) {
    if (!Number.isFinite(value) || value < 0) return t("大小未知");
    const units = ["B", "KiB", "MiB", "GiB", "TiB"];
    let current = value;
    let index = 0;
    while (current >= 1024 && index < units.length - 1) {
      current /= 1024;
      index += 1;
    }
    return `${current.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
  }

  function formatTime(value) {
    if (!value || value.startsWith("0001-")) return "—";
    const locale = { "zh-Hant": "zh-TW", en: "en", ja: "ja-JP", ko: "ko-KR" }[resolvedLanguage()];
    return new Intl.DateTimeFormat(locale, {
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
    }).format(new Date(value));
  }

  async function logout() {
    try { await api("/api/logout", { method: "POST", body: JSON.stringify({}) }); }
    finally { location.replace("/login.html"); }
  }

  async function updateAuthenticationControls() {
    const logoutButton = byId("logoutButton");
    if (!logoutButton) return;
    try {
      const response = await fetch("/api/session", {
        credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" }
      });
      if (!response.ok) return;
      const state = await response.json();
      logoutButton.hidden = !state.authentication_enabled;
    } catch (_) {
      // 頁面主要功能仍可運作；下一次 API 請求會處理登入狀態。
    }
  }

  async function syncInterfacePreferences() {
    try {
      const response = await fetch("/api/settings", {
        credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" }
      });
      if (!response.ok) return;
      const settings = await response.json();
      setLanguage(settings.ui_language || "auto");
      if (Object.prototype.hasOwnProperty.call(settings, "ui_theme")) {
        setTheme(settings.ui_theme || "tanpopo");
      }
    } catch (_) {
      // 本機保存的偏好仍可使用；下次成功連線時會再同步服務端設定。
    }
  }

  function updateNoticeWasShown(status) {
    const key = `tanpopo.updateNotice.${status.current_version || "unknown"}.${status.latest_version || "unknown"}`;
    try {
      if (sessionStorage.getItem(key) === "1") return true;
      sessionStorage.setItem(key, "1");
    } catch (_) {
      // 隱私模式可能停用 Web Storage；通知仍可正常顯示。
    }
    return false;
  }

  async function checkForAppUpdate() {
    try {
      const response = await fetch("/api/app-version", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Accept": "application/json" }
      });
      if (!response.ok) return;
      const status = await response.json();
      if (!status.update_available || updateNoticeWasShown(status)) return;
      const latest = String(status.latest_version || "").trim() || "—";
      showMessage(`發現新版本 ${latest}，請至「系統設定 → 關於」查看。`);
      window.clearTimeout(showMessage.timeout);
      showMessage.timeout = window.setTimeout(() => {
        const toast = byId("globalMessage");
        if (toast) toast.hidden = true;
      }, 12000);
    } catch (_) {
      // 自動更新檢查失敗不影響主要功能；關於頁面仍可手動重試。
    }
  }

  function metricBand(metric) {
    if (!metric?.available || !Number.isFinite(Number(metric.percent))) return "unavailable";
    const percent = Number(metric.percent);
    if (percent >= 80) return "high";
    if (percent >= 50) return "medium";
    return "low";
  }

  function renderSystemMetric(name, metric) {
    const element = document.querySelector(`[data-system-metric="${name}"]`);
    if (!element) return;
    const available = Boolean(metric?.available) && Number.isFinite(Number(metric?.percent));
    const percent = available ? Math.max(0, Math.min(100, Number(metric.percent))) : 0;
    const band = metricBand(metric);
    element.dataset.band = band;
    element.querySelector(".system-metric-value").textContent = available ? `${percent.toFixed(1)}%` : "N/A";
    const fill = element.querySelector(".system-metric-fill");
    fill.style.width = `${percent}%`;
    const label = element.querySelector(".system-metric-label").textContent;
    element.setAttribute("aria-label", available ? `${label} ${percent.toFixed(1)}%` : `${label} N/A`);
    const device = String(metric?.device || "").trim();
    if (device) element.title = device;
    else element.removeAttribute("title");
  }

  function installSystemStatusBar() {
    if (byId("systemStatusBar")) return;
    const footer = document.createElement("footer");
    footer.id = "systemStatusBar";
    footer.className = "system-status-bar";
    footer.setAttribute("aria-label", "系統資源使用率");
    footer.innerHTML = `
      <div class="system-status-inner" role="status" aria-live="off">
        ${["CPU", "GPU", "MEMORY"].map((label) => `
          <div class="system-metric" data-system-metric="${label.toLowerCase()}" data-band="unavailable">
            <span class="system-metric-label">${label}</span>
            <span class="system-metric-track" aria-hidden="true"><i class="system-metric-fill"></i></span>
            <strong class="system-metric-value">N/A</strong>
          </div>
        `).join("")}
      </div>`;
    document.body.appendChild(footer);
    document.body.classList.add("has-system-status-bar");

    const refresh = async () => {
      try {
        const response = await fetch("/api/system/metrics", {
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Accept": "application/json" }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const snapshot = await response.json();
        renderSystemMetric("gpu", snapshot.gpu);
        renderSystemMetric("cpu", snapshot.cpu);
        renderSystemMetric("memory", snapshot.memory);
      } catch (_) {
        renderSystemMetric("gpu", null);
        renderSystemMetric("cpu", null);
        renderSystemMetric("memory", null);
      }
    };
    refresh();
    window.setInterval(refresh, 3000);
  }

  function installContentScrollBehavior() {
    const scroller = document.querySelector("body:not(.login-page) > .page-shell");
    if (!scroller) return;
    const indicator = document.createElement("i");
    indicator.className = "content-scrollbar";
    indicator.setAttribute("aria-hidden", "true");
    document.body.appendChild(indicator);
    let hideTimer = 0;

    const updateIndicator = () => {
      const maximumScroll = scroller.scrollHeight - scroller.clientHeight;
      if (maximumScroll <= 0) {
        indicator.hidden = true;
        return;
      }
      indicator.hidden = false;
      const bounds = scroller.getBoundingClientRect();
      const trackHeight = Math.max(0, bounds.height - 4);
      const thumbHeight = Math.max(42, trackHeight * (scroller.clientHeight / scroller.scrollHeight));
      const availableTravel = Math.max(0, trackHeight - thumbHeight);
      const offset = availableTravel * (scroller.scrollTop / maximumScroll);
      indicator.style.top = `${bounds.top + 2 + offset}px`;
      indicator.style.height = `${thumbHeight}px`;
    };

    scroller.addEventListener("scroll", () => {
      updateIndicator();
      indicator.classList.add("visible");
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => indicator.classList.remove("visible"), 850);
    }, { passive: true });
    window.addEventListener("resize", updateIndicator, { passive: true });
    if (window.ResizeObserver) {
      const resizeObserver = new ResizeObserver(updateIndicator);
      resizeObserver.observe(scroller);
    }
    window.requestAnimationFrame(updateIndicator);
  }

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === "characterData") translateTextNode(mutation.target);
      mutation.addedNodes.forEach((node) => translateTree(node));
    });
  });

  applyTheme();
  applyLanguage();
  installSystemStatusBar();
  installContentScrollBehavior();
  observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
  byId("logoutButton")?.addEventListener("click", logout);
  updateAuthenticationControls();
  syncInterfacePreferences();
  window.setTimeout(checkForAppUpdate, 400);
  window.setInterval(checkForAppUpdate, 5 * 60 * 1000);
  window.LlamaLoader = {
    api, byId, showMessage, formatBytes, formatTime, t, setLanguage, getLanguage, setTheme, getTheme
  };
})();
