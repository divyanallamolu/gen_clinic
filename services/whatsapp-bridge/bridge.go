package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/mdp/qrterminal/v3"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/store/sqlstore"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	waLog "go.mau.fi/whatsmeow/util/log"
	"google.golang.org/protobuf/proto"
	_ "modernc.org/sqlite"
)

type BridgeStatusSnapshot struct {
	Status             string  `json:"status"`
	QRCode             *string `json:"qr_code,omitempty"`
	QRUpdatedAt        *string `json:"qr_updated_at,omitempty"`
	PhoneNumber        *string `json:"phone_number,omitempty"`
	DeviceJID          *string `json:"device_jid,omitempty"`
	PushName           *string `json:"push_name,omitempty"`
	LastConnectedAt    *string `json:"last_connected_at,omitempty"`
	LastDisconnectedAt *string `json:"last_disconnected_at,omitempty"`
	LastError          *string `json:"last_error,omitempty"`
}

type Bridge struct {
	cfg       Config
	api       *APIClient
	container *sqlstore.Container
	client    *whatsmeow.Client
	startedAt time.Time

	mu                 sync.RWMutex
	status             string
	qrCode             string
	qrUpdatedAt        string
	phoneNumber        string
	deviceJID          string
	pushName           string
	lastConnectedAt    string
	lastDisconnectedAt string
	lastError          string
	connecting         bool

	seenMu   sync.Mutex
	seenMsgs map[string]time.Time
	sentMu   sync.Mutex
	sentIDs  map[string]time.Time
}

func NewBridge(ctx context.Context, cfg Config) (*Bridge, error) {
	dir := filepath.Dir(cfg.SessionDBPath)
	if dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return nil, fmt.Errorf("create session dir: %w", err)
		}
	}

	dsn := fmt.Sprintf("file:%s?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)", cfg.SessionDBPath)
	dbLog := waLog.Stdout("DB", "WARN", true)
	container, err := sqlstore.New(ctx, "sqlite", dsn, dbLog)
	if err != nil {
		return nil, fmt.Errorf("open sqlstore: %w", err)
	}

	deviceStore, err := container.GetFirstDevice(ctx)
	if err != nil {
		_ = container.Close()
		return nil, fmt.Errorf("get first device: %w", err)
	}

	clientLog := waLog.Stdout("Whatsmeow", "INFO", true)
	client := whatsmeow.NewClient(deviceStore, clientLog)
	client.EnableAutoReconnect = true
	client.InitialAutoReconnect = true

	b := &Bridge{
		cfg:       cfg,
		api:       NewAPIClient(cfg.GenClinicAPIURL, cfg.BridgeSecret, cfg.VercelAutomationBypassSecret),
		container: container,
		client:    client,
		startedAt: time.Now(),
		status:    "disconnected",
		seenMsgs:  make(map[string]time.Time),
		sentIDs:   make(map[string]time.Time),
	}

	if deviceStore.ID != nil {
		jidStr := deviceStore.ID.String()
		b.deviceJID = jidStr
		b.phoneNumber = deviceStore.ID.User
		b.pushName = deviceStore.PushName
	}

	client.AddEventHandler(b.handleEvent)
	return b, nil
}

func (b *Bridge) Snapshot() BridgeStatusSnapshot {
	b.mu.RLock()
	defer b.mu.RUnlock()

	snap := BridgeStatusSnapshot{
		Status: b.status,
	}
	if b.qrCode != "" {
		v := b.qrCode
		snap.QRCode = &v
	}
	if b.qrUpdatedAt != "" {
		v := b.qrUpdatedAt
		snap.QRUpdatedAt = &v
	}
	if b.phoneNumber != "" {
		v := b.phoneNumber
		snap.PhoneNumber = &v
	}
	if b.deviceJID != "" {
		v := b.deviceJID
		snap.DeviceJID = &v
	}
	if b.pushName != "" {
		v := b.pushName
		snap.PushName = &v
	}
	if b.lastConnectedAt != "" {
		v := b.lastConnectedAt
		snap.LastConnectedAt = &v
	}
	if b.lastDisconnectedAt != "" {
		v := b.lastDisconnectedAt
		snap.LastDisconnectedAt = &v
	}
	if b.lastError != "" {
		v := b.lastError
		snap.LastError = &v
	}
	return snap
}

