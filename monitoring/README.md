# IT infrastructure monitoring stack

This stack is separate from the dashboard's root `docker-compose.yml`. It runs Zabbix, its PostgreSQL database, n8n with a separate PostgreSQL database, and Grafana. Grafana reads metrics directly from the Zabbix API; alert delivery and automation follow:

```text
Infrastructure -> Zabbix -> n8n -> Telegram / email / optional AI advice
                              Grafana -> Zabbix API
```

The Compose file binds web interfaces and the Zabbix server port to `127.0.0.1` by default. Keep them private or put them behind a TLS reverse proxy and firewall before remote access. The n8n workflows use environment variables from `.env`; anyone allowed to edit or execute workflows can access those variables. Restrict n8n to trusted operators.

## Phase 1 - Configure and start the services

On the Linux Docker host:

```sh
cd monitoring
cp .env.example .env
chmod 600 .env
```

Replace every `replace-with-...` value with a unique secret. Generate values with `openssl rand -hex 32`. Set the Telegram bot token/chat ID, a verified Resend sender and recipient, and (optionally) an OpenAI-compatible AI URL/key/model. Keep device-specific SNMPv3/vCenter secrets in this protected file and copy the values into Zabbix secret user macros for each applicable host/template. Service UI accounts created during first-run setup are managed by those services; keep them private and do not reuse `.env` secrets. Do not commit `.env`.

Web interfaces bind to `MONITOR_BIND_IP` (loopback by default). For active agents outside the Docker host, set `ZABBIX_SERVER_BIND_IP` to the host's private address and allow TCP `10051` only from approved networks in the firewall. This does not expose the web interfaces.

Validate and start:

```sh
docker compose --env-file .env config -q
docker compose --env-file .env pull
docker compose --env-file .env up -d
docker compose --env-file .env ps
```

Wait for both databases to become healthy and check startup logs if a service is not running:

```sh
docker compose --env-file .env logs --tail=100 zabbix-db zabbix-server zabbix-web
docker compose --env-file .env logs --tail=100 n8n-db n8n grafana
```

Open these local URLs:

| Service | URL |
| --- | --- |
| Zabbix | `http://127.0.0.1:8080` |
| n8n | `http://127.0.0.1:5678` |
| Grafana | `http://127.0.0.1:3001` |

On first login to Zabbix, change its default `Admin` / `zabbix` password immediately to `ZABBIX_ADMIN_PASSWORD`. On first login to n8n, create the owner account using `N8N_OWNER_EMAIL` and `N8N_OWNER_PASSWORD`. Grafana uses `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD`. Create a dedicated read-only Zabbix API user with `ZABBIX_API_USER_PASSWORD`, generate its token, store the token in `ZABBIX_API_TOKEN`, and restart n8n/Grafana before enabling API-backed workflows and dashboards.

**Test this phase before continuing**

- `docker compose --env-file .env ps` shows both PostgreSQL services healthy and all application services running.
- Zabbix, n8n, and Grafana login pages load.
- `docker compose --env-file .env logs zabbix-server` shows the server connected to its database.

## Phase 2 - Add infrastructure to Zabbix

Create host groups such as `Servers`, `VMware`, and `Network`. Configure a host interface/address reachable from the Zabbix server container. Only publish port `10051` for active agents; passive agents require the Zabbix server to reach TCP `10050` on the monitored host. Restrict both paths with host/network firewalls.

### Linux and Windows

Install the matching Zabbix Agent 2 package on each server, then configure its agent file:

- `Server=`: Zabbix server address for passive checks.
- `ServerActive=`: reachable Zabbix server address and port `10051` for active checks.
- `Hostname=`: exactly the host name configured in Zabbix.

Start and enable the agent service. In the Zabbix UI, create the host, add the agent interface, and link the version-appropriate Linux or Windows agent template (for example, **Linux by Zabbix agent** or **Windows by Zabbix agent**). Link **ICMP Ping** when network availability should be monitored. Confirm the host becomes **Available** and latest data appears before proceeding.

### SNMPv3 network devices and firewalls

Enable SNMPv3 on the device with a least-privileged monitoring user and `authPriv` (authentication and privacy). In Zabbix, add an SNMP interface, set SNMP version 3, security name, security level, authentication protocol/passphrase, and privacy protocol/passphrase. Link the matching vendor template or **Network Generic Device by SNMP**, and **ICMP Ping** if supported.

Keep SNMPv3 secrets in `SNMPV3_AUTH_PASSPHRASE` and `SNMPV3_PRIV_PASSPHRASE` in `.env`, then copy them into Zabbix secret user macros or a managed vault; use unique credentials per device where possible. Do not use SNMPv1/v2c community strings for new deployments. Allow UDP `161` from the Zabbix server only.

### VMware

Create a dedicated read-only vCenter account. Keep its credentials in `VMWARE_USERNAME` and `VMWARE_PASSWORD` in `.env`. Add a VMware host in Zabbix, link **VMware by HTTP**, and set the template's `{$VMWARE.URL}`, `{$VMWARE.USERNAME}`, and `{$VMWARE.PASSWORD}` macros from that file. Mark the password macro as secret. Allow HTTPS from Zabbix to vCenter and check VMware cache capacity if discovery is slow.

