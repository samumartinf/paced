#include "bindings/bindings.h"

#include <stdint.h>

// Swift drop-in (PacedWidgetBridge.swift exports `paced_widget_snapshot_write`
// via @_cdecl). Hand the function pointer to Rust before start_app() so the
// cargo cdylib link never has to resolve a symbol that only Swift defines —
// see src-tauri/src/lib.rs (widget_bridge).
extern "C" {
	int32_t paced_widget_snapshot_write(const char *payload);
	void paced_widget_register_writer(int32_t (*writer)(const char *));
}

int main(int argc, char * argv[]) {
	paced_widget_register_writer(&paced_widget_snapshot_write);
	ffi::start_app();
	return 0;
}
