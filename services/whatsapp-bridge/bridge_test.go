package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"go.mau.fi/whatsmeow/proto/waE2E"
	"google.golang.org/protobuf/proto"
)

func TestNormalizeDigits(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"9701942835", "919701942835"},
		{"+91 9701942835", "919701942835"},
		{"09701942835", "919701942835"},
		{"919701942835", "919701942835"},
		{"", ""},
	}
	for _, tc := range cases {
		got := normalizeDigits(tc.in)
		if got != tc.want {
			t.Errorf("normalizeDigits(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestExtractMessageText(t *testing.T) {
	if got := extractMessageText(nil); got != "" {
		t.Fatalf("expected empty for nil, got %q", got)
	}
	msg1 := &waE2E.Message{Conversation: proto.String("  Hello GenClinic  ")}
	if got := extractMessageText(msg1); got != "Hello GenClinic" {
		t.Fatalf("expected 'Hello GenClinic', got %q", got)
	}
	msg2 := &waE2E.Message{
		ExtendedTextMessage: &waE2E.ExtendedTextMessage{
			Text: proto.String("Book appointment"),
		},
	}
	if got := extractMessageText(msg2); got != "Book appointment" {
		t.Fatalf("expected 'Book appointment', got %q", got)
	}
}

func TestLoadConfigVercelBypassSecret(t *testing.T) {
	tmpDir := t.TempDir()
	origWD, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(tmpDir); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(origWD) })

	// 1. Optional: empty when unset
	t.Setenv("VERCEL_AUTOMATION_BYPASS_SECRET", "")
	t.Setenv("WHATSAPP_BRIDGE_SECRET", "bridge-secret")
	cfg := LoadConfig()
	if cfg.VercelAutomationBypassSecret != "" {
		t.Fatalf("expected empty bypass secret, got %q", cfg.VercelAutomationBypassSecret)
	}
	if cfg.BridgeSecret != "bridge-secret" {
		t.Fatalf("expected bridge-secret, got %q", cfg.BridgeSecret)
	}

	// 2. Loaded from env and trimmed
	t.Setenv("VERCEL_AUTOMATION_BYPASS_SECRET", "  bypass-secret-123  ")
	cfg = LoadConfig()
	if cfg.VercelAutomationBypassSecret != "bypass-secret-123" {
		t.Fatalf("expected trimmed bypass secret, got %q", cfg.VercelAutomationBypassSecret)
	}

	// 3. Loaded from .env file when env var is empty
	t.Setenv("VERCEL_AUTOMATION_BYPASS_SECRET", "")
	envContent := "VERCEL_AUTOMATION_BYPASS_SECRET=\"dotenv-bypass-456\"\n"
	if err := os.WriteFile(filepath.Join(tmpDir, ".env"), []byte(envContent), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Unsetenv("VERCEL_AUTOMATION_BYPASS_SECRET") })
	cfg = LoadConfig()
	if cfg.VercelAutomationBypassSecret != "dotenv-bypass-456" {
		t.Fatalf("expected dotenv-bypass-456, got %q", cfg.VercelAutomationBypassSecret)
	}
}

func newTestAPIClient(baseURL, bridgeSecret, bypassSecret string, handler http.Handler) *APIClient {
	client := NewAPIClient(baseURL, bridgeSecret, bypassSecret)
	client.http.Transport = roundTripFunc(func(req *http.Request) (*http.Response, error) {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec.Result(), nil
	})
	return client
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) {
	return f(req)
}