func (b *Bridge) setStatus(status, errMsg string) {
	b.mu.Lock()
	b.status = status
	b.lastError = errMsg
	if status == "connected" {
		b.qrCode = ""
		b.qrUpdatedAt = ""
		b.lastConnectedAt = time.Now().UTC().Format(time.RFC3339)
		if b.client.Store.ID != nil {
			b.deviceJID = b.client.Store.ID.String()
			b.phoneNumber = b.client.Store.ID.User
			b.pushName = b.client.Store.PushName
		}
	} else if status == "disconnected" || status == "logged_out" {
		b.lastDisconnectedAt = time.Now().UTC().Format(time.RFC3339)
	}
	b.mu.Unlock()

	go b.pushHeartbeat()
}

func renderQRToTerminal(w io.Writer, code string) {
	if w == nil || strings.TrimSpace(code) == "" {
		return
	}
	qrterminal.GenerateHalfBlock(code, qrterminal.L, w)
}

func (b *Bridge) pushHeartbeat() {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	snap := b.Snapshot()
	if err := b.api.SendHeartbeat(ctx, snap); err != nil {
		log.Printf("[Bridge] Heartbeat error: %v", err)
		return
	}
	log.Printf("[Bridge] Heartbeat OK (authenticated with GenClinic backend, status=%s)", snap.Status)
}

func (b *Bridge) ConnectOrPair() error {
	b.mu.Lock()
	if b.connecting {
		b.mu.Unlock()
		return nil
	}
	if b.client.IsConnected() && b.client.IsLoggedIn() {
		b.mu.Unlock()
		return nil
	}
	b.connecting = true
	b.status = "connecting"
	b.lastError = ""
	b.mu.Unlock()

	defer func() {
		b.mu.Lock()
		b.connecting = false
		b.mu.Unlock()
	}()

	if b.client.Store.ID == nil {
		qrChan, err := b.client.GetQRChannel(context.Background())
		if err != nil {
			log.Printf("[Bridge] WhatsApp pairing failed to initialize QR channel: %v", err)
			b.setStatus("error", err.Error())
			return err
		}

		if err := b.client.Connect(); err != nil {
			log.Printf("[Bridge] WhatsApp pairing failed to connect: %v", err)
			b.setStatus("error", err.Error())
			return err
		}

		go func() {
			qrIndex := 0
			for item := range qrChan {
				switch item.Event {
				case whatsmeow.QRChannelEventCode:
					qrIndex++
					b.mu.Lock()
					b.status = "qr_pending"
					b.qrCode = item.Code
					b.qrUpdatedAt = time.Now().UTC().Format(time.RFC3339)
					b.lastError = ""
					b.mu.Unlock()
					if b.cfg.PrintQRTerminal {
						if qrIndex == 1 {
							log.Println("[Bridge] Scan this QR code in WhatsApp -> Linked Devices:")
						} else {
							log.Printf("[Bridge] Previous QR code expired; displaying refreshed QR code (#%d). Scan via WhatsApp -> Linked Devices:", qrIndex)
						}
						renderQRToTerminal(os.Stdout, item.Code)
					} else {
						if qrIndex == 1 {
							log.Println("[Bridge] QR code generated; open Admin Dashboard -> WhatsApp (or GET /qr) to scan.")
						} else {
							log.Printf("[Bridge] Previous QR code expired; refreshed QR code (#%d) available via Admin Dashboard / GET /qr.", qrIndex)
						}
					}
					go b.pushHeartbeat()
				case whatsmeow.QRChannelSuccess.Event:
					b.mu.Lock()
					b.qrCode = ""
					b.qrUpdatedAt = ""
					b.lastError = ""
					b.mu.Unlock()
					log.Println("[Bridge] WhatsApp QR pairing succeeded! Session saved.")
				case whatsmeow.QRChannelTimeout.Event:
					b.mu.Lock()
					b.qrCode = ""
					b.qrUpdatedAt = ""
					b.mu.Unlock()
					log.Println("[Bridge] WhatsApp QR code expired before pairing. Trigger /connect or restart the bridge to generate a new QR code.")
					b.setStatus("disconnected", "QR code timed out before scanning. Click Connect to generate a new QR.")
				default:
					if item.Error != nil {
						log.Printf("[Bridge] WhatsApp pairing failed: %v", item.Error)
						b.setStatus("error", item.Error.Error())
					}
				}
			}
		}()
		return nil
	}

	if err := b.client.Connect(); err != nil {
		log.Printf("[Bridge] WhatsApp connect failed: %v", err)
		b.setStatus("error", err.Error())
		return err
	}
	return nil
}

