package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type APIClient struct {
	baseURL            string
	secret             string
	vercelBypassSecret string
	http               *http.Client
}

func NewAPIClient(baseURL, secret, vercelBypassSecret string) *APIClient {
	parsedBase, _ := url.Parse(baseURL)

	return &APIClient{
		baseURL:            baseURL,
		secret:             secret,
		vercelBypassSecret: vercelBypassSecret,
		http: &http.Client{
			Timeout: 15 * time.Second,
			CheckRedirect: func(req *http.Request, via []*http.Request) error {
				if len(via) >= 10 {
					return errors.New("stopped after 10 redirects")
				}
				if !isAllowedRedirect(parsedBase, req.URL) {
					req.Header.Del("X-Bridge-Secret")
					req.Header.Del("x-vercel-protection-bypass")
					return fmt.Errorf("refusing redirect to unrelated host %q", req.URL.Host)
				}
				return nil
			},
		},
	}
}

func isAllowedRedirect(base, target *url.URL) bool {
	if base == nil || target == nil || base.Host == "" || target.Host == "" {
		return false
	}
	if base.Scheme == "https" && target.Scheme != "https" {
		return false
	}
	if strings.EqualFold(base.Host, target.Host) {
		return true
	}
	// Allow http -> https upgrade on the exact same hostname when using default ports.
	if base.Scheme == "http" && target.Scheme == "https" &&
		strings.EqualFold(base.Hostname(), target.Hostname()) &&
		base.Port() == "" && target.Port() == "" {
		return true
	}
	return false
}

type BridgeJob struct {
	ID             string `json:"id"`
	EventID        string `json:"event_id"`
	EventType      string `json:"event_type"`
	RecipientPhone string `json:"recipient_phone"`
	RecipientName  string `json:"recipient_name"`
	MessageBody    string `json:"message_body"`
	BookingID      string `json:"booking_id"`
}

type PollResponse struct {
	Success bool        `json:"success"`
	Jobs    []BridgeJob `json:"jobs"`
	Command string      `json:"command"`
}

type InboundResponse struct {
	Success   bool   `json:"success"`
	ReplyText string `json:"reply_text"`
	MessageID string `json:"message_id"`
}

func (c *APIClient) doJSON(ctx context.Context, method, path string, payload any, out any) error {
	var body io.Reader
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			return err
		}
		body = bytes.NewReader(raw)
	}

	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, body)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if c.secret != "" {
		req.Header.Set("X-Bridge-Secret", c.secret)
	}
	if c.vercelBypassSecret != "" {
		req.Header.Set("x-vercel-protection-bypass", c.vercelBypassSecret)
	}

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return err
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return formatAPIError(method, path, resp, respBytes, c.vercelBypassSecret != "")
	}

	if out != nil && len(respBytes) > 0 {
		if err := json.Unmarshal(respBytes, out); err != nil {
			return err
		}
	}
	return nil
}

func (c *APIClient) SendHeartbeat(ctx context.Context, state BridgeStatusSnapshot) error {
	return c.doJSON(ctx, http.MethodPost, "/api/whatsapp/bridge/heartbeat", state, nil)
}

func (c *APIClient) PollJobs(ctx context.Context) (*PollResponse, error) {
	var res PollResponse
	if err := c.doJSON(ctx, http.MethodPost, "/api/whatsapp/bridge/poll", map[string]any{"limit": 10}, &res); err != nil {
		return nil, err
	}
	return &res, nil
}

func (c *APIClient) AckJob(ctx context.Context, jobID, status, waMsgID, errMsg string) error {
	return c.doJSON(ctx, http.MethodPost, "/api/whatsapp/bridge/ack", map[string]any{
		"job_id":              jobID,
		"status":              status,
		"whatsapp_message_id": waMsgID,
		"error_message":       errMsg,
	}, nil)
}

func (c *APIClient) ForwardInbound(ctx context.Context, fromPhone, pushName, waMsgID, text string, timestamp time.Time) (*InboundResponse, error) {
	var res InboundResponse
	err := c.doJSON(ctx, http.MethodPost, "/api/whatsapp/bridge/inbound", map[string]any{
		"from_phone":          fromPhone,
		"push_name":           pushName,
		"whatsapp_message_id": waMsgID,
		"text":                text,
		"timestamp":           timestamp.UTC().Format(time.RFC3339),
	}, &res)
	if err != nil {
		return nil, err
	}
	return &res, nil
}

func (c *APIClient) ForwardReceipt(ctx context.Context, waMsgIDs []string, receiptType string, timestamp time.Time) error {
	return c.doJSON(ctx, http.MethodPost, "/api/whatsapp/bridge/receipt", map[string]any{
		"whatsapp_message_ids": waMsgIDs,
		"receipt_type":         receiptType,
		"timestamp":            timestamp.UTC().Format(time.RFC3339),
	}, nil)
}

func formatAPIError(method, path string, resp *http.Response, respBytes []byte, hasVercelBypass bool) error {
	if resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden {
		if isVercelProtectionResponse(resp, respBytes) {
			if !hasVercelBypass {
				return fmt.Errorf(
					"API %s %s blocked by Vercel Deployment Protection (HTTP %d): set VERCEL_AUTOMATION_BYPASS_SECRET in .env",
					method, path, resp.StatusCode,
				)
			}
			return fmt.Errorf(
				"API %s %s rejected by Vercel Deployment Protection (HTTP %d): verify VERCEL_AUTOMATION_BYPASS_SECRET is valid",
				method, path, resp.StatusCode,
			)
		}
		return fmt.Errorf(
			"GenClinic API authentication failed for %s %s (HTTP %d): verify WHATSAPP_BRIDGE_SECRET matches the backend (%s)",
			method, path, resp.StatusCode, sanitizeErrorBody(respBytes),
		)
	}

	return fmt.Errorf("API %s %s returned %d: %s", method, path, resp.StatusCode, sanitizeErrorBody(respBytes))
}

func isVercelProtectionResponse(resp *http.Response, respBytes []byte) bool {
	if resp.Header.Get("X-Vercel-Challenge") != "" {
		return true
	}
	if strings.Contains(strings.ToLower(resp.Header.Get("WWW-Authenticate")), "vercel") {
		return true
	}

	lowerBody := strings.ToLower(string(respBytes))
	if strings.Contains(lowerBody, "vercel_auth_enabled") ||
		strings.Contains(lowerBody, "vercel authentication") ||
		strings.Contains(lowerBody, "_vercel/sso") ||
		strings.Contains(lowerBody, "x-vercel-protection-bypass") {
		return true
	}

	contentType := strings.ToLower(resp.Header.Get("Content-Type"))
	if strings.Contains(contentType, "text/html") &&
		(strings.Contains(lowerBody, "authentication required") || resp.Header.Get("X-Vercel-Id") != "") {
		return true
	}

	return false
}

func sanitizeErrorBody(respBytes []byte) string {
	s := strings.Join(strings.Fields(string(respBytes)), " ")
	const maxLen = 240
	if len(s) > maxLen {
		return s[:maxLen] + "..."
	}
	return s
}