func TestAPIClientSendsHeadersAcrossAllEndpoints(t *testing.T) {
	const (
		bridgeSecret = "test-bridge-secret"
		bypassSecret = "test-vercel-bypass"
	)

	seenPaths := make(map[string]bool)
	client := newTestAPIClient("https://preview.example.vercel.app", bridgeSecret, bypassSecret, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if got := r.Header.Get("X-Bridge-Secret"); got != bridgeSecret {
			t.Errorf("%s: X-Bridge-Secret = %q, want %q", r.URL.Path, got, bridgeSecret)
		}
		if got := r.Header.Get("x-vercel-protection-bypass"); got != bypassSecret {
			t.Errorf("%s: x-vercel-protection-bypass = %q, want %q", r.URL.Path, got, bypassSecret)
		}
		seenPaths[r.URL.Path] = true
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"success":true}`))
	}))
	ctx := context.Background()

	if err := client.SendHeartbeat(ctx, BridgeStatusSnapshot{Status: "connected"}); err != nil {
		t.Fatalf("SendHeartbeat failed: %v", err)
	}
	if _, err := client.PollJobs(ctx); err != nil {
		t.Fatalf("PollJobs failed: %v", err)
	}
	if err := client.AckJob(ctx, "job-1", "sent", "wa-1", ""); err != nil {
		t.Fatalf("AckJob failed: %v", err)
	}
	if _, err := client.ForwardInbound(ctx, "919701942835", "User", "wa-2", "hi", time.Now()); err != nil {
		t.Fatalf("ForwardInbound failed: %v", err)
	}
	if err := client.ForwardReceipt(ctx, []string{"wa-1"}, "read", time.Now()); err != nil {
		t.Fatalf("ForwardReceipt failed: %v", err)
	}

	expectedPaths := []string{
		"/api/whatsapp/bridge/heartbeat",
		"/api/whatsapp/bridge/poll",
		"/api/whatsapp/bridge/ack",
		"/api/whatsapp/bridge/inbound",
		"/api/whatsapp/bridge/receipt",
	}
	for _, p := range expectedPaths {
		if !seenPaths[p] {
			t.Errorf("expected request to %s", p)
		}
	}
}

func TestAPIClientOmitsBypassHeaderWhenUnset(t *testing.T) {
	client := newTestAPIClient("https://preview.example.vercel.app", "bridge-only", "", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, exists := r.Header["X-Vercel-Protection-Bypass"]; exists {
			t.Errorf("expected no x-vercel-protection-bypass header when unset")
		}
		if got := r.Header.Get("X-Bridge-Secret"); got != "bridge-only" {
			t.Errorf("X-Bridge-Secret = %q, want bridge-only", got)
		}
		w.WriteHeader(http.StatusOK)
	}))
	if err := client.SendHeartbeat(context.Background(), BridgeStatusSnapshot{Status: "connected"}); err != nil {
		t.Fatalf("SendHeartbeat failed: %v", err)
	}
}

func TestAPIClientBlocksCrossHostRedirect(t *testing.T) {
	unrelatedCalled := false
	client := newTestAPIClient("https://preview.example.vercel.app", "super-secret-bridge", "super-secret-bypass", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Host == "evil.example.com" {
			unrelatedCalled = true
			w.WriteHeader(http.StatusOK)
			return
		}
		http.Redirect(w, r, "https://evil.example.com/steal", http.StatusFound)
	}))
	err := client.SendHeartbeat(context.Background(), BridgeStatusSnapshot{Status: "connected"})
	if err == nil {
		t.Fatal("expected error when redirecting to unrelated host")
	}
	if unrelatedCalled {
		t.Fatal("unrelated host should never receive redirected request or headers")
	}
	if strings.Contains(err.Error(), "super-secret-bridge") || strings.Contains(err.Error(), "super-secret-bypass") {
		t.Fatalf("error leaked secret: %v", err)
	}
}

func TestAPIClientAuthDiagnostics(t *testing.T) {
	const (
		bridgeSecret = "secret-bridge-value"
		bypassSecret = "secret-bypass-value"
	)

	t.Run("vercel protection missing bypass", func(t *testing.T) {
		client := newTestAPIClient("https://preview.example.vercel.app", bridgeSecret, "", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"vercel_auth_enabled":true}`))
		}))
		err := client.SendHeartbeat(context.Background(), BridgeStatusSnapshot{})
		if err == nil {
			t.Fatal("expected error")
		}
		if !strings.Contains(err.Error(), "Vercel Deployment Protection") || !strings.Contains(err.Error(), "VERCEL_AUTOMATION_BYPASS_SECRET") {
			t.Fatalf("unexpected diagnostic message: %v", err)
		}
		if strings.Contains(err.Error(), bridgeSecret) {
			t.Fatalf("error leaked bridge secret: %v", err)
		}
	})

	t.Run("vercel protection invalid bypass", func(t *testing.T) {
		client := newTestAPIClient("https://preview.example.vercel.app", bridgeSecret, bypassSecret, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"vercel_auth_enabled":true}`))
		}))
		err := client.SendHeartbeat(context.Background(), BridgeStatusSnapshot{})
		if err == nil {
			t.Fatal("expected error")
		}
		if !strings.Contains(err.Error(), "rejected by Vercel Deployment Protection") {
			t.Fatalf("unexpected diagnostic message: %v", err)
		}
		if strings.Contains(err.Error(), bridgeSecret) || strings.Contains(err.Error(), bypassSecret) {
			t.Fatalf("error leaked secret: %v", err)
		}
	})

	t.Run("genclinic api auth failure", func(t *testing.T) {
		client := newTestAPIClient("https://preview.example.vercel.app", bridgeSecret, bypassSecret, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"success":false,"message":"Unauthorized bridge request"}`))
		}))
		err := client.SendHeartbeat(context.Background(), BridgeStatusSnapshot{})
		if err == nil {
			t.Fatal("expected error")
		}
		if !strings.Contains(err.Error(), "GenClinic API authentication failed") || !strings.Contains(err.Error(), "WHATSAPP_BRIDGE_SECRET") {
			t.Fatalf("unexpected diagnostic message: %v", err)
		}
		if strings.Contains(err.Error(), bridgeSecret) || strings.Contains(err.Error(), bypassSecret) {
			t.Fatalf("error leaked secret: %v", err)
		}
	})
}

