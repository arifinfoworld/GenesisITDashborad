var params = JSON.parse(value);
var required = ['n8n_url', 'token', 'event_id', 'event_status'];

for (var i = 0; i < required.length; i++) {
    if (!params[required[i]]) {
        throw 'Missing required media type parameter: ' + required[i];
    }
}

var payload = {
    event_id: params.event_id,
    event_status: params.event_status,
    event_source: params.event_source,
    trigger_id: params.trigger_id,
    item_id: params.item_id,
    host: params.host,
    ip: params.ip,
    problem: params.problem,
    severity: params.severity,
    current_value: params.current_value,
    event_time: params.event_time,
    event_url: params.event_url
};

var request = new HttpRequest();
request.addHeader('Content-Type: application/json');
request.addHeader('Authorization: Bearer ' + params.token);

var response = request.post(params.n8n_url, JSON.stringify(payload));
var status = request.getStatus();

if (status < 200 || status >= 300) {
    throw 'n8n webhook returned HTTP ' + status + ': ' + response;
}

return response;
