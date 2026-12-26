CREATE TABLE IF NOT EXISTS public.zabbix_alert_dedup (
    event_id text NOT NULL,
    event_status text NOT NULL,
    seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (event_id, event_status)
);

CREATE INDEX IF NOT EXISTS zabbix_alert_dedup_seen_at_idx
    ON public.zabbix_alert_dedup (seen_at);

CREATE TABLE IF NOT EXISTS public.zabbix_alert_events (
    event_id text NOT NULL,
    event_status text NOT NULL,
    group_key text NOT NULL,
    received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    payload jsonb NOT NULL,
    PRIMARY KEY (event_id, event_status)
);

CREATE INDEX IF NOT EXISTS zabbix_alert_events_group_received_idx
    ON public.zabbix_alert_events (group_key, received_at);