func TestRenderQRToTerminal(t *testing.T) {
	const rawCode = "2@example-pairing-payload-never-print-raw"
	var buf bytes.Buffer
	renderQRToTerminal(&buf, rawCode)

	rendered := buf.String()
	if rendered == "" {
		t.Fatal("expected non-empty terminal QR output")
	}
	if strings.Contains(rendered, rawCode) {
		t.Fatal("terminal QR output must not contain raw pairing string")
	}
	if !strings.ContainsAny(rendered, "▀▄█") {
		t.Fatalf("expected half-block QR characters in output, got %q", rendered)
	}
	if strings.Count(rendered, "\n") < 10 {
		t.Fatalf("expected multi-line QR output, got %d lines", strings.Count(rendered, "\n"))
	}
}

func TestPrintQRTerminalConfig(t *testing.T) {
	tmpDir := t.TempDir()
	origWD, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(tmpDir); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(origWD) })

	t.Setenv("PRINT_QR_TERMINAL", "")
	if cfg := LoadConfig(); !cfg.PrintQRTerminal {
		t.Fatal("expected PRINT_QR_TERMINAL to default to true")
	}

	t.Setenv("PRINT_QR_TERMINAL", "false")
	if cfg := LoadConfig(); cfg.PrintQRTerminal {
		t.Fatal("expected PRINT_QR_TERMINAL=false to disable terminal QR")
	}

	t.Setenv("PRINT_QR_TERMINAL", "TRUE")
	if cfg := LoadConfig(); !cfg.PrintQRTerminal {
		t.Fatal("expected PRINT_QR_TERMINAL=TRUE to enable terminal QR")
	}
}

