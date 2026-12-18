package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	log.SetFlags(log.LstdFlags | log.LUTC)
	cfg := LoadConfig()

	if cfg.BridgeSecret == "" {
		log.Println("[WARN] WHATSAPP_BRIDGE_SECRET is empty. Set it in .env before running in production or with Next.js.")
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	bridge, err := NewBridge(ctx, cfg)
	if err != nil {
		log.Fatalf("[FATAL] Failed to initialize WhatsApp bridge: %v", err)
	}

	srv := NewHTTPServer(cfg.ListenAddr, cfg.BridgeSecret, bridge)

	go func() {
		log.Printf("[Bridge] HTTP server listening on http://%s", cfg.ListenAddr)
		if err := srv.Start(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("[FATAL] HTTP server error: %v", err)
		}
	}()

	// Auto-connect on startup (reuses saved session if paired, or emits QR if unpaired)
	if err := bridge.ConnectOrPair(); err != nil {
		log.Printf("[Bridge] Initial connect error: %v", err)
	}

	// Start background poll & heartbeat loops
	go bridge.RunLoops(ctx)

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)
	sig := <-sigCh
	log.Printf("[Bridge] Received signal %s, shutting down gracefully...", sig)

	cancel()
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer shutdownCancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("[Bridge] HTTP shutdown error: %v", err)
	}
	bridge.Close()
	log.Println("[Bridge] Shutdown complete.")
}