func (b *Bridge) Logout(ctx context.Context) error {
	if b.client.IsLoggedIn() {
		if err := b.client.Logout(ctx); err != nil {
			log.Printf("[Bridge] Logout warning: %v", err)
		}
	}
	b.client.Disconnect()
	if b.client.Store != nil {
		_ = b.client.Store.Delete(ctx)
	}

	// Re-acquire fresh empty device store for next pairing
	deviceStore, err := b.container.GetFirstDevice(ctx)
	if err == nil {
		clientLog := waLog.Stdout("Whatsmeow", "INFO", true)
		newClient := whatsmeow.NewClient(deviceStore, clientLog)
		newClient.EnableAutoReconnect = true
		newClient.InitialAutoReconnect = true
		newClient.AddEventHandler(b.handleEvent)
		b.mu.Lock()
		b.client = newClient
		b.phoneNumber = ""
		b.deviceJID = ""
		b.pushName = ""
		b.qrCode = ""
		b.qrUpdatedAt = ""
		b.mu.Unlock()
	}

	b.setStatus("logged_out", "")
	return nil
}

func (b *Bridge) Close() {
	b.client.Disconnect()
	_ = b.container.Close()
}

var ErrBlockedByAllowlist = errors.New("recipient blocked by WHATSAPP_TEST_ALLOWLIST")

func isValidPhoneDigits(digits string) bool {
	if len(digits) < 10 || len(digits) > 15 {
		return false
	}
	for _, r := range digits {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

func parseAllowlist(raw string) []string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil
	}
	seen := make(map[string]struct{})
	var out []string
	for _, part := range strings.Split(trimmed, ",") {
		digits := normalizeDigits(strings.TrimSpace(part))
		if isValidPhoneDigits(digits) {
			if _, ok := seen[digits]; !ok {
				seen[digits] = struct{}{}
				out = append(out, digits)
			}
		}
	}
	return out
}

func isRecipientAllowedForAllowlist(phoneOrDigits, rawAllowlist string) (bool, string) {
	digits := normalizeDigits(phoneOrDigits)
	if !isValidPhoneDigits(digits) {
		return false, "invalid recipient phone number"
	}

	if strings.TrimSpace(rawAllowlist) == "" {
		return false, "WHATSAPP_TEST_ALLOWLIST is missing or empty; blocking live send during restricted testing"
	}

	allowed := parseAllowlist(rawAllowlist)
	if len(allowed) == 0 {
		return false, "WHATSAPP_TEST_ALLOWLIST contains no valid phone numbers; blocking live send during restricted testing"
	}

	for _, a := range allowed {
		if a == digits {
			return true, ""
		}
	}
	return false, fmt.Sprintf("recipient %s is not in WHATSAPP_TEST_ALLOWLIST", digits)
}

func (b *Bridge) SendText(ctx context.Context, phoneOrDigits, text string) (string, error) {
	if allowed, reason := isRecipientAllowedForAllowlist(phoneOrDigits, b.cfg.WhatsAppTestAllowlist); !allowed {
		return "", fmt.Errorf("%w: %s", ErrBlockedByAllowlist, reason)
	}

	if !b.client.IsConnected() || !b.client.IsLoggedIn() {
		return "", fmt.Errorf("WhatsApp client is not connected")
	}

	digits := normalizeDigits(phoneOrDigits)
	if digits == "" {
		return "", fmt.Errorf("invalid recipient phone number")
	}

	target := types.NewJID(digits, types.DefaultUserServer)
	msg := &waE2E.Message{
		Conversation: proto.String(text),
	}

	resp, err := b.client.SendMessage(ctx, target, msg)
	if err != nil {
		return "", err
	}

	b.markSentID(string(resp.ID))
	return string(resp.ID), nil
}

