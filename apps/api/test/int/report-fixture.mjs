import { randomUUID } from 'node:crypto'

/** A stored danger report for alert tests that do not go through the API; `q` runs SQL and returns rows. Synthetic. */
export async function insertReport(q, patientId, id = randomUUID(), sender = undefined) {
  const [user] = sender
    ? [{ id: sender }]
    : await q(
        "INSERT INTO patient_users (name, phone_enc, phone_hmac, status) VALUES ('Mẹ Tổng Hợp', 'x', $1, 'active') RETURNING id",
        [`h_${randomUUID()}`],
      )
  await q(
    `INSERT INTO symptom_reports (id, patient_id, submitted_by, at, received_at, symptoms, photo_count, severity, reasons,
       call_now, ruleset_version, idempotency_key, body_hash)
     VALUES ($1, $2, $3, now(), now(), '{khoTho}', 0, 'danger', '{Khó thở}', false, 'tam-1', $1, 'fixture')
     ON CONFLICT DO NOTHING`,
    [id, patientId, user.id],
  )
  return id
}
