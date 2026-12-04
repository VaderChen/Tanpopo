package llamacpp

import (
	"path/filepath"
	"testing"

	"LlamaLoader/src/domain"
)

func TestPersistSpeculativeDraftState(t *testing.T) {
	for _, rt := range []string{domain.RuntimeLlamaServer, domain.RuntimeMLXServer} {
		for _, draft := range []string{"", "draft"} {
			t.Run(rt+"/"+draft, func(t *testing.T) {
				file := filepath.Join(t.TempDir(), "state.json")
				store, err := newRuntimeStateStore(file)
				if err != nil {
					t.Fatal(err)
				}
				state := persistedRuntimeState{DesiredRunning: true, Runtime: rt, Model: "target", StartupCommandID: "profile", DraftKind: "mtp", DraftModel: draft}
				if err := store.Save(state); err != nil {
					t.Fatal(err)
				}
				loaded, err := newRuntimeStateStore(file)
				if err != nil {
					t.Fatal(err)
				}
				if got := loaded.Get(); got.DraftKind != "mtp" || got.DraftModel != draft || !got.DesiredRunning {
					t.Fatalf("還原結果錯誤 %+v", got)
				}
				state.DFlashEnabled = true
				if err := store.Save(state); (err != nil) != (draft == "") {
					t.Fatalf("DFlash 草稿驗證結果錯誤 %v", err)
				}
			})
		}
	}
}