func (b *Bridge) markSentID(id string) {
	b.sentMu.Lock()
	defer b.sentMu.Unlock()
	now := time.Now()
	b.sentIDs[id] = now
	if len(b.sentIDs) > 1000 {
		cutoff := now.Add(-1 * time.Hour)
		for k, ts := range b.sentIDs {
			if ts.Before(cutoff) {
				delete(b.sentIDs, k)
			}
		}
	}
}

func (b *Bridge) isDuplicateOrSelf(id string) bool {
	b.sentMu.Lock()
	_, sentByUs := b.sentIDs[id]
	b.sentMu.Unlock()
	if sentByUs {
		return true
	}

	b.seenMu.Lock()
	defer b.seenMu.Unlock()
	if _, seen := b.seenMsgs[id]; seen {
		return true
	}
	now := time.Now()
	b.seenMsgs[id] = now
	if len(b.seenMsgs) > 2000 {
		cutoff := now.Add(-1 * time.Hour)
		for k, ts := range b.seenMsgs {
			if ts.Before(cutoff) {
				delete(b.seenMsgs, k)
			}
		}
	}
	return false
}

func (b *Bridge) handleEvent(rawEvt any) {
	switch evt := rawEvt.(type) {
	case *events.PairSuccess:
		log.Println("[Bridge] WhatsApp device paired successfully.")

	case *events.Connected:
		log.Println("[Bridge] Connected to WhatsApp!")
		b.setStatus("connected", "")

	case *events.Disconnected:
		log.Println("[Bridge] Disconnected from WhatsApp.")
		b.setStatus("disconnected", "Disconnected from WhatsApp")

	case *events.LoggedOut:
		log.Printf("[Bridge] Logged out / disconnected from WhatsApp (reason: %s).", evt.Reason.String())
		b.setStatus("logged_out", fmt.Sprintf("Logged out: %s", evt.Reason.String()))

	case *events.StreamReplaced:
		log.Println("[Bridge] Disconnected: WhatsApp session replaced by another client.")
		b.setStatus("disconnected", "Stream replaced by another WhatsApp Web session")

	case *events.HistorySync:
		// Intentionally ignored to prevent replying to historical messages.

	case *events.Receipt:
		b.handleReceipt(evt)

	case *events.Message:
		b.handleIncomingMessage(evt)
	}
}

