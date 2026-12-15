package llamacpp

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestROCmProfile(t *testing.T) {
	root := t.TempDir()
	if err := os.Mkdir(filepath.Join(root, "profiles"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "profiles", "tanpopo-vulkan-test.conf"), []byte("model=a.gguf\nspec_type=draft-mtp\ndraft_n_max=2\n"), 0600); err != nil {
		t.Fatal(err)
	}
	input := []string{"--tanpopo-vulkan-test", "--device", "Vulkan0", "--openloader-access-control", "config", "--spec-draft-n-max", "4"}
	got, err := rocmTextArgs(input, root, root, filepath.Join(root, "a.gguf"))
	if err != nil || strings.Join(got, " ") != "--device ROCm0 --spec-type draft-mtp --spec-draft-n-max 2" {
		t.Fatal(got, err)
	}
	if _, err := rocmTextArgs(input, root, root, filepath.Join(root, "b.gguf")); err == nil {
		t.Fatal("未阻擋不匹配的模型")
	}
}
