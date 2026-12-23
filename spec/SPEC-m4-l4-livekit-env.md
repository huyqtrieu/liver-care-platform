# Spec: M4-L4 — LiveKit + TURN local (profile `video`) và env API — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L4"; SRS FR-1301, FR-1303, FR-1304; DEPLOYMENT
(LiveKit self-host); D-02, D-03, D-15, D-16, D-32; OQ-028, OQ-029; HZ-65.

## Thiết kế

- `infra/livekit/livekit.yaml` thay cờ `--dev` (D-03): `port` 7880, `rtc.tcp_port` 7881, dải UDP 50000–50100 (dải nhỏ
  vì Docker publish từng cổng; production 50000–60000 theo DEPLOYMENT), `use_external_ip: false`; TURN tích hợp bật
  (D-02) trên UDP 3478, relay 30000–30050 (địa chỉ relay là `node_ip` nên SFU đi qua cổng publish); không có dịch vụ
  egress/ghi hình. Khóa kiểm theo `livekit-server help-verbose` (v1.9.12) và `config-sample.yaml` của repo LiveKit.
- `docker-compose.yml` service `livekit` (profile `video`): khóa qua `LIVEKIT_KEYS`, khóa ký webhook qua
  `LIVEKIT_WEBHOOK_API_KEY`, `rtc.node_ip` qua `NODE_IP` ← `LIVEKIT_NODE_IP` (mặc định `127.0.0.1`), cổng publish trên
  `LIVEKIT_BIND_IP` (mặc định `127.0.0.1`, LAN: `0.0.0.0`). LiveKit không có env cho `webhook.urls`, nên entrypoint thay
  placeholder bằng `LIVEKIT_WEBHOOK_URL` (mặc định `http://host.docker.internal:3200/v1/video/livekit-webhook`; profile
  `app`: `http://api:3200/...`) rồi truyền qua `--config-body`.
- `apps/api/src/platform/env.ts`: `LIVEKIT_URL`, `LIVEKIT_PUBLIC_URL` (ws/wss/http/https; host `livekit.cloud` hoặc
  `*.livekit.cloud` bị từ chối — D-16), `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (helper `secret`, ≥ 32 ký tự),
  `VIDEO_E2EE_ENABLED` (`stringbool`, mặc định `false`; `true` bị từ chối ở production cho tới khi OQ-029 đóng — D-15).
  Bốn biến LiveKit không bắt buộc ngoài production, bắt buộc ở production (D-32).
- `livekitConfig(env)` trả `{url, publicUrl, apiKey, apiSecret, e2ee}` hoặc ném 503 `SERVICE_UNAVAILABLE` khi thiếu
  biến; L7a (token) và L7b (webhook) gọi hàm này ở đầu handler.

## Success Criteria

1. `docker compose --profile video up -d livekit` → log "Starting TURN server" (UDP 3478) và `curl :7880` → 200.
2. `apps/api/test/livekit-env.test.mjs`: từ chối `livekit.cloud`, `wss://x.livekit.cloud` (cả hai URL), chấp nhận
   `wss://notlivekit.cloud.vn`; secret 31 ký tự bị từ chối, 32 được nhận, lỗi không lộ giá trị; thiếu biến ngoài
   production được, ở production bị từ chối từng biến; E2EE `true` được ở development/test, bị từ chối ở production;
   `livekitConfig` 503 khi thiếu từng biến.
3. `.env.example` chỉ placeholder; README mục "Chạy video local"; HAZARD-LOG 1.26 cập nhật HZ-65.
4. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Route webhook và kiểm chữ ký (L7b); cấp token (L7a); TURN/TLS, kiểm ép relay và lãnh thổ VN (staging — OQ-028, L15);
`curl` từ máy khác trong LAN (kiểm tay, cần thiết bị thứ hai); nhãn E2EE ở UI (L13, L14).