func (b *Bridge) handleReceipt(evt *events.Receipt) {
	if evt.IsGroup || evt.Chat.Server == types.BroadcastServer {
		return
	}
	var receiptType string
	switch evt.Type {
	case types.ReceiptTypeDelivered:
		receiptType = "delivered"
	case types.ReceiptTypeRead:
		receiptType = "read"
	default:
		return
	}
	if len(evt.MessageIDs) == 0 {
		return
	}

	ids := make([]string, len(evt.MessageIDs))
	for i, id := range evt.MessageIDs {
		ids[i] = string(id)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := b.api.ForwardReceipt(ctx, ids, receiptType, evt.Timestamp); err != nil {
		log.Printf("[Bridge] Failed to forward receipt: %v", err)
	}
}

func (b *Bridge) handleIncomingMessage(evt *events.Message) {
	if evt.Info.IsFromMe || evt.Info.IsGroup {
		return
	}
	if evt.Info.Chat.Server == types.BroadcastServer || evt.Info.Chat.User == types.StatusBroadcastJID.User {
		return
	}
	// Ignore messages older than bridge start minus 15 seconds (e.g. offline backlog)
	if evt.Info.Timestamp.Before(b.startedAt.Add(-15 * time.Second)) {
		return
	}

	msgID := string(evt.Info.ID)
	if msgID == "" || b.isDuplicateOrSelf(msgID) {
		return
	}

	text := extractMessageText(evt.Message)
	if text == "" {
		return
	}

	senderDigits := evt.Info.Sender.User
	if evt.Info.Sender.Server != types.DefaultUserServer && evt.Info.SenderAlt.User != "" {
		senderDigits = evt.Info.SenderAlt.User
	}
	if senderDigits == "" {
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	resp, err := b.api.ForwardInbound(ctx, senderDigits, evt.Info.PushName, msgID, text, evt.Info.Timestamp)
	if err != nil {
		log.Printf("[Bridge] Failed to forward inbound message: %v", err)
		return
	}

	if resp != nil && strings.TrimSpace(resp.ReplyText) != "" {
		sentID, err := b.SendText(ctx, senderDigits, resp.ReplyText)
		if err != nil {
			log.Printf("[Bridge] Failed to send AI reply: %v", err)
			return
		}
		if resp.MessageID != "" {
			_ = b.api.AckJob(ctx, resp.MessageID, "sent", sentID, "")
		}
	}
}

func (b *Bridge) RunLoops(ctx context.Context) {
	pollInterval := time.Duration(b.cfg.PollIntervalSeconds) * time.Second
	pollTicker := time.NewTicker(pollInterval)
	heartbeatTicker := time.NewTicker(20 * time.Second)
	defer pollTicker.Stop()
	defer heartbeatTicker.Stop()

	reconnectDelay := 2 * time.Second

	for {
		select {
		case <-ctx.Done():
			return
		case <-heartbeatTicker.C:
			b.pushHeartbeat()
			// Bounded reconnect if paired but disconnected
			b.mu.RLock()
			status := b.status
			b.mu.RUnlock()
			if b.client.Store.ID != nil && !b.client.IsConnected() && status != "logged_out" {
				log.Printf("[Bridge] Attempting reconnect (backoff %s)...", reconnectDelay)
				if err := b.ConnectOrPair(); err != nil {
					if reconnectDelay < 60*time.Second {
						reconnectDelay *= 2
					}
				} else {
					reconnectDelay = 2 * time.Second
				}
			}
		case <-pollTicker.C:
			b.pollOnce(ctx)
		}
	}
}

func (b *Bridge) pollOnce(ctx context.Context) {
	pollCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()

	res, err := b.api.PollJobs(pollCtx)
	if err != nil {
		return
	}

	switch res.Command {
	case "connect", "reconnect":
		log.Printf("[Bridge] Executing admin command: %s", res.Command)
		if err := b.ConnectOrPair(); err != nil {
			log.Printf("[Bridge] Command %s failed: %v", res.Command, err)
		}
	case "logout":
		log.Println("[Bridge] Executing admin command: logout")
		if err := b.Logout(pollCtx); err != nil {
			log.Printf("[Bridge] Logout command failed: %v", err)
		}
	}

	if len(res.Jobs) == 0 {
		return
	}

	if !b.client.IsConnected() || !b.client.IsLoggedIn() {
		for _, job := range res.Jobs {
			_ = b.api.AckJob(pollCtx, job.ID, "failed", "", "WhatsApp bridge is not connected")
		}
		return
	}

	for _, job := range res.Jobs {
		msgID, err := b.SendText(pollCtx, job.RecipientPhone, job.MessageBody)
		if err != nil {
			if errors.Is(err, ErrBlockedByAllowlist) {
				log.Printf("[Bridge] Skipped job %s (%s): %v", job.ID, job.EventType, err)
				_ = b.api.AckJob(pollCtx, job.ID, "skipped", "", err.Error())
			} else {
				log.Printf("[Bridge] Failed to send job %s: %v", job.ID, err)
				_ = b.api.AckJob(pollCtx, job.ID, "failed", "", err.Error())
			}
		} else {
			log.Printf("[Bridge] Sent job %s (%s) -> msgID %s", job.ID, job.EventType, msgID)
			_ = b.api.AckJob(pollCtx, job.ID, "sent", msgID, "")
		}
	}
}

func extractMessageText(msg *waE2E.Message) string {
	if msg == nil {
		return ""
	}
	if t := msg.GetConversation(); t != "" {
		return strings.TrimSpace(t)
	}
	if ext := msg.GetExtendedTextMessage(); ext != nil && ext.GetText() != "" {
		return strings.TrimSpace(ext.GetText())
	}
	return ""
}

func normalizeDigits(raw string) string {
	var b strings.Builder
	for _, r := range raw {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	if len(digits) == 10 && digits[0] >= '6' && digits[0] <= '9' {
		return "91" + digits
	}
	if len(digits) == 11 && digits[0] == '0' && digits[1] >= '6' && digits[1] <= '9' {
		return "91" + digits[1:]
	}
	return digits
}