Zabbix must retain per-device and vCenter credentials to perform checks. The protected `.env` is the source of truth; Zabbix also stores active copies as secret macros. Compose does not apply per-host credentials automatically.

**Test this phase before continuing**

- Linux and Windows agent hosts show **Available** and have fresh CPU, memory, filesystem, and network data.
- SNMPv3 hosts show fresh interface and traffic data without authentication errors.
- vCenter discovery produces VMware entities and metrics.
- The ICMP item changes to `0` when a test host is intentionally made unreachable, then returns to `1` when restored.

## Phase 3 - Create triggers and connect Zabbix to n8n

Create triggers in a linked template (and trigger prototypes for discovered filesystems/interfaces) so they apply consistently. Use the actual item names/keys exposed by the linked template; Linux, Windows, SNMP vendors, and template versions can differ.

Suggested trigger expressions for Linux template items:

| Condition | Example expression | Severity |
| --- | --- | --- |
| CPU > 90% for 5 minutes | `min(/Linux by Zabbix agent/system.cpu.util,5m)>90` | High |
| RAM used > 90% for 5 minutes | `min(/Linux by Zabbix agent/vm.memory.size[pavailable],5m)<10` | High |
| Filesystem used > 80% | `last(/Linux by Zabbix agent/vfs.fs.size[{#FSNAME},pused])>80` | Warning |
| Filesystem used > 90% | `last(/Linux by Zabbix agent/vfs.fs.size[{#FSNAME},pused])>90` | Critical |
| Host unavailable | `max(/ICMP Ping/icmpping,#3)=0` | High |

Create the filesystem checks as **trigger prototypes** under the filesystem discovery rule, using the corresponding discovered item prototype. Make the 90% trigger depend on the 80% trigger to avoid duplicate warning/critical notifications. For Windows and network devices, create equivalent trigger expressions using their actual utilization and interface-status item prototypes. Set interface-down triggers to fire only when an interface that should be up is down; exclude intentionally disabled interfaces.

### Import the event workflow

In n8n, import `n8n/workflows/zabbix-events.json` and activate it. Import and activate `n8n/workflows/scheduled-reports.json` later, after reports have been tested. The event workflow endpoint is:

```text
http://n8n:5678/webhook/zabbix-events
```

This is the internal Compose address; do not use `localhost` in Zabbix's container.

### Add the Zabbix webhook media type

In Zabbix, go to **Alerts > Media types > Create media type**:

1. Select **Webhook**, name it `n8n`, and paste `zabbix/media_type_n8n.js` into the JavaScript field.
2. Add the following script parameters:

| Parameter | Value |
| --- | --- |
| `n8n_url` | `http://n8n:5678/webhook/zabbix-events` |
| `token` | Value of `ZABBIX_WEBHOOK_TOKEN` from `.env` |
| `event_id` | `{EVENT.ID}` |
| `event_status` | `{EVENT.VALUE}` |
| `event_source` | `{EVENT.SOURCE}` |
| `trigger_id` | `{TRIGGER.ID}` |
| `item_id` | `{ITEM.ID1}` |
| `host` | `{HOST.NAME}` |
| `ip` | `{HOST.IP}` |
| `problem` | `{EVENT.NAME}` |
| `severity` | `{TRIGGER.SEVERITY}` |
| `current_value` | `{EVENT.OPDATA}` |
| `event_time` | `{EVENT.TIMESTAMP}` |
| `event_url` | `{TRIGGER.URL}` |

3. Use the media type's **Test** action, fill sample values for the required event parameters, and confirm it returns HTTP success. The n8n request uses the `ZABBIX_WEBHOOK_TOKEN` bearer secret and rejects missing/incorrect tokens. Configure trigger operational data if `{EVENT.OPDATA}` should contain the current metric value.
4. Create a Zabbix user with this media type. Create a trigger action for problem operations at warning severity or higher, and add recovery operations using the same media type. Do not send routine update operations unless desired.

`{EVENT.VALUE}` is `1` for problem and `0` for recovery. The workflow sends Telegram and email for High/Critical, email for Warning/Average, and a recovery notice when the event resolves. It deduplicates event ID/status pairs and coalesces matching host/trigger/severity events during a 30-second window.

The event workflow uses the n8n PostgreSQL database for a 24-hour deduplication key and a persistent 30-second grouping window. Both PostgreSQL nodes need an n8n credential named `Monitoring Postgres`. Create it in **Credentials > Add credential > Postgres** with host `n8n-db`, port `5432`, database/user/password from `.env`, and SSL disabled for the private Compose network. Select this credential on **Persist event and deduplicate** and **Drain related alerts**.

The SQL file mounted at `postgres/10-monitoring-alerts.sql` creates the state tables automatically when the n8n database volume is first initialized. If that volume already existed before adding this stack change, run the file once:

```sh
set -a
. ./.env
set +a
docker compose --env-file .env exec -T n8n-db psql -U "$N8N_DB_USER" -d "$N8N_DB_NAME" < postgres/10-monitoring-alerts.sql
```

The grouping transaction drains its matching window from the shared database, so it remains consistent across n8n executions. Keep the table in the n8n PostgreSQL database; do not remove it while events are being processed.

**Test this phase before continuing**

Load the protected environment in the current shell, then send a sample event (avoid running this in a shared shell):

```sh
set -a
. ./.env
set +a
curl -i -X POST http://127.0.0.1:5678/webhook/zabbix-events \
  -H "Authorization: Bearer $ZABBIX_WEBHOOK_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"event_id":"999999999999","event_status":"1","trigger_id":"test-trigger","item_id":"","host":"test-host","ip":"192.0.2.10","problem":"CPU test alert","severity":"High","current_value":"95%","event_time":"2026-12-03T10:00:00Z"}'
```

Use an invalid token once and confirm the webhook responds `401`. With a valid token, confirm an event response `202`, then check n8n executions and the email/Telegram notifications. Send the same event ID/status twice and verify it is not duplicated. Send a recovery with a different event ID and `event_status:"0"` to test recovery routing. This synthetic event is not in Zabbix, so it is not suitable for testing the 15-minute acknowledgement check.

## Phase 4 - Validate notifications, escalation, and AI advice

The workflow sends email through the Resend HTTP API and Telegram through the Bot API. Set `RESEND_API_KEY`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID` in `.env`, then restart n8n:

```sh
docker compose --env-file .env up -d n8n
```

For AI advice, set `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL`. Only High/Critical problems take the AI branch. n8n queries up to 30 numeric metric samples from the previous 15 minutes using the event's item ID, then masks hostnames, IPv4/IPv6 addresses, and common credential-shaped strings before sending the prompt. The system prompt explicitly limits AI to advice; it has no command execution node. Original alert delivery uses separate branches and does not depend on AI success.

**Test this phase before continuing**

- Verify the original High/Critical Telegram and email arrive even with `AI_API_KEY` blank or an intentionally invalid AI endpoint.
- Configure AI and verify the advisory contains likely causes, checks, and suggested fixes, with masked identifiers.
- Cause a test Critical event in a non-production host/template, leave it unacknowledged, and verify an escalation after 15 minutes.
- Acknowledge another test Critical event in Zabbix before 15 minutes and verify it does not escalate.
- Resolve a test Critical event before 15 minutes and verify it does not escalate after recovery.
- Resolve a test problem and verify the recovery message is sent.
- Restore test thresholds and remove temporary test triggers.

## Phase 5 - Configure Grafana

The Compose stack installs the Zabbix app/data-source plugin and provisions a token-authenticated datasource using `ZABBIX_API_TOKEN`. Create a dedicated read-only Zabbix API token with permission to read the monitored host groups, metrics, and problems; put it in `.env` and restart Grafana/n8n so both services load it. The imported dashboard is at **Dashboards > Infrastructure > IT Infrastructure Overview**.

The dashboard includes host availability, active problems with severity, CPU/RAM/disk/network trends, and a top-10 table sorted by CPU utilization. Zabbix templates differ in item names, so adjust panel item filters if a panel is empty. The defaults assume an `ICMP Ping` item, CPU/memory utilization items, filesystem used-percent items, and incoming/outgoing interface traffic items.

**Test this phase**

- In Grafana, verify the `Zabbix` datasource test succeeds.
- Open the dashboard and compare its values with **Monitoring > Latest data** in Zabbix for the same host/time range.
- Resolve empty panels by adjusting the item-name filters to match the linked host templates. Do not enable Grafana direct-database access; the dashboard queries the Zabbix API as requested.

## Phase 6 - Activate and test daily/weekly reports

Import `n8n/workflows/scheduled-reports.json` and activate it after email delivery is working. It sends a daily HTML event summary at 08:00 UTC and a weekly one every Monday at 08:00 UTC. Each report includes counts by severity and up to 100 recent events (the query is capped at 500).

**Test this phase**

- Manually execute the report workflow in n8n and verify the HTML email, event totals, time window, and acknowledged status.
- Confirm daily/weekly schedules use UTC in the workflow settings. Wait for the next scheduled run or temporarily adjust a cron expression in a test copy.

## Operations and maintenance

```sh
docker compose --env-file .env ps
docker compose --env-file .env logs -f zabbix-server n8n grafana
docker compose --env-file .env down
```

`down` preserves named volumes. Do not use `docker compose down -v` unless you intend to irreversibly delete all monitoring databases and n8n/Grafana state. Back up the named volumes, protect `.env`, rotate tokens periodically, and update image tags deliberately after reviewing release notes.

For remote access, set `MONITOR_BIND_IP` only as appropriate for the host, configure a TLS reverse proxy, firewall source addresses, and keep the Zabbix API token read-only. Use `ZABBIX_SERVER_BIND_IP` separately when agents need to connect to port `10051`. Do not publish PostgreSQL ports or expose the n8n editor/webhook endpoint directly to the public internet.