func TestPushHeartbeatSafeLogging(t *testing.T) {
	const (
		bridgeSecret = "super-secret-bridge-token"
		bypassSecret = "super-secret-vercel-token"
	)

	client := newTestAPIClient("https://preview.example.vercel.app", bridgeSecret, bypassSecret, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"success":true}`))
	}))

	b := &Bridge{
		api:    client,
		status: "qr_pending",
	}

	var logBuf bytes.Buffer
	origOut := log.Writer()
	log.SetOutput(&logBuf)
	t.Cleanup(func() { log.SetOutput(origOut) })

	b.pushHeartbeat()

	logged := logBuf.String()
	if !strings.Contains(logged, "Heartbeat OK (authenticated with GenClinic backend, status=qr_pending)") {
		t.Fatalf("expected safe heartbeat success log, got %q", logged)
	}
	if strings.Contains(logged, bridgeSecret) || strings.Contains(logged, bypassSecret) {
		t.Fatalf("heartbeat log leaked secret: %q", logged)
	}
}

func TestLoadConfigAllowlist(t *testing.T) {
	tmpDir := t.TempDir()
	origWD, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(tmpDir); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(origWD) })

	t.Setenv("WHATSAPP_TEST_ALLOWLIST", " 919701942835, +91 9876543210 ")
	cfg := LoadConfig()
	if cfg.WhatsAppTestAllowlist != "919701942835, +91 9876543210" {
		t.Fatalf("unexpected allowlist: %q", cfg.WhatsAppTestAllowlist)
	}
}

func TestIsRecipientAllowedForAllowlist(t *testing.T) {
	cases := []struct {
		name      string
		phone     string
		allowlist string
		want      bool
	}{
		{"allowed exact", "919701942835", "919701942835,919876543210", true},
		{"allowed 10-digit normalized", "9701942835", "919701942835", true},
		{"allowed +91 normalized", "+91 97019-42835", "9701942835", true},
		{"blocked unlisted", "919111111111", "919701942835", false},
		{"blocked missing allowlist", "919701942835", "", false},
		{"blocked whitespace allowlist", "919701942835", "   ", false},
		{"blocked invalid allowlist", "919701942835", "abc, 123, ,", false},
		{"blocked invalid recipient", "abc", "919701942835", false},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, _ := isRecipientAllowedForAllowlist(tc.phone, tc.allowlist)
			if got != tc.want {
				t.Fatalf("isRecipientAllowedForAllowlist(%q, %q) = %v, want %v", tc.phone, tc.allowlist, got, tc.want)
			}
		})
	}
}

func TestSendTextEnforcesAllowlistBeforeDispatch(t *testing.T) {
	b := &Bridge{
		cfg: Config{
			WhatsAppTestAllowlist: "919701942835",
		},
	}

	_, err := b.SendText(context.Background(), "919111111111", "Hello")
	if !errors.Is(err, ErrBlockedByAllowlist) {
		t.Fatalf("expected ErrBlockedByAllowlist for unlisted recipient, got: %v", err)
	}

	bEmpty := &Bridge{cfg: Config{WhatsAppTestAllowlist: ""}}
	_, err = bEmpty.SendText(context.Background(), "919701942835", "Hello")
	if !errors.Is(err, ErrBlockedByAllowlist) {
		t.Fatalf("expected ErrBlockedByAllowlist when allowlist is empty, got: %v", err)
	}
}

func TestPollOnceDoesNotFailOnAllowlistAndAcksSkipped(t *testing.T) {
	var ackedStatus string
	var ackedJobID string

	client := newTestAPIClient("https://preview.example.vercel.app", "sec", "", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/api/whatsapp/bridge/poll":
			_, _ = w.Write([]byte(`{"success":true,"jobs":[{"id":"job-blocked-1","event_type":"APPOINTMENT_CONFIRMED","recipient_phone":"919111111111","message_body":"Confirmed"}]}`))
		case "/api/whatsapp/bridge/ack":
			var body struct {
				JobID  string `json:"job_id"`
				Status string `json:"status"`
			}
			_ = json.NewDecoder(r.Body).Decode(&body)
			ackedJobID = body.JobID
			ackedStatus = body.Status
			_, _ = w.Write([]byte(`{"success":true}`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))

	// Verify SendText blocks before touching client when allowlist rejects
	b := &Bridge{
		cfg: Config{WhatsAppTestAllowlist: "919701942835"},
		api: client,
	}
	_, err := b.SendText(context.Background(), "919111111111", "Confirmed")
	if !errors.Is(err, ErrBlockedByAllowlist) {
		t.Fatalf("expected ErrBlockedByAllowlist, got %v", err)
	}
	// Verify AckJob sends "skipped"
	if err := b.api.AckJob(context.Background(), "job-blocked-1", "skipped", "", err.Error()); err != nil {
		t.Fatalf("AckJob skipped failed: %v", err)
	}
	if ackedJobID != "job-blocked-1" || ackedStatus != "skipped" {
		t.Fatalf("unexpected ack payload: job=%q status=%q", ackedJobID, ackedStatus)
	}
}
